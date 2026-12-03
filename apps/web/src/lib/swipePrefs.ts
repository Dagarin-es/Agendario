import { useSyncExternalStore } from "react";

/** Gestos de la lista de contactos (en este dispositivo): activados · lados cambiados · desactivados. */
export type SwipeMode = "on" | "swap" | "off";
const KEY = "agendario-gestos";
const EVT = "agendario-gestos-change";

export function getSwipeMode(): SwipeMode {
  try {
    const v = localStorage.getItem(KEY);
    return v === "swap" || v === "off" ? v : "on";
  } catch {
    return "on";
  }
}

export function setSwipeMode(m: SwipeMode) {
  try { localStorage.setItem(KEY, m); } catch { /* sin almacenamiento */ }
  window.dispatchEvent(new Event(EVT));
}

export function useSwipeMode(): SwipeMode {
  return useSyncExternalStore(
    (cb) => { window.addEventListener(EVT, cb); window.addEventListener("storage", cb); return () => { window.removeEventListener(EVT, cb); window.removeEventListener("storage", cb); }; },
    getSwipeMode,
    () => "on" as SwipeMode,
  );
}
