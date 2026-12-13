/**
 * Espacio privado cifrado (beta 3.0).
 *
 * Todo el cifrado ocurre aquí, en el navegador o la app: el servidor solo guarda texto cifrado.
 * Claves en memoria únicamente mientras está desbloqueado; al bloquear se borran.
 *
 * Baúl de claves (tamaño fijo, siempre igual, tenga o no segunda clave):
 *   versión(1) | sal(16) | casilla 1 (93) | casilla 2 (93)
 *   casilla = nonce(12) + AES-GCM( nivel(1) | K1(32) | K2(32) ) con la llave derivada de la clave
 * - La casilla 1 la abre la clave 1 (nivel 1: K1). La casilla 2 la abre la clave 2 (nivel 2: K1 y K2).
 * - Si no hay clave 2, la casilla 2 son bytes aleatorios: desde fuera no se distingue de una real.
 * - Elementos: AES-GCM con K1 (nivel 1) o K2 (nivel 2); el texto va rellenado a múltiplos de 1 KB,
 *   y el contacto, el tipo y el nivel van dentro de lo cifrado.
 */
import { isApp } from "./platform";
import { useSyncExternalStore } from "react";

const VERSION = 1;
const SALT_LEN = 16;
const NONCE_LEN = 12;
const KEY_LEN = 32;
const PLAIN_LEN = 1 + KEY_LEN + KEY_LEN;
const SLOT_LEN = NONCE_LEN + PLAIN_LEN + 16;
/** Vueltas de PBKDF2-SHA256 (recomendación actual de OWASP). Si se cambia, subir VERSION. */
const ITERATIONS = 600_000;
const PAD = 1024;

type Bytes = Uint8Array<ArrayBuffer>;
const enc = new TextEncoder();
const dec = new TextDecoder();

const rand = (n: number) => crypto.getRandomValues(new Uint8Array(n));
export const toB64 = (b: Bytes) => {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
export const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function wrapKey(pass: string, salt: Bytes, usage: KeyUsage[]) {
  const base = await crypto.subtle.importKey("raw", enc.encode(pass.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, base, { name: "AES-GCM", length: 256 }, false, usage);
}
const rawKey = (k: Bytes, usage: KeyUsage[]) => crypto.subtle.importKey("raw", k, "AES-GCM", false, usage);

async function seal(key: CryptoKey, plain: Bytes) {
  const nonce = rand(NONCE_LEN);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, plain));
  const out = new Uint8Array(NONCE_LEN + ct.length);
  out.set(nonce);
  out.set(ct, NONCE_LEN);
  return out;
}
async function open(key: CryptoKey, data: Bytes): Promise<Uint8Array | null> {
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: data.subarray(0, NONCE_LEN) }, key, data.subarray(NONCE_LEN)));
  } catch {
    return null;
  }
}

type Keys = { k1: Bytes; k2: Bytes | null };
export type Opened = Keys & { level: 1 | 2 };

function pack(salt: Bytes, slot1: Bytes, slot2: Bytes) {
  const out = new Uint8Array(1 + SALT_LEN + SLOT_LEN * 2);
  out[0] = VERSION;
  out.set(salt, 1);
  out.set(slot1, 1 + SALT_LEN);
  out.set(slot2, 1 + SALT_LEN + SLOT_LEN);
  return toB64(out);
}
function unpack(blob: string) {
  const b = fromB64(blob);
  if (b.length !== 1 + SALT_LEN + SLOT_LEN * 2 || b[0] !== VERSION) throw new Error("Formato del espacio privado no reconocido");
  return { salt: b.subarray(1, 1 + SALT_LEN), slot1: b.subarray(1 + SALT_LEN, 1 + SALT_LEN + SLOT_LEN), slot2: b.subarray(1 + SALT_LEN + SLOT_LEN) };
}
const plainSlot = (level: 1 | 2, k1: Bytes, k2: Bytes | null) => {
  const p = new Uint8Array(PLAIN_LEN);
  p[0] = level;
  p.set(k1, 1);
  if (k2) p.set(k2, 1 + KEY_LEN);
  return p;
};

