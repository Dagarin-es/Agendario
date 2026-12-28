/**
 * «Exportar mis datos» (2.10.0): un fichero `.agendario` con todo lo del usuario que lo pide, más
 * completo que un .vcf pero SIN usuarios, ajustes ni nada de sincronización (cuentas, tokens, calendarios,
 * enlaces con Fastmail/Google/Todoist). Tiene la misma forma que la copia de Agendario Lite
 * (`manifest.json`, `db.json`, `photos/`, `attachments/`), así que se importa con `liteImport.ts`:
 * allí se cambian todos los ids, el dueño es siempre quien importa y repetir la importación no duplica nada.
 */
import { chmod, copyFile, mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Encrypter } from "age-encryption";
import { sql } from "drizzle-orm";
import * as tar from "tar";
import { APP_VERSION } from "@agendario/shared";
import { config } from "../config.js";
import { db } from "../db/index.js";

type Row = Record<string, unknown>;

export type DataExportOptions = {
  dates: boolean; // efemérides y sus adjuntos
  gifts: boolean; // ideas, regalados y recibidos
  notes: boolean; // apuntes, llamadas, citas y sus adjuntos
  projects: boolean; // avisos y proyectos
  wishes: boolean; // deseos
};

const tmpDir = () => join(config.dataDir, "tmp");
const photosDir = () => join(config.dataDir, "photos");
const attachmentsDir = () => join(config.dataDir, "attachments");

/** Tablas que cuelgan de otra y no llevan usuario propio. */
const PARENT: Record<string, [string, string]> = {
  important_dates: ["contact_id", "contacts"],
  relationships: ["contact_id", "contacts"],
  contact_tags: ["contact_id", "contacts"],
  gift_received_contacts: ["gift_id", "gifts_received"],
  project_contacts: ["project_id", "projects"],
  project_notes: ["project_id", "projects"],
  appointment_contacts: ["appointment_id", "appointments"],
};

async function columnsOf(table: string) {
  const r = (await db.execute(sql`SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = ${table}`)) as unknown as { column_name: string }[];
  return new Set(r.map((x) => x.column_name));
}

/** Condición «es de este usuario» para una tabla. */
async function ownedBy(table: string, userId: string): Promise<ReturnType<typeof sql>> {
  const cols = await columnsOf(table);
  const live = cols.has("deleted_at") ? sql` AND deleted_at IS NULL` : sql``;
  if (cols.has("user_id")) return sql`user_id = ${userId}${live}`;
  if (cols.has("owner_id")) return sql`owner_id = ${userId}${live}`;
  const parent = PARENT[table];
  if (!parent) throw new Error(`Sin dueño conocido: ${table}`);
  return sql`${sql.identifier(parent[0])} IN (SELECT id FROM ${sql.identifier(parent[1])} WHERE ${await ownedBy(parent[1], userId)})`;
}

async function dump(table: string, userId: string): Promise<Row[]> {
  const where = await ownedBy(table, userId);
  const r = (await db.execute(sql`SELECT coalesce(json_agg(x), '[]'::json) AS rows FROM (SELECT * FROM ${sql.identifier(table)} WHERE ${where}) x`)) as unknown as { rows: Row[] }[];
  return r[0]?.rows ?? [];
}

const exists = (path: string) => stat(path).then((s) => s.isFile(), () => false);

export async function createDataExport(userId: string, opts: DataExportOptions, password?: string) {
  await mkdir(tmpDir(), { recursive: true });
  const work = await mkdtemp(join(tmpDir(), "dx-"));
  try {
    const tables = ["tags", "contacts", "contact_tags", "contact_item_tags", "important_dates", "relationships", "contact_prefs", "contact_favorites", "contact_tastes", "duplicate_dismissals"];
    if (opts.dates) tables.push("personal_events");
    if (opts.gifts) tables.push("gift_ideas", "gifts_received", "gift_received_contacts");
    if (opts.notes) tables.push("interactions", "appointments", "appointment_contacts");
    if (opts.projects) tables.push("projects", "project_contacts", "project_notes", "reminders");
    if (opts.wishes) tables.push("wishes");

    const data: Record<string, Row[]> = {};
    for (const t of tables) data[t] = await dump(t, userId);

    // Nada de sincronización: ni calendarios, ni ids de Todoist ni de llamadas del móvil
    for (const r of data["appointments"] ?? []) Object.assign(r, { calendar_account_id: null, calendar_url: "", calendar_name: "", remote_account_id: null, remote_calendar_url: "", remote_href: "", remote_etag: "", remote_ics: "", synced_hash: "", sync_status: "none", sync_error: "" });
    for (const r of data["interactions"] ?? []) r["external_id"] = null;
    for (const r of data["reminders"] ?? []) Object.assign(r, { todoist_id: null, todoist_synced_at: null, todoist_unlinked: false });

    // Adjuntos: solo los de lo que se exporta (los de llamadas sin identificar no)
    const attachments = (await dump("interaction_attachments", userId)).filter((r) => {
      if (r["unknown_call_id"]) return false;
      if (r["personal_event_id"]) return opts.dates;
      return opts.notes && !!(r["interaction_id"] || r["appointment_id"]);
    });
    if (attachments.length) data["interaction_attachments"] = attachments;

    // Fotos y adjuntos que se llevan
    await mkdir(join(work, "photos"), { recursive: true });
    await mkdir(join(work, "attachments"), { recursive: true });
    const photoKeys = new Set<string>();
    for (const [table, cols] of [["contacts", ["photo_key", "cover_key"]], ["personal_events", ["photo_key"]], ["gift_ideas", ["image_key"]], ["gifts_received", ["image_key"]], ["wishes", ["image_key"]]] as const)
      for (const r of data[table] ?? []) for (const c of cols) if (typeof r[c] === "string" && /^[\w-]+$/.test(r[c] as string)) photoKeys.add(r[c] as string);
    let photos = 0;
    for (const key of photoKeys) {
      const ext = key.endsWith("-png") ? "png" : "jpg";
      for (const suffix of ["", "_thumb", "_orig"]) {
        const name = `${key}${suffix}.${ext}`;
        if (await exists(join(photosDir(), name))) {
          await copyFile(join(photosDir(), name), join(work, "photos", name));
          if (suffix === "") photos++;
        }
      }
    }
    let files = 0;
    for (const r of attachments) {
      const key = String(r["file_key"] ?? "");
      if (!/^[\w][\w.-]*$/.test(key) || !(await exists(join(attachmentsDir(), key)))) continue;
      await copyFile(join(attachmentsDir(), key), join(work, "attachments", key));
      files++;
      const thumb = `${key}_thumb.jpg`;
      if (await exists(join(attachmentsDir(), thumb))) await copyFile(join(attachmentsDir(), thumb), join(work, "attachments", thumb));
    }

    const counts = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length]));
    const manifest = { app: "agendario-datos", version: APP_VERSION, createdAt: new Date().toISOString(), include: opts, counts, photos, attachments: files };
    await writeFile(join(work, "manifest.json"), JSON.stringify(manifest, null, 2));
    await writeFile(join(work, "db.json"), JSON.stringify(data));
    const tgz = join(work, "datos.tar.gz");
    await tar.c({ gzip: true, file: tgz, cwd: work, portable: true }, ["manifest.json", "db.json", "photos", "attachments"]);
    let body: Uint8Array = await readFile(tgz);
    if (password) {
      const e = new Encrypter();
      e.setPassphrase(password);
      body = await e.encrypt(body);
    }
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, "0");
    return { body, name: `agendario-datos-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.agendario`, counts, encrypted: !!password };
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
