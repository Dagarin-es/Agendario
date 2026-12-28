/**
 * Copia de seguridad de Lite: la misma forma que la de Agendario (tablas en JSON, fotos y adjuntos → tar.gz →
 * cifrado age con contraseña). El manifiesto dice «agendario-lite» a propósito: así Agendario completo no deja
 * restaurarla encima de sus datos (para eso estará «Pasar a Agendario»).
 */
import { Decrypter, Encrypter } from "age-encryption";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { APP_VERSION } from "../../../packages/shared/src/index";
import { attachmentFile, attachmentsDir } from "../../../apps/server/src/lib/attachments";
import { client, enBloque } from "./db";
import { readdir, readFile, rm, writeFile } from "./fs";
import { borrarFotos, guardarFotos, todasLasFotos } from "./photos";
import { comprimir, descomprimir, desempaquetar, empaquetar, type Fichero } from "./tar";

/** Las tablas y su orden salen de apps/server/src/lib/backup.ts al compilar (ver vite.config.mjs). */
declare const __TABLAS__: string[];

/** Ajustes del móvil que no viajan: dependen de este teléfono. */
const NO_COPIAR = ["agendario-lite-drive", "agendario-lite-cambios", "agendario-lite-permiso", "agendario-notify-asked", "agendario-lite-ultima-copia", "agendario.server", "agendario.token"];

type Volcado = Record<string, Record<string, unknown>[]>;
type Manifiesto = { app: string; version: string; createdAt: string };

const texto = new TextEncoder();
const aJson = <T>(datos: Uint8Array | undefined, porDefecto?: T): T => {
  if (!datos) {
    if (porDefecto !== undefined) return porDefecto;
    throw new HTTPException(400, { message: "La copia está incompleta" });
  }
  return JSON.parse(new TextDecoder().decode(datos)) as T;
};

const sello = (d = new Date()) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
};

/** Por dónde va la copia (0 a 1), para la barra de progreso. */
const paso = (p: number) => window.dispatchEvent(new CustomEvent("agendario-copia-paso", { detail: p }));

async function crear(password: string) {
  paso(0.05);
  const volcado: Volcado = {};
  for (const t of __TABLAS__) {
    const r = await client.query<{ rows: Volcado[string] }>(`SELECT coalesce(json_agg(x), '[]'::json) AS rows FROM "${t}" x`);
    volcado[t] = r.rows[0]?.rows ?? [];
  }
  paso(0.25);
  const preferencias: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (!NO_COPIAR.includes(k)) preferencias[k] = localStorage.getItem(k)!;
  }
  const counts = Object.fromEntries(Object.entries(volcado).map(([k, v]) => [k, v.length]));
  const ficheros: Fichero[] = [
    { nombre: "manifest.json", datos: texto.encode(JSON.stringify({ app: "agendario-lite", version: APP_VERSION, createdAt: new Date().toISOString(), counts }, null, 2)) },
    { nombre: "db.json", datos: texto.encode(JSON.stringify(volcado)) },
    { nombre: "preferencias.json", datos: texto.encode(JSON.stringify(preferencias)) },
  ];
  const fotos = await todasLasFotos();
  for (const [i, [clave, blob]] of fotos.entries()) {
    if (i % 25 === 0) paso(0.25 + (0.35 * i) / fotos.length);
    const [key, size] = clave.split("/") as [string, string];
    const ext = key.endsWith("-png") ? "png" : "jpg";
    ficheros.push({ nombre: `photos/${key}${size === "thumb" ? "_thumb" : size === "original" ? "_orig" : ""}.${ext}`, datos: new Uint8Array(await blob.arrayBuffer()) });
  }
  for (const f of await readdir(attachmentsDir())) ficheros.push({ nombre: `attachments/${f}`, datos: new Uint8Array(await readFile(attachmentFile(f))) });
  paso(0.65);
  const e = new Encrypter();
  e.setPassphrase(password);
  const comprimido = await comprimir(empaquetar(ficheros));
  paso(0.8);
  const cifrado = await e.encrypt(comprimido);
  paso(1);
  return cifrado;
}

async function abrirCopia(cifrada: Uint8Array, password: string) {
  const d = new Decrypter();
  d.addPassphrase(password);
  let plano: Uint8Array;
  try {
    plano = await d.decrypt(cifrada);
  } catch {
    throw new HTTPException(400, { message: "La contraseña no es correcta o el fichero no es una copia de Agendario" });
  }
  const ficheros = desempaquetar(await descomprimir(plano));
  const manifiesto = aJson<Manifiesto>(ficheros.get("manifest.json"));
  if (manifiesto.app === "agendario") throw new HTTPException(400, { message: "Es una copia de Agendario completo: Agendario Lite solo restaura copias de Lite" });
  if (manifiesto.app !== "agendario-lite") throw new HTTPException(400, { message: "No es una copia de Agendario Lite" });
  return { manifiesto, ficheros, volcado: aJson<Volcado>(ficheros.get("db.json")) };
}