/** Crea un baúl nuevo con la clave 1. */
export async function createVaultBlob(pass1: string): Promise<{ blob: string; opened: Opened }> {
  const salt = rand(SALT_LEN);
  const k1 = rand(KEY_LEN);
  const w = await wrapKey(pass1, salt, ["encrypt"]);
  const slot1 = await seal(w, plainSlot(1, k1, null));
  return { blob: pack(salt, slot1, rand(SLOT_LEN)), opened: { level: 1, k1, k2: null } };
}

/** Intenta abrir el baúl con una clave. null = clave incorrecta (no dice si hay baúl, niveles ni nada más). */
export async function openVaultBlob(blob: string | null, pass: string): Promise<Opened | null> {
  if (!blob) {
    // Sin baúl: se hace el mismo trabajo para que no se note por el tiempo
    await wrapKey(pass, rand(SALT_LEN), ["decrypt"]);
    return null;
  }
  let parts: ReturnType<typeof unpack>;
  try {
    parts = unpack(blob);
  } catch {
    await wrapKey(pass, rand(SALT_LEN), ["decrypt"]); // baúl ilegible: igual que una clave incorrecta
    return null;
  }
  const { salt, slot1, slot2 } = parts;
  const w = await wrapKey(pass, salt, ["decrypt"]);
  for (const [slot, level] of [[slot1, 1], [slot2, 2]] as const) {
    const p = await open(w, slot);
    if (p && p.length === PLAIN_LEN && p[0] === level) {
      const k2 = level === 2 ? p.slice(1 + KEY_LEN) : null;
      return { level, k1: p.slice(1, 1 + KEY_LEN), k2 };
    }
  }
  return null;
}

/** ¿Esta clave abre exactamente este nivel? (para confirmar la clave antes de un cambio) */
export async function checkPass(blob: string, pass: string, level: 1 | 2) {
  const o = await openVaultBlob(blob, pass);
  return o?.level === level ? o : null;
}

/** Cambia la clave de un nivel (mismas claves de datos, nuevo envoltorio). Hay que estar dentro con ese nivel o con el 2. */
export async function rewrapBlob(blob: string, s: Opened, which: 1 | 2, newPass: string) {
  const { salt, slot1, slot2 } = unpack(blob);
  const w = await wrapKey(newPass, salt, ["encrypt"]);
  if (which === 1) return pack(salt, await seal(w, plainSlot(1, s.k1, null)), slot2);
  if (!s.k2) throw new Error("Falta la clave del nivel 2");
  return pack(salt, slot1, await seal(w, plainSlot(2, s.k1, s.k2)));
}

/**
 * Pone o cambia la clave adicional (nivel 2). Si se da la clave adicional actual y es válida, se conservan
 * sus datos; si no, se crea un nivel 2 nuevo (y lo que hubiera en un nivel 2 anterior deja de poder leerse).
 */
export async function setSecondPass(blob: string, s: Opened, newPass: string, currentPass2: string): Promise<string> {
  const { salt, slot1 } = unpack(blob);
  let k2: Bytes | null = null;
  if (currentPass2) {
    const o = await checkPass(blob, currentPass2, 2);
    if (!o) throw new Error("La clave adicional actual no es correcta");
    k2 = o.k2;
  }
  k2 ??= rand(KEY_LEN);
  const w = await wrapKey(newPass, salt, ["encrypt"]);
  return pack(salt, slot1, await seal(w, plainSlot(2, s.k1, k2)));
}

// ---------- Elementos ----------

/** Tipos que se pueden crear a mano dentro del espacio privado. */
export const privateKinds = ["nota", "regalo", "cita", "fecha"] as const;
/** «ajuste» = «lo nuevo de este contacto es privado» (cifrado como todo; nunca se muestra como elemento) */
export type PrivateKind = (typeof privateKinds)[number] | "contacto" | "ajuste";
/**
 * Lo que había antes de pasarlo a privado (los mismos datos que acepta la API al crearlo), para poder devolverlo a normal.
 * Las fotos y los adjuntos no se pasan.
 */
