/**
 * Espacio en disco (2.3.1): tamaño y espacio libre del disco donde están los datos de Agendario (`DATA_DIR`),
 * lo que ocupa cada tipo de dato y una alerta cuando queda menos del porcentaje elegido (por defecto, 10 %).
 */
import { sql } from "drizzle-orm";
import { readdir, stat, statfs } from "node:fs/promises";
import { join } from "node:path";
import type { StorageItem, StorageStatus } from "@agendario/shared";
import { config } from "../config.js";
import { db } from "../db/index.js";
import { getSetting, setSetting } from "./settings.js";

export const DEFAULT_ALERT_PCT = 10;
/** Margen para no avisar una y otra vez cuando el espacio libre baila justo alrededor del límite */
const HYSTERESIS = 2;

async function dirSize(dir: string): Promise<number> {
  let total = 0;
  const names = await readdir(dir, { withFileTypes: true }).catch(() => []);
  for (const e of names) {
    const p = join(dir, e.name);
    if (e.isDirectory()) total += await dirSize(p);
    else if (e.isFile()) total += (await stat(p).catch(() => null))?.size ?? 0;
  }
  return total;
}

/** Tipo de dato al que pertenece cada tabla que guarda claves de fotos */
function photoGroup(table: string): "contactos" | "regalos" | "otras" {
  if (table === "contacts") return "contactos";
  if (/gift|wish|idea/i.test(table)) return "regalos";
  return "otras";
}

/** Tamaño de cada fichero de /photos agrupado por tipo (según la tabla que guarda su clave). */
async function photoSizes() {
  const out = { contactos: 0, regalos: 0, otras: 0 };
  const cols = (await db.execute(sql`SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public' AND column_name IN ('photo_key', 'cover_key', 'image_key')`)) as unknown as { table_name: string; column_name: string }[];
  const owner = new Map<string, "contactos" | "regalos" | "otras">();
  for (const c of cols) {
    const rows = (await db.execute(sql.raw(`SELECT DISTINCT "${c.column_name}" AS k FROM "${c.table_name}" WHERE "${c.column_name}" IS NOT NULL AND "${c.column_name}" <> ''`))) as unknown as { k: string }[];
    for (const r of rows) if (!owner.has(r.k)) owner.set(r.k, photoGroup(c.table_name));
  }
  const dir = join(config.dataDir, "photos");
  for (const name of await readdir(dir).catch(() => [] as string[])) {
    const key = name.replace(/_thumb(\.[a-z]+)$/i, "$1").replace(/\.(jpg|png)$/i, "");
    const size = (await stat(join(dir, name)).catch(() => null))?.size ?? 0;
    out[owner.get(key) ?? "otras"] += size;
  }
  return out;
}

export async function storageSettings() {
  const alertPct = await getSetting<number>("storage.alertPct", DEFAULT_ALERT_PCT);
  const state = await getSetting<{ active: boolean; since: string | null }>("storage.alert", { active: false, since: null });
  return { alertPct, state };
}

/** Decide si la alerta está activa (con margen para que no parpadee) y lo guarda. */
async function updateAlert(freePct: number, alertPct: number) {
  const { state } = await storageSettings();
  let active = state.active;
  if (!active && freePct < alertPct) active = true;
  else if (active && freePct >= alertPct + HYSTERESIS) active = false;
  if (active !== state.active) await setSetting("storage.alert", { active, since: active ? new Date().toISOString() : null });
  return { active, since: active ? (state.active ? state.since : new Date().toISOString()) : null };
}

export async function getStorageStatus(): Promise<StorageStatus> {
  const fs = await statfs(config.dataDir);
  const totalBytes = fs.blocks * fs.bsize;
  const freeBytes = fs.bavail * fs.bsize;
  const usedBytes = Math.max(0, totalBytes - freeBytes);
  const freePct = totalBytes > 0 ? (freeBytes / totalBytes) * 100 : 100;
  const { alertPct } = await storageSettings();
  const al = await updateAlert(freePct, alertPct);

  const [dbRow] = (await db.execute(sql`SELECT pg_database_size(current_database())::bigint AS bytes`)) as unknown as { bytes: string }[];
  const photos = await photoSizes();
  const attachments = await dirSize(join(config.dataDir, "attachments"));
  const backups = await dirSize(join(config.dataDir, "backups"));
  const dataTotal = await dirSize(config.dataDir);
  const known = photos.contactos + photos.regalos + photos.otras + attachments + backups;
  const items: StorageItem[] = [
    { key: "db", label: "Base de datos (contactos, citas, regalos, apuntes…)", bytes: Number(dbRow?.bytes ?? 0) },
    { key: "photos-contacts", label: "Fotos y portadas de contactos", bytes: photos.contactos },
    { key: "photos-gifts", label: "Fotos de regalos y deseos", bytes: photos.regalos },
    { key: "attachments", label: "Adjuntos de las citas", bytes: attachments },
    { key: "backups", label: "Copias de seguridad en este disco", bytes: backups },
  ];
  if (photos.otras > 0) items.push({ key: "photos-other", label: "Otras fotos", bytes: photos.otras });
  const rest = Math.max(0, dataTotal - known);
  if (rest > 0) items.push({ key: "rest", label: "Otros ficheros de la carpeta de datos", bytes: rest });
  return { totalBytes, freeBytes, usedBytes, freePct, alertPct, alert: al.active, alertSince: al.since, items, checkedAt: new Date().toISOString() };
}

export async function setAlertPct(pct: number) {
  await setSetting("storage.alertPct", pct);
  return getStorageStatus();
}

/** Comprobación periódica: mantiene al día el estado de la alerta aunque nadie abra Ajustes. */
export function startStorageMonitor() {
  const tick = () => config.testMode ? undefined : void getStorageStatus().catch((e) => console.warn("Espacio en disco:", (e as Error).message));
  setTimeout(tick, 60_000).unref();
  setInterval(tick, 60 * 60_000).unref();
}
