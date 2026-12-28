/**
 * «Traer de Agendario Lite» (2.6.1): lee la copia cifrada de la Lite y AÑADE su contenido al usuario
 * que la sube. No borra ni sustituye nada y no toca a nadie más.
 *
 * El fichero lo sube un usuario, así que no se confía en él:
 * - todos los ids (y los nombres de fotos y adjuntos) se cambian por otros calculados a partir del usuario
 *   y del id original; así no pueden chocar con datos de otra persona y repetir la importación no duplica nada;
 * - el dueño de cada fila es siempre quien importa;
 * - una referencia solo se acepta si apunta a algo que viene en la misma copia.
 */
import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { copyFile, lstat, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { Decrypter } from "age-encryption";
import { sql } from "drizzle-orm";
import * as tar from "tar";
import type { LiteImportResult, LiteImportSummary } from "@agendario/shared";
import { config } from "../config.js";
import { db } from "../db/index.js";

type Row = Record<string, unknown>;
type Dump = Record<string, Row[]>;

const tmpDir = () => join(config.dataDir, "tmp");
const photosDir = () => join(config.dataDir, "photos");
const attachmentsDir = () => join(config.dataDir, "attachments");

// ---------- Abrir la copia ----------

const ALLOWED = /^(?:\.\/)?(?:manifest\.json|db\.json|preferencias\.json|(?:photos|attachments)\/[\w][\w.-]*)$/;

type Pending = { work: string; createdAt: string; expires: number };
const pending = new Map<string, Pending>();

export async function discard(userId: string) {
  const p = pending.get(userId);
  pending.delete(userId);
  if (p) await rm(p.work, { recursive: true, force: true });
}

/** Quita las copias abiertas que nadie ha confirmado (también las que quedaran de antes de reiniciar). */
async function expireOld() {
  for (const [user, p] of pending) if (p.expires < Date.now()) await discard(user);
  const open = new Set([...pending.values()].map((p) => p.work));
  for (const name of await readdir(tmpDir()).catch(() => [] as string[])) {
    const work = join(tmpDir(), name);
    if (!name.startsWith("lt-") || open.has(work)) continue;
    const info = await lstat(work).catch(() => null);
    if (info && Date.now() - info.mtimeMs > 60 * 60_000) await rm(work, { recursive: true, force: true });
  }
}

export async function openLiteCopy(userId: string, encrypted: Buffer, password: string): Promise<LiteImportSummary> {
  await expireOld();
  await discard(userId);
  // Las copias de la Lite van siempre cifradas; el fichero de «Exportar mis datos» puede ir sin cifrar (gzip)
  const isAge = encrypted.subarray(0, 18).toString("latin1").startsWith("age-encryption.org");
  let plain: Uint8Array;
  if (isAge) {
    if (!password) throw new Error("Esta copia está cifrada: escribe su contraseña");
    const d = new Decrypter();
    d.addPassphrase(password);
    try {
      plain = await d.decrypt(new Uint8Array(encrypted));
    } catch {
      // El fichero tiene la cabecera de age: lo normal es que la contraseña sea otra (o que el fichero esté dañado)
      throw new Error("Contraseña incorrecta. Escribe la que pusiste al exportar o hacer la copia (si es la correcta, el fichero puede estar dañado).");
    }
  } else if (encrypted[0] === 0x1f && encrypted[1] === 0x8b) {
    plain = new Uint8Array(encrypted);
  } else {
    throw new Error("El fichero no es una copia de Agendario");
  }
  await mkdir(tmpDir(), { recursive: true });
  const work = await mkdtemp(join(tmpDir(), "lt-"));
  try {
    await writeFile(join(work, "copia.tar.gz"), plain);
    await mkdir(join(work, "x"));
    await tar.x({
      file: join(work, "copia.tar.gz"),
      cwd: join(work, "x"),
      filter: (path, entry) => "type" in entry && entry.type === "File" && ALLOWED.test(path),
    });
    await rm(join(work, "copia.tar.gz"));
    const manifest = JSON.parse(await readFile(join(work, "x", "manifest.json"), "utf8")) as { app?: string; createdAt?: string };
    if (manifest.app === "agendario") throw new Error("Es una copia de Agendario completo: esas se restauran en Ajustes › Servidor › Copias de seguridad");
    if (manifest.app !== "agendario-lite" && manifest.app !== "agendario-datos") throw new Error("No es una copia de Agendario Lite ni un fichero de «Exportar mis datos»");
    pending.set(userId, { work, createdAt: manifest.createdAt ?? "", expires: Date.now() + 60 * 60_000 });
    const plan = await prepare(userId, work);
    const known = await knownContacts(plan.rows["contacts"] ?? []);
    const n = (t: string) => plan.rows[t]?.length ?? 0;
    return {
      createdAt: manifest.createdAt ?? "",
      source: manifest.app === "agendario-datos" ? "datos" : "lite",
      contacts: n("contacts"),
      alreadyHere: known,
      tags: n("tags"),
      gifts: n("gift_ideas") + n("gifts_received") + n("wishes"),
      appointments: n("appointments"),
      notes: n("interactions"),
      reminders: n("reminders"),
      events: n("personal_events"),
      projects: n("projects"),
    };
  } catch (e) {
    await rm(work, { recursive: true, force: true });
    pending.delete(userId);
    throw e instanceof SyntaxError || (e as NodeJS.ErrnoException).code ? new Error("La copia está incompleta o dañada") : e;
  }
}

// ---------- Preparar las filas ----------

/** Siempre el mismo id nuevo para el mismo usuario y el mismo dato original. */
function hashOf(userId: string, value: string) {
  return createHash("sha256").update(`lite:${userId}:${value}`).digest("hex");
}
function uuidFor(userId: string, value: string) {
  const h = hashOf(userId, value);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${((parseInt(h[16]!, 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
/** Tablas con id propio que se importan. */
const WITH_ID = ["contacts", "tags", "projects", "project_notes", "important_dates", "personal_events", "relationships", "gift_ideas", "gifts_received", "interactions", "reminders", "appointments", "interaction_attachments", "wishes"];

async function prepare(userId: string, work: string) {
  const dump = JSON.parse(await readFile(join(work, "x", "db.json"), "utf8")) as Dump;
  const raw = (t: string) => (Array.isArray(dump[t]) ? dump[t]!.filter((r) => r && typeof r === "object") : []);

  // Etiquetas: si ya existe (de una importación anterior o con el mismo nombre), se usa la que hay
  const mine = (await db.execute(sql`SELECT id, lower(name) AS name FROM tags WHERE user_id = ${userId}`)) as unknown as { id: string; name: string }[];
  const ids = new Map<string, string>();
  for (const t of WITH_ID) for (const r of raw(t)) if (typeof r["id"] === "string") ids.set((r["id"] as string).toLowerCase(), uuidFor(userId, r["id"] as string));
  const existingTags = new Set<string>();
  for (const r of raw("tags")) {
    const old = String(r["id"]).toLowerCase();
    const fresh = ids.get(old)!;
    const found = mine.find((x) => x.id === fresh) ?? mine.find((x) => x.name === String(r["name"]).toLowerCase());
    if (found) {
      ids.set(old, found.id);
      existingTags.add(found.id);
    }
  }

  // Cambia los ids dondequiera que aparezcan (columnas, listas, «date:<id>»…)
  const remap = (v: unknown): unknown => {
    if (typeof v === "string") return v.replace(UUID, (m) => ids.get(m.toLowerCase()) ?? m);
    if (Array.isArray(v)) return v.map(remap);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [remap(k) as string, remap(x)]));
    return v;
  };

  // Fotos y adjuntos: nombres nuevos, y solo los que de verdad vienen en la copia
  const listing = async (dir: string) => (await readdir(join(work, "x", dir)).catch(() => [] as string[])).sort();
  const photoNames = new Set(await listing("photos"));
  const attachmentNames = new Set(await listing("attachments"));
  const files: { from: string; to: string }[] = [];
  const regular = async (path: string) => (await lstat(path)).isFile();

  const photo = async (value: unknown): Promise<string | null> => {
    if (typeof value !== "string" || !/^[\w-]+$/.test(value)) return null;
    const png = value.endsWith("-png");
    const ext = png ? "png" : "jpg";
    const key = (value.startsWith("cv") ? "cv" : "") + hashOf(userId, value).slice(0, 24) + (png ? "-png" : "");
    let found = false;
    for (const suffix of ["", "_thumb", "_orig"]) {
      const name = `${value}${suffix}.${ext}`;
      if (!photoNames.has(name) || !(await regular(join(work, "x", "photos", name)))) continue;
      files.push({ from: join(work, "x", "photos", name), to: join(photosDir(), `${key}${suffix}.${ext}`) });
      found = true;
    }
    return found ? key : null;
  };

  const attachment = async (value: unknown): Promise<string | null> => {
    if (typeof value !== "string" || !attachmentNames.has(value) || !(await regular(join(work, "x", "attachments", value)))) return null;
    const key = hashOf(userId, value).slice(0, 32) + extname(value).toLowerCase().replace(/[^.a-z0-9]/g, "");
    files.push({ from: join(work, "x", "attachments", value), to: join(attachmentsDir(), key) });
    const thumb = `${value}_thumb.jpg`;
    if (attachmentNames.has(thumb) && (await regular(join(work, "x", "attachments", thumb)))) files.push({ from: join(work, "x", "attachments", thumb), to: join(attachmentsDir(), `${key}_thumb.jpg`) });
    return key;
  };

  const rows: Dump = {};
  const have = new Map<string, Set<string>>();
  const has = (table: string, id: unknown) => typeof id === "string" && !!have.get(table)?.has(id);
  /** Prepara las filas de una tabla; `fix` devuelve null para descartar la fila. */
  const table = async (name: string, fix: (r: Row) => Row | null | Promise<Row | null>, keep: (r: Row) => boolean = () => true) => {
    const out: Row[] = [];
    for (const original of raw(name)) {
      if (!keep(original)) continue;
      const r = remap(original) as Row;
      for (const col of ["user_id", "owner_id"]) if (col in r) r[col] = userId;
      const fixed = await fix(r);
      if (fixed) out.push(fixed);
    }
    rows[name] = out;
    have.set(name, new Set(out.map((r) => String(r["id"]))));
  };
  /** Enlace opcional: si apunta a algo que no viene en la copia, se queda vacío. */
  const optional = (r: Row, col: string, to: string) => ({ ...r, [col]: has(to, r[col]) ? r[col] : null });
  /** Enlace obligatorio (o la fila era de algo que no se trae, p. ej. un contacto de la papelera). */
  const needs = (r: Row, ...links: [string, string][]) => (links.every(([col, to]) => has(to, r[col])) ? r : null);
  /** Enlace que puede estar vacío, pero si apunta a algo que no se trae, la fila sobra. */
  const goesWith = (r: Row, col: string, to: string) => (r[col] == null || has(to, r[col]) ? r : null);

  await table("tags", (r) => r);
  for (const r of rows["tags"]!) r["parent_id"] = has("tags", r["parent_id"]) && r["parent_id"] !== r["id"] ? r["parent_id"] : null;
  const isLive = (r: Row) => !r["deleted_at"];
  await table("contacts", async (r) => ({ ...r, photo_key: await photo(r["photo_key"]), cover_key: await photo(r["cover_key"]) }), isLive);
  for (const r of rows["contacts"]!) {
    r["organization_contact_id"] = has("contacts", r["organization_contact_id"]) ? r["organization_contact_id"] : null;
    // Direcciones enlazadas a la de la empresa: solo si la empresa también viene
    if (Array.isArray(r["addresses"]))
      r["addresses"] = (r["addresses"] as Row[]).map((a) => {
        const from = a?.["from"] as { contactId?: unknown } | undefined;
        if (!from || has("contacts", from.contactId)) return a;
        const { from: _, ...rest } = a;
        return rest;
      });
  }
  await table("projects", (r) => r);
  await table("project_contacts", (r) => needs(r, ["project_id", "projects"], ["contact_id", "contacts"]));
  await table("project_notes", (r) => needs(r, ["project_id", "projects"]));
  await table("important_dates", (r) => needs(r, ["contact_id", "contacts"]));
  await table("personal_events", async (r) => ({
    ...r,
    contact_ids: Array.isArray(r["contact_ids"]) ? (r["contact_ids"] as unknown[]).filter((id) => has("contacts", id)) : r["contact_ids"],
    photo_key: await photo(r["photo_key"]),
  }));
  await table("relationships", (r) => needs(r, ["contact_id", "contacts"], ["related_contact_id", "contacts"]));
  await table("gift_ideas", async (r) => {
    const x = goesWith(r, "contact_id", "contacts");
    return x && { ...x, image_key: await photo(x["image_key"]) };
  });
  const fromContacts = new Set(raw("gift_received_contacts").map((r) => remap(r["gift_id"]) as string));
  await table("gifts_received", async (r) => {
    const x: Row = optional(r, "contact_id", "contacts");
    // Si todos los que lo regalaron estaban en la papelera y no hay nombres sueltos, no se trae
    const people = raw("gift_received_contacts").some((l) => remap(l["gift_id"]) === x["id"] && has("contacts", remap(l["contact_id"])));
    const names = Array.isArray(x["from_names"]) && (x["from_names"] as unknown[]).length > 0;
    if (!people && !names && !x["contact_id"] && fromContacts.has(x["id"] as string)) return null;
    return { ...x, image_key: await photo(x["image_key"]) };
  });
  await table("gift_received_contacts", (r) => needs(r, ["gift_id", "gifts_received"], ["contact_id", "contacts"]));
  await table("contact_tags", (r) => needs(r, ["contact_id", "contacts"], ["tag_id", "tags"]));
  await table("contact_item_tags", (r) => needs(r, ["contact_id", "contacts"], ["tag_id", "tags"]));
  await table("duplicate_dismissals", (r) => {
    const x = needs(r, ["a_id", "contacts"], ["b_id", "contacts"]);
    if (!x) return null;
    const [a, b] = [String(x["a_id"]), String(x["b_id"])].sort();
    return { ...x, a_id: a, b_id: b };
  });
  await table("interactions", (r) => {
    const x = needs(r, ["contact_id", "contacts"]);
    return x && { ...optional(x, "project_id", "projects"), external_id: null };
  });
  await table("reminders", (r) => {
    const x = goesWith(r, "contact_id", "contacts");
    // Las demás personas de un aviso: solo las que también vienen en la copia
    const others = Array.isArray(x?.["other_contact_ids"]) ? (x!["other_contact_ids"] as unknown[]).filter((id) => has("contacts", id)) : x?.["other_contact_ids"];
    return x && { ...optional(optional(x, "interaction_id", "interactions"), "project_id", "projects"), ...(others === undefined ? {} : { other_contact_ids: others }), todoist_id: null, todoist_synced_at: null, todoist_unlinked: false };
  });
  await table("contact_prefs", (r) => needs(r, ["contact_id", "contacts"]));
  await table("contact_favorites", (r) => needs(r, ["contact_id", "contacts"]));
  await table("contact_tastes", (r) => needs(r, ["contact_id", "contacts"]));
  // Las citas entran sin calendario: los de aquí se eligen después
  await table(
    "appointments",
    (r) => ({
      ...optional(r, "project_id", "projects"),
      calendar_account_id: null, calendar_url: "", calendar_name: "",
      remote_account_id: null, remote_calendar_url: "", remote_href: "", remote_etag: "", remote_ics: "",
      uid: `${String(r["id"])}@agendario`, synced_hash: "", sync_status: "none", sync_error: "",
    }),
    isLive,
  );
  await table("appointment_contacts", (r) => needs(r, ["appointment_id", "appointments"], ["contact_id", "contacts"]));
  await table("interaction_attachments", async (r) => {
    const x: Row = { ...optional(optional(optional(r, "interaction_id", "interactions"), "appointment_id", "appointments"), "personal_event_id", "personal_events"), unknown_call_id: null };
    if (!x["interaction_id"] && !x["appointment_id"] && !x["personal_event_id"]) return null;
    const key = await attachment(x["file_key"]);
    return key ? { ...x, file_key: key } : null;
  });
  await table("wishes", async (r) => ({ ...r, image_key: await photo(r["image_key"]) }));

  return { rows, files, existingTags };
}

async function knownContacts(rows: Row[]) {
  if (!rows.length) return 0;
  const r = (await db.execute(sql`SELECT count(*)::int AS n FROM contacts WHERE id IN (SELECT (j->>'id')::uuid FROM json_array_elements(${JSON.stringify(rows.map((x) => ({ id: x["id"] })))}::json) j)`)) as unknown as { n: number }[];
  return r[0]?.n ?? 0;
}

// ---------- Importar ----------

/** En orden de dependencias. */
const ORDER = [
  "tags", "contacts", "projects", "project_contacts", "project_notes", "important_dates", "personal_events", "relationships",
  "gift_ideas", "gifts_received", "gift_received_contacts", "contact_tags", "contact_item_tags", "duplicate_dismissals",
  "interactions", "reminders", "contact_prefs", "contact_favorites", "contact_tastes",
  "appointments", "appointment_contacts", "interaction_attachments", "wishes",
];

export async function importLiteCopy(userId: string): Promise<{ result: LiteImportResult; openReminders: string[] }> {
  await expireOld();
  const p = pending.get(userId);
  if (!p) throw new Error("Vuelve a elegir el fichero de la copia");
  const { rows, files, existingTags } = await prepare(userId, p.work);

  // Primero las fotos y los adjuntos (sin sustituir nunca uno que ya esté)
  await mkdir(photosDir(), { recursive: true });
  await mkdir(attachmentsDir(), { recursive: true });
  for (const f of files) {
    await copyFile(f.from, f.to, constants.COPYFILE_EXCL).catch((e: NodeJS.ErrnoException) => {
      if (e.code !== "EEXIST") throw e;
    });
  }

  const added: Record<string, string[]> = {};
  await db.transaction(async (tx) => {
    for (const t of ORDER) {
      let list = rows[t] ?? [];
      if (t === "tags") list = list.filter((r) => !existingTags.has(r["id"] as string)).map((r) => ({ ...r, parent_id: null }));
      if (t === "contacts") list = list.map((r) => ({ ...r, organization_contact_id: null }));
      if (!list.length) continue;
      const cols = new Set(
        ((await tx.execute(sql`SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = ${t}`)) as unknown as { column_name: string }[]).map((r) => r.column_name),
      );
      added[t] = [];
      for (let i = 0; i < list.length; i += 500) {
        const part = list.slice(i, i + 500);
        const use = [...new Set(part.flatMap((r) => Object.keys(r)))].filter((k) => cols.has(k));
        const names = sql.join(use.map((k) => sql.identifier(k)), sql`, `);
        const out = (await tx.execute(
          sql`INSERT INTO ${sql.identifier(t)} (${names}) SELECT ${names} FROM json_populate_recordset(NULL::${sql.identifier(t)}, ${JSON.stringify(part)}::json)
              ON CONFLICT DO NOTHING RETURNING ${cols.has("id") ? sql`id` : sql`1 AS id`}`,
        )) as unknown as { id: unknown }[];
        added[t]!.push(...out.map((r) => String(r.id)));
      }
    }
    // Enlaces entre filas de la misma tabla, solo en las que acaban de entrar
    const link = async (table: "tags" | "contacts", col: "parent_id" | "organization_contact_id") => {
      const fresh = new Set(added[table] ?? []);
      const pairs = (rows[table] ?? []).filter((r) => r[col] && fresh.has(r["id"] as string)).map((r) => ({ id: r["id"], a: r[col] }));
      if (pairs.length)
        await tx.execute(sql`UPDATE ${sql.identifier(table)} t SET ${sql.identifier(col)} = l.a::uuid FROM json_to_recordset(${JSON.stringify(pairs)}::json) AS l(id text, a text) WHERE t.id = l.id::uuid`);
    };
    await link("tags", "parent_id");
    await link("contacts", "organization_contact_id");
  });

  await discard(userId);
  const n = (t: string) => added[t]?.length ?? 0;
  const open = new Set((rows["reminders"] ?? []).filter((r) => !r["done_at"]).map((r) => r["id"] as string));
  return {
    result: {
      contacts: n("contacts"),
      tags: n("tags"),
      gifts: n("gift_ideas") + n("gifts_received") + n("wishes"),
      appointments: n("appointments"),
      notes: n("interactions"),
      reminders: n("reminders"),
      events: n("personal_events"),
      projects: n("projects"),
    },
    openReminders: (added["reminders"] ?? []).filter((id) => open.has(id)),
  };
}
