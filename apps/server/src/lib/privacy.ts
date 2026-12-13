/**
 * Espacio privado (3.0): marcar y ocultar.
 *
 * Los datos son los de siempre; cada contacto, fecha, idea de regalo, apunte o cita lleva una marca (0 normal, 1 privado,
 * 2 más privado). Con el espacio cerrado el servidor NO lo entrega y NO lo sincroniza con nada de fuera. Se abre con una
 * clave (1 o 2); la web manda entonces el token firmado en la cabecera `x-privado` y solo esas peticiones ven lo privado
 * (los widgets, las notificaciones del móvil y la sincronización nunca llevan la cabecera: nunca lo ven).
 *
 * El nivel de la petición va en un AsyncLocalStorage: `privateLevel()` es 0 (cerrado) fuera de una petición con token
 * (programadores, sincronización, CardDAV…), así que ahí lo privado queda siempre fuera.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, lte, sql, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { getSetting, setSetting } from "./settings.js";

type Store = { level: 0 | 1 | 2 };
const als = new AsyncLocalStorage<Store>();

/** Nivel con el que se está viendo ahora mismo (0 = espacio cerrado). */
export const privateLevel = (): 0 | 1 | 2 => als.getStore()?.level ?? 0;
export const runWithLevel = <T>(level: 0 | 1 | 2, fn: () => T): T => als.run({ level }, fn);

/** Condición SQL: la fila es visible con el nivel actual. */
export const visibleLevel = (col: PgColumn): SQL => lte(col, privateLevel());
export const andVisible = (col: PgColumn, ...rest: (SQL | undefined)[]) => and(visibleLevel(col), ...rest)!;
/** «solo lo normal» (para sincronizar con fuera): nunca depende de la petición */
export const onlyNormal = (col: PgColumn): SQL => sql`${col} = 0`;

// ---------- Token de «espacio abierto» ----------
let secret: string | null = null;
async function getSecret() {
  if (secret) return secret;
  let s = await getSetting<string | null>("auth.privateSecret", null);
  if (!s) {
    s = randomBytes(32).toString("base64url");
    await setSetting("auth.privateSecret", s);
  }
  return (secret = s);
}
const sign = async (sessionId: string, level: number, exp: number) => createHmac("sha256", await getSecret()).update(`${sessionId}|${level}|${exp}`).digest("base64url");

export const TOKEN_HOURS = 12;
export async function makeToken(sessionId: string, level: 1 | 2) {
  const exp = Date.now() + TOKEN_HOURS * 3_600_000;
  return `${level}.${exp}.${await sign(sessionId, level, exp)}`;
}
/** 0 si falta, está mal firmado o ha caducado. Va ligado a la sesión: otro usuario o sesión no lo puede usar. */
export async function levelFromToken(sessionId: string, token: string | undefined): Promise<0 | 1 | 2> {
  const m = token?.match(/^([12])\.(\d{10,15})\.([\w-]+)$/);
  if (!m) return 0;
  const level = Number(m[1]);
  const exp = Number(m[2]);
  if (exp < Date.now()) return 0;
  const want = Buffer.from(await sign(sessionId, level, exp));
  const got = Buffer.from(m[3]!);
  return want.length === got.length && timingSafeEqual(want, got) ? (level as 1 | 2) : 0;
}

// ---------- Freno a los intentos de clave ----------
const fails = new Map<string, { n: number; until: number }>();
export function checkAttempts(key: string) {
  const f = fails.get(key);
  if (f && f.until > Date.now()) throw new Error(`Demasiados intentos. Espera ${Math.ceil((f.until - Date.now()) / 1000)} segundos.`);
}
export function failAttempt(key: string) {
  const f = fails.get(key) ?? { n: 0, until: 0 };
  f.n += 1;
  if (f.n >= 5) { f.until = Date.now() + Math.min(15 * 60_000, 15_000 * 2 ** (f.n - 5)); }
  fails.set(key, f);
  // Aviso por correo (si el usuario lo ha configurado) al llegar a 5 fallos seguidos y cada 5 más
  if (f.n % 5 === 0) void import("./mailer.js").then((m) => m.alertPrivateFailures(key, f.n)).catch(() => {});
}
export const clearAttempts = (key: string) => fails.delete(key);

/**
 * Las exportaciones y descargas de copias llevan TODO (también lo privado): con el espacio privado activado
 * en la cuenta solo se permiten con el espacio abierto.
 */
export async function requireOpenIfPrivate(userId: string) {
  if (privateLevel() > 0) return;
  const { db, schema } = await import("../db/index.js");
  const { eq } = await import("drizzle-orm");
  const [k] = await db.select({ u: schema.privateKeys.userId }).from(schema.privateKeys).where(eq(schema.privateKeys.userId, userId));
  if (k) {
    const { HTTPException } = await import("hono/http-exception");
    throw new HTTPException(403, { message: "Abre el espacio privado para exportar o descargar copias (llevan también lo privado)." });
  }
}