export type MoveSrc =
  | { t: "interaction"; input: Record<string, unknown> }
  | { t: "gift"; input: Record<string, unknown> }
  | { t: "appointment"; input: Record<string, unknown> }
  | { t: "date"; input: Record<string, unknown> }
  | { t: "contact"; input: Record<string, unknown>; dates: Record<string, unknown>[]; ideas: Record<string, unknown>[]; notes: Record<string, unknown>[]; /** Ficha completa cifrada aparte (beta.5): fotos, adjuntos, citas, avisos, historial… */ blobId?: string; counts?: Record<string, number> };
export type PrivateItem = {
  v: 1;
  /** Contacto al que pertenece (null = suelto) */
  contact: string | null;
  kind: PrivateKind;
  title: string;
  text: string;
  /** Fecha (AAAA-MM-DD) para citas y fechas */
  date?: string;
  level: 1 | 2;
  at: string;
  /** Si viene de un elemento que ya existía: cómo era, para devolverlo a normal */
  src?: MoveSrc;
};

export async function encryptItem(s: Opened, item: PrivateItem): Promise<string> {
  if (item.level === 2 && !s.k2) throw new Error("Hace falta la clave del nivel 2");
  const key = await rawKey(item.level === 2 ? s.k2! : s.k1, ["encrypt"]);
  const body = enc.encode(JSON.stringify(item));
  const total = Math.ceil((4 + body.length) / PAD) * PAD;
  const plain = new Uint8Array(total); // el relleno son ceros
  new DataView(plain.buffer).setUint32(0, body.length);
  plain.set(body, 4);
  return toB64(await seal(key, plain));
}

/** Datos grandes (la ficha completa de un contacto): texto cifrado con la llave del nivel, en base64. */
export async function encryptBlob(s: Opened, level: 1 | 2, text: string): Promise<string> {
  if (level === 2 && !s.k2) throw new Error("Hace falta la clave del nivel 2");
  const key = await rawKey(level === 2 ? s.k2! : s.k1, ["encrypt"]);
  return toB64(await seal(key, enc.encode(text)));
}
export async function decryptBlob(s: Opened, blob: string): Promise<string | null> {
  const data = fromB64(blob);
  for (const k of [s.k1, s.k2]) {
    if (!k) continue;
    const p = await open(await rawKey(k, ["decrypt"]), data);
    if (p) return dec.decode(p);
  }
  return null;
}

/** null = no se puede leer con esta sesión (p. ej. un elemento del nivel 2 estando con la clave 1). */
export async function decryptItem(s: Opened, blob: string): Promise<PrivateItem | null> {
  const data = fromB64(blob);
  for (const k of [s.k1, s.k2]) {
    if (!k) continue;
    const p = await open(await rawKey(k, ["decrypt"]), data);
    if (!p) continue;
    const len = new DataView(p.buffer, p.byteOffset).getUint32(0);
    try {
      return JSON.parse(dec.decode(p.subarray(4, 4 + len))) as PrivateItem;
    } catch {
      return null;
    }
  }
  return null;
}

// ---------- Sesión (solo en memoria) ----------

type Session = { opened: Opened; /** Entrada hecha a mano con la clave (no justo después de un cambio de clave) */ manual: boolean } | null;
let session: Session = null;
const listeners = new Set<() => void>();
const lockHooks = new Set<() => void>();
/** Minutos sin actividad hasta bloquear (se guarda en este dispositivo; no es secreto). */
export const IDLE_OPTIONS = [1, 2, 5, 10, 15, 30] as const;
export const DEFAULT_IDLE_MIN = 5;
const IDLE_KEY = "agendario-privado-minutos";
export function getIdleMinutes(): number {
  try {
    const v = Number(localStorage.getItem(IDLE_KEY));
    if ((IDLE_OPTIONS as readonly number[]).includes(v)) return v;
  } catch { /* sin guardar */ }
  return DEFAULT_IDLE_MIN;
}
export function setIdleMinutes(m: number) {
  try { m === DEFAULT_IDLE_MIN ? localStorage.removeItem(IDLE_KEY) : localStorage.setItem(IDLE_KEY, String(m)); } catch { /* sin almacenamiento */ }
  armIdle();
}
let idle: ReturnType<typeof setTimeout> | undefined;

const emit = () => listeners.forEach((l) => l());
function armIdle() {
  clearTimeout(idle);
  if (session) idle = setTimeout(lockVault, getIdleMinutes() * 60_000);
}

