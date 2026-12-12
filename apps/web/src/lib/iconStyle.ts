/** Estilo de los iconos: «Minimalista» (todos de línea, en el color del tema) o «Colorido». Se guarda en cada dispositivo. */
import { useSyncExternalStore } from "react";

export type IconStyle = "mono" | "color";
const KEY = "agendario-iconos";
const listeners = new Set<() => void>();

export function getIconStyle(): IconStyle {
  try { return localStorage.getItem(KEY) === "color" ? "color" : "mono"; } catch { return "mono"; }
}
export function applyIconStyle(s: IconStyle = getIconStyle()) {
  document.documentElement.classList.toggle("icons-color", s === "color");
}
export function setIconStyle(s: IconStyle) {
  try { if (s === "color") localStorage.setItem(KEY, "color"); else localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ }
  applyIconStyle(s);
  listeners.forEach((l) => l());
}
export function useIconStyle(): IconStyle {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; }, getIconStyle, () => "mono" as IconStyle);
}
