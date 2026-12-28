/**
 * Espacio privado (3.0): marcar y ocultar.
 *
 * Las cosas privadas llevan una marca en el servidor (0 normal · 1 privado · 2 más privado) y, con el espacio cerrado,
 * el servidor no las entrega. Al introducir la clave el servidor devuelve un token firmado (12 h, ligado a esta sesión)
 * que la web manda en la cabecera `x-privado`. Aquí solo se guarda ese token, en memoria: al bloquear se borra.
 */
import { isApp, setPrivateTokenProvider } from "./platform";
import { useSyncExternalStore } from "react";

// ---------- Sesión (solo en memoria) ----------

type Session = { level: 1 | 2; token: string; /** Instante en que se abrió (lo que se pida después no se guarda en el dispositivo) */ openedAt: number; /** Entrada hecha a mano con la clave */ manual: boolean } | null;
let session: Session = null;
const listeners = new Set<() => void>();
const lockHooks = new Set<(openedAt: number) => void>();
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

export function unlockVault(level: 1 | 2, token: string, manual = true) {
  session = { level, token, openedAt: Date.now(), manual };
  armIdle();
  emit();
}
/** Token para la cabecera `x-privado` (null = cerrado). */
export const privateToken = () => session?.token ?? null;
setPrivateTokenProvider(privateToken);
/** Instante en que se abrió el espacio ahora mismo (null = cerrado). */
export const openedSince = () => session?.openedAt ?? null;
export function lockVault() {
  if (!session) return;
  const since = session.openedAt;
  session = null;
  clearTimeout(idle);
  // Un fallo al limpiar (o en un oyente de la pantalla) nunca debe tumbar la app al ir a segundo plano
  lockHooks.forEach((h) => { try { h(since); } catch { /* sigue */ } });
  try { emit(); } catch { /* sigue */ }
}
export const vaultSession = () => session;
/** Para borrar de memoria lo descifrado (p. ej. la caché de consultas) al bloquear. */
export function onVaultLock(fn: (openedAt: number) => void) {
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
  return useSyncExternalStore(subscribe, () => session?.level ?? 0);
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