export function unlockVault(opened: Opened, manual = true) {
  session = { opened, manual };
  armIdle();
  emit();
}
export function lockVault() {
  if (!session) return;
  session.opened.k1.fill(0);
  session.opened.k2?.fill(0);
  session = null;
  clearTimeout(idle);
  // Un fallo al limpiar (o en un oyente de la pantalla) nunca debe tumbar la app al ir a segundo plano
  lockHooks.forEach((h) => { try { h(); } catch { /* sigue */ } });
  try { emit(); } catch { /* sigue */ }
}
export const vaultSession = () => session;
/** Para borrar de memoria lo descifrado (p. ej. la caché de consultas) al bloquear. */
export function onVaultLock(fn: () => void) {
  lockHooks.add(fn);
  return () => void lockHooks.delete(fn);
}

if (typeof document !== "undefined") {
  // Al salir de la app, apagar la pantalla o cambiar de pestaña: se bloquea
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && lockVault());
  window.addEventListener("pagehide", lockVault);
  for (const ev of ["pointerdown", "keydown", "touchstart"]) document.addEventListener(ev, armIdle, { passive: true });
  // En la app de Android: al irse a segundo plano (aunque la vista web no avise), se bloquea
  if (isApp) void import("@capacitor/app").then(({ App }) => App.addListener("appStateChange", ({ isActive }) => { if (!isActive) lockVault(); })).catch(() => undefined);
}

const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
/** Nivel actual: 0 = bloqueado, 1 o 2 = desbloqueado. */
export function useVaultLevel(): 0 | 1 | 2 {
  return useSyncExternalStore(subscribe, () => session?.opened.level ?? 0);
}
export function useVaultManual(): boolean {
  return useSyncExternalStore(subscribe, () => session?.manual ?? false);
}

// ---------- Atajo de teclado (web de escritorio) ----------

export type Shortcut = { ctrl: boolean; alt: boolean; shift: boolean; meta: boolean; code: string };
const SHORTCUT_KEY = "agendario-atajo-privado";
export const defaultShortcut: Shortcut = { ctrl: true, alt: true, shift: false, meta: false, code: "KeyP" };

export function getShortcut(): Shortcut {
  try {
    const v = JSON.parse(localStorage.getItem(SHORTCUT_KEY) ?? "null") as Shortcut | null;
    if (v && typeof v.code === "string") return { ctrl: !!v.ctrl, alt: !!v.alt, shift: !!v.shift, meta: !!v.meta, code: v.code };
  } catch { /* sin guardar */ }
  return defaultShortcut;
}
export function setShortcut(s: Shortcut | null) {
  try { s ? localStorage.setItem(SHORTCUT_KEY, JSON.stringify(s)) : localStorage.removeItem(SHORTCUT_KEY); } catch { /* sin almacenamiento */ }
}
export const matchShortcut = (e: KeyboardEvent, s = getShortcut()) =>
  e.code === s.code && e.ctrlKey === s.ctrl && e.altKey === s.alt && e.shiftKey === s.shift && e.metaKey === s.meta;
const codeName = (c: string) => c.replace(/^Key/, "").replace(/^Digit/, "");
export const shortcutText = (s: Shortcut) =>
  [s.ctrl && "Ctrl", s.alt && "Alt", s.shift && "Mayús", s.meta && "Cmd", codeName(s.code)].filter(Boolean).join("+");
/** Del evento de teclado a atajo; null si no vale (hace falta Ctrl, Alt o Cmd más una letra o cifra). */
export function shortcutFrom(e: KeyboardEvent): Shortcut | null {
  if (!/^(Key[A-Z]|Digit\d)$/.test(e.code)) return null;
  if (!(e.ctrlKey || e.altKey || e.metaKey)) return null;
  return { ctrl: e.ctrlKey, alt: e.altKey, shift: e.shiftKey, meta: e.metaKey, code: e.code };
}

/** WebCrypto solo existe en páginas seguras (HTTPS o localhost). */
export const cryptoDisponible = () => typeof crypto !== "undefined" && !!crypto.subtle;
export const AVISO_HTTPS = "Este navegador solo permite el cifrado en páginas con HTTPS (o en localhost). Abre Agendario con una dirección https:// para usar el espacio privado.";
