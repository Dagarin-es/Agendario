/**
 * 2.10.0 · Bloqueo opcional de la app con PIN (y huella o cara en el móvil).
 *
 * Es un bloqueo de pantalla POR DISPOSITIVO: el PIN no es la contraseña de la cuenta y no viaja al servidor.
 * Se guarda solo su hash (PBKDF2 con sal) en este dispositivo. No cifra los datos: evita que alguien
 * que coja el móvil o el ordenador desbloqueado entre en la agenda.
 */
import { useSyncExternalStore } from "react";
import { nativeApi } from "./native";
import { isApp } from "./platform";

const KEY = "agendario-bloqueo";
const FAILS = "agendario-bloqueo-fallos";
const ITERS = 250_000;

export type LockConfig = {
  salt: string;
  hash: string;
  iters: number;
  len: number;
  /** Usar huella o cara (solo en la app) */
  bio: boolean;
  /** Segundos en segundo plano antes de volver a pedirlo; 0 = siempre que se vuelva */
  after: number;
  /** Ocultar el contenido en «apps recientes» y capturas (solo en la app) */
  secure: boolean;
};

export const AFTER_OPTIONS: [number, string][] = [
  [0, "Al momento"],
  [60, "Tras 1 minuto"],
  [300, "Tras 5 minutos"],
  [900, "Tras 15 minutos"],
];

export const lockSupported = () => typeof crypto !== "undefined" && !!crypto.subtle;

export function getLock(): LockConfig | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<LockConfig> | null;
    if (v && typeof v.salt === "string" && typeof v.hash === "string" && typeof v.iters === "number") {
      return { salt: v.salt, hash: v.hash, iters: v.iters, len: v.len ?? 4, bio: !!v.bio, after: v.after ?? 60, secure: !!v.secure };
    }
  } catch { /* sin almacenamiento */ }
  return null;
}
function saveLock(c: LockConfig | null) {
  try {
    if (c) localStorage.setItem(KEY, JSON.stringify(c));
    else localStorage.removeItem(KEY);
  } catch { /* sin almacenamiento */ }
  emit();
}

// ---------- Estado «bloqueada» (en memoria) ----------

let locked = !!getLock(); // al abrir la app, si hay PIN, empieza bloqueada
let hiddenAt = 0;
let unlocking = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const useLocked = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => locked && !!getLock());
export const useLockConfig = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => localStorage.getItem(KEY));

export function lockNow() {
  if (getLock()) { locked = true; emit(); }
}
export function setUnlocking(v: boolean) { unlocking = v; }

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    const c = getLock();
    if (!c) return;
    if (document.visibilityState === "hidden") {
      hiddenAt = Date.now();
    } else if (hiddenAt && !unlocking && Date.now() - hiddenAt >= c.after * 1000) {
      locked = true;
      emit();
    }
  });
}

// ---------- PIN ----------

const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b instanceof Uint8Array ? b : new Uint8Array(b))));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function derive(pin: string, salt: Uint8Array, iters: number) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  return b64(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as unknown as BufferSource, iterations: iters }, key, 256));
}

export const validPin = (pin: string) => /^\d{4,8}$/.test(pin);

/** Pone o cambia el PIN (conserva los demás ajustes del bloqueo). */
export async function setPin(pin: string) {
  if (!lockSupported()) throw new Error("Este navegador no permite guardar un PIN de forma segura (hace falta una conexión https).");
  if (!validPin(pin)) throw new Error("El PIN debe tener de 4 a 8 cifras");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const old = getLock();
  saveLock({ salt: b64(salt), hash: await derive(pin, salt, ITERS), iters: ITERS, len: pin.length, bio: old?.bio ?? false, after: old?.after ?? 60, secure: old?.secure ?? false });
  resetFails();
}

export function updateLock(patch: Partial<Pick<LockConfig, "bio" | "after" | "secure">>) {
  const c = getLock();
  if (c) saveLock({ ...c, ...patch });
}

export function removeLock() {
  saveLock(null);
  locked = false;
  resetFails();
  void nativeApi.setSecure?.(false).catch(() => undefined);
  emit();
}

// ---------- Fallos: espera creciente tras 5 seguidos ----------

type Fails = { n: number; until: number };
const fails = (): Fails => {
  try { return { n: 0, until: 0, ...(JSON.parse(localStorage.getItem(FAILS) ?? "{}") as Partial<Fails>) }; } catch { return { n: 0, until: 0 }; }
};
function resetFails() { try { localStorage.removeItem(FAILS); } catch { /* sin almacenamiento */ } }
/** Segundos que faltan para poder volver a probar (0 = ya se puede). */
export const waitSeconds = () => Math.max(0, Math.ceil((fails().until - Date.now()) / 1000));

/** Comprueba el PIN. Tras 5 fallos seguidos hay que esperar 30 s, luego 1, 5, 15 y 60 minutos. */
export async function checkPin(pin: string): Promise<"ok" | "bad" | "wait"> {
  const c = getLock();
  if (!c) return "ok";
  if (waitSeconds() > 0) return "wait";
  const same = (await derive(pin, unb64(c.salt), c.iters)) === c.hash;
  if (same) {
    resetFails();
    return "ok";
  }
  const f = fails();
  const n = f.n + 1;
  const steps = [30, 60, 300, 900, 3600];
  const level = Math.floor(n / 5) - 1; // 5 fallos → primer nivel
  const until = n % 5 === 0 ? Date.now() + steps[Math.min(level, steps.length - 1)]! * 1000 : 0;
  try { localStorage.setItem(FAILS, JSON.stringify({ n, until })); } catch { /* sin almacenamiento */ }
  return "bad";
}

export function unlock() {
  locked = false;
  hiddenAt = 0;
  emit();
}

/** Cómo se llama en este dispositivo («Face ID», «Touch ID» o «huella o cara»), o "" si no hay. */
export const biometricsName = async () => {
  if (!isApp || !nativeApi.biometricStatus) return "";
  try { const s = await nativeApi.biometricStatus(); return s.available ? s.name || "huella o cara" : ""; } catch { return ""; }
};