/** Sustituye todo lo que hay en el móvil por lo de la copia. Si algo falla en la base de datos, no cambia nada. */
async function restaurar({ ficheros, volcado }: Awaited<ReturnType<typeof abrirCopia>>) {
  // Primero los ficheros nuevos; los que sobren se borran cuando la base de datos ya es la de la copia
  const fotos: [string, Blob][] = [];
  const adjuntos = new Set<string>();
  for (const [nombre, datos] of ficheros) {
    const foto = /^photos\/([\w-]+?)(_thumb|_orig)?\.(jpg|png)$/.exec(nombre);
    if (foto) fotos.push([`${foto[1]}/${foto[2] === "_thumb" ? "thumb" : foto[2] === "_orig" ? "original" : "full"}`, new Blob([datos as BlobPart], { type: foto[3] === "png" ? "image/png" : "image/jpeg" })]);
    const adj = /^attachments\/([\w.-]+)$/.exec(nombre);
    if (adj) {
      adjuntos.add(adj[1]!);
      await writeFile(attachmentFile(adj[1]!), datos.slice());
    }
  }
  await guardarFotos(fotos);

  await enBloque(async () => {
    await client.transaction(async (tx) => {
      const lista = __TABLAS__.filter((t) => t !== "settings").map((t) => `"${t}"`).join(", ");
      await tx.exec(`TRUNCATE ${lista}, "sessions" CASCADE; DELETE FROM settings;`);
      for (const t of __TABLAS__) {
        const filas = volcado[t] ?? [];
        // Contactos y etiquetas se enlazan entre sí: primero sin enlace y después se enlazan
        const preparadas =
          t === "contacts" ? filas.map((r) => ({ ...r, organization_contact_id: null }))
          : t === "tags" ? filas.map((r) => ({ ...r, parent_id: null }))
          : filas;
        const cols = (await tx.query<{ column_name: string }>("SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = $1", [t])).rows.map((r) => r.column_name);
        for (let i = 0; i < preparadas.length; i += 500) {
          const parte = preparadas.slice(i, i + 500);
          // Solo las columnas que trae la copia: las añadidas después toman su valor por defecto
          const usar = [...new Set(parte.flatMap((r) => Object.keys(r)))].filter((k) => cols.includes(k)).map((k) => `"${k}"`).join(", ");
          if (usar) await tx.query(`INSERT INTO "${t}" (${usar}) SELECT ${usar} FROM json_populate_recordset(NULL::"${t}", $1::json) ON CONFLICT DO NOTHING`, [JSON.stringify(parte)]);
        }
        const enlaces = (campo: string) => JSON.stringify(filas.filter((r) => r[campo]).map((r) => ({ id: r.id, a: r[campo] })));
        if (t === "contacts") await tx.query("UPDATE contacts c SET organization_contact_id = l.a::uuid FROM json_to_recordset($1::json) AS l(id text, a text) WHERE c.id = l.id::uuid", [enlaces("organization_contact_id")]);
        if (t === "tags") await tx.query("UPDATE tags SET parent_id = l.a::uuid FROM json_to_recordset($1::json) AS l(id text, a text) WHERE tags.id = l.id::uuid", [enlaces("parent_id")]);
      }
    });
  });

  const quedan = new Set(fotos.map(([k]) => k));
  await borrarFotos((await todasLasFotos()).map(([k]) => k).filter((k) => !quedan.has(k)));
  for (const f of await readdir(attachmentsDir())) if (!adjuntos.has(f)) await rm(attachmentFile(f));
  for (const [k, v] of Object.entries(aJson<Record<string, string>>(ficheros.get("preferencias.json"), {}))) if (!NO_COPIAR.includes(k)) localStorage.setItem(k, v);
}

/** La copia abierta, a la espera de que se confirme que sustituye a todo. */
let abierta: Awaited<ReturnType<typeof abrirCopia>> | null = null;

export const copiaRoutes = new Hono()
  .get("/lite/copia/estado", async (c) => {
    const r = await client.query<{ n: number }>("SELECT count(*)::int AS n FROM contacts WHERE deleted_at IS NULL");
    return c.json({ contactos: r.rows[0]?.n ?? 0 });
  })
  .post("/lite/copia", async (c) => {
    const { password } = (await c.req.json()) as { password?: string };
    if (!password || password.length < 8) throw new HTTPException(400, { message: "La contraseña tiene que tener al menos 8 caracteres" });
    const datos = await crear(password);
    return c.body(datos as Uint8Array<ArrayBuffer>, 200, {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="agendario-lite-${sello()}.tar.gz.age"`,
    });
  })
  .post("/lite/copia/abrir", async (c) => {
    const body = await c.req.parseBody();
    const file = body["file"];
    if (!(file instanceof File)) throw new HTTPException(400, { message: "Falta el fichero" });
    abierta = null;
    abierta = await abrirCopia(new Uint8Array(await file.arrayBuffer()), String(body["password"] ?? ""));
    const v = abierta.volcado;
    return c.json({
      createdAt: abierta.manifiesto.createdAt,
      contactos: (v["contacts"] ?? []).filter((r) => !r.deleted_at).length,
      regalos: (v["gift_ideas"]?.length ?? 0) + (v["gifts_received"]?.length ?? 0),
      citas: (v["appointments"] ?? []).filter((r) => !r.deleted_at).length,
      apuntes: v["interactions"]?.length ?? 0,
    });
  })
  .post("/lite/copia/restaurar", async (c) => {
    if (!abierta) throw new HTTPException(400, { message: "Vuelve a elegir la copia" });
    await restaurar(abierta);
    abierta = null;
    return c.json({ ok: true });
  });
