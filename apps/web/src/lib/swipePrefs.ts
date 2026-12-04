import { useSyncExternalStore } from "react";
import type { IconName } from "../components/Icon";
import { isApp } from "./platform";

/** Gestos de cada lista (en este dispositivo): activados · lados cambiados · desactivados. */
export type SwipeMode = "on" | "swap" | "off";

type Side = { label: string; color: string };
const green = "#047857", indigo = "#4338ca", red = "#b91c1c", amber = "#92400e";

/** `right` = al deslizar hacia la derecha · `left` = hacia la izquierda (tal como vienen de fábrica). */
export const swipeLists = [
  { id: "contactos", name: "Lista de contactos", right: { label: "Escribir", color: indigo }, left: { label: "Llamar", color: green } },
  { id: "ideas", name: "Ideas de regalo", right: { label: "Asignar", color: indigo }, left: { label: "Borrar", color: red } },
  { id: "recordatorios", name: "Recordatorios", right: { label: "Hecho", color: green }, left: { label: "Posponer", color: amber } },
  { id: "notas", name: "Últimas notas", right: { label: "Editar", color: indigo }, left: { label: "Borrar", color: red } },
  { id: "llamadas", name: "Llamadas (en la ficha)", right: { label: "Llamar", color: green }, left: { label: "Anotar", color: indigo } },
  { id: "deseos", name: "Mis deseos", right: { label: "A una lista", color: indigo }, left: { label: "Borrar", color: red } },
  { id: "papelera", name: "Papelera", right: { label: "Restaurar", color: green }, left: { label: "Borrar ya", color: red } },
] as const satisfies readonly { id: string; name: string; right: Side; left: Side }[];

export type SwipeList = (typeof swipeLists)[number]["id"];

// La lista de contactos conserva la clave de la 1.8
const key = (list: SwipeList) => (list === "contactos" ? "agendario-gestos" : `agendario-gestos-${list}`);
const EVT = "agendario-gestos-change";

export function getSwipeMode(list: SwipeList): SwipeMode {
  try {
    const v = localStorage.getItem(key(list));
    return v === "swap" || v === "off" ? v : "on";
  } catch {
    return "on";
  }
}

export function setSwipeMode(list: SwipeList, m: SwipeMode) {
  try { localStorage.setItem(key(list), m); } catch { /* sin almacenamiento */ }
  window.dispatchEvent(new Event(EVT));
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVT, cb); window.removeEventListener("storage", cb); };
};

export function useSwipeMode(list: SwipeList): SwipeMode {
  return useSyncExternalStore(subscribe, () => getSwipeMode(list), () => "on" as SwipeMode);
}

export interface SwipeAction { label: string; icon: IconName; color: string; run: () => void }

/** Propiedades de <SwipeRow> para una lista, según lo elegido en Ajustes › Gestos (solo en la app). */
export function useListSwipe(list: SwipeList) {
  const mode = useSwipeMode(list);
  return (right: SwipeAction | undefined, left: SwipeAction | undefined) => ({
    enabled: isApp && mode !== "off",
    right: mode === "swap" ? left : right,
    left: mode === "swap" ? right : left,
  });
}
