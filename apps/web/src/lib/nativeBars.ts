/**
 * Barras nativas del iPad y el iPhone (Liquid Glass). La web dice qué pestañas y botones hay y la parte nativa
 * (apps/mobile/ios/App/App/NativeBars.swift) los dibuja y avisa de los toques. En Android y en la web no se usa.
 */
import { registerPlugin } from "@capacitor/core";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { onThemeIcon } from "./theme";

export interface BarItem {
  id: string;
  label: string;
  /** Nombre del icono de Apple (SF Symbols); sin él se ve el texto de `label` */
  symbol?: string;
  image?: string;
  initials?: string;
  prominent?: boolean;
  menu?: { id: string; title: string; checked?: boolean }[];
  onSelect: (option?: string) => void;
}
export interface BarTab { id: string; title: string; symbol: string; badge?: string }
export interface Bars { title: string; selected?: string; tabs: BarTab[]; left: BarItem[]; right: BarItem[]; onTab: (id: string) => void }

interface Insets { top?: number; bottom?: number }
const Plugin = registerPlugin<{
  update(o: Record<string, unknown>): Promise<Insets>;
  addListener(e: "tab", fn: (d: { id: string }) => void): Promise<{ remove(): Promise<void> }>;
  addListener(e: "item", fn: (d: { id: string; option?: string }) => void): Promise<{ remove(): Promise<void> }>;
  addListener(e: "insets", fn: (d: Insets) => void): Promise<{ remove(): Promise<void> }>;
}>("NativeBars");

/** Lo que ocupan las barras: lo usan la cabecera y lo que va pegado abajo (ios.css). */
function setInsets(i: Insets) {
  const s = document.documentElement.style;
  if (i.top !== undefined) s.setProperty("--nat-top", `${i.top}px`);
  if (i.bottom !== undefined) s.setProperty("--nat-bottom", `${i.bottom}px`);
}

/** Color de una variable CSS en hexadecimal (los de Tailwind están en oklch y UIKit no los entiende). */
function cssHex(name: string) {
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!ctx) return "#4338ca";
  ctx.fillStyle = "#4338ca";
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  ctx.fillRect(0, 0, 1, 1);
  return `#${[...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}

// ---------- Botones que pone cada página (p. ej. «Hoy» y «Nueva cita») ----------

const none: BarItem[] = [];
let pageItems = none;
const listeners = new Set<() => void>();
const setPageItems = (items: BarItem[]) => { pageItems = items; listeners.forEach((l) => l()); };

/** Botones de la página en la barra nativa; se quitan al salir. `key` cambia cuando cambia la lista. */
export function usePageBarItems(items: BarItem[], key: string) {
  const live = useRef(items);
  live.current = items;
  useEffect(() => {
    if (!live.current.length) return;
    // Se llama siempre a la función actual aunque la página se haya vuelto a pintar
    setPageItems(live.current.map((it) => ({ ...it, onSelect: (o) => live.current.find((x) => x.id === it.id)?.onSelect(o) })));
    return () => setPageItems(none);
  }, [key]);
}
export const useBarItemsOfPage = () => useSyncExternalStore((l) => { listeners.add(l); return () => void listeners.delete(l); }, () => pageItems);

/** Ventanas de la web que ocupan la pantalla: las barras nativas irían por encima, así que se apartan. */
const OVERLAY = '[aria-modal="true"], .lg-scrim';

export function useNativeBars(enabled: boolean, bars: Bars) {
  const live = useRef(bars);
  live.current = bars;
  const sent = useRef("");
  const push = useRef((_visible = true) => undefined as void);
  push.current = (visible = true) => {
    const { title, selected, tabs, left, right } = live.current;
    const plain = (i: BarItem) => { const { onSelect: _, ...rest } = i; return rest; };
    const dark = document.documentElement.classList.contains("dark");
    const state = {
      visible: visible && !document.querySelector(OVERLAY),
      dark,
      tint: cssHex("--color-indigo-700"),
      // Fondo con letra blanca (botón destacado e iniciales): en oscuro la escala va al revés
      accent: cssHex(dark ? "--color-indigo-400" : "--color-indigo-700"),
      title, ...(selected ? { selected } : {}), tabs, left: left.map(plain), right: right.map(plain),
    };
    const text = JSON.stringify(state);
    if (text === sent.current) return;
    sent.current = text;
    void Plugin.update(state).then(setInsets).catch(() => undefined);
  };

  useEffect(() => { if (enabled) push.current(); });

  useEffect(() => {
    if (!enabled) return;
    const subs = [
      Plugin.addListener("tab", (d) => live.current.onTab(d.id)),
      Plugin.addListener("item", (d) => [...live.current.left, ...live.current.right].find((i) => i.id === d.id)?.onSelect(d.option)),
      Plugin.addListener("insets", setInsets),
    ];
    let frame = 0;
    const later = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; push.current(); }); };
    const dom = new MutationObserver(later);
    dom.observe(document.body, { childList: true, subtree: true });
    const theme = new MutationObserver(later);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    const offTheme = onThemeIcon(later);
    return () => {
      dom.disconnect(); theme.disconnect(); offTheme(); cancelAnimationFrame(frame);
      subs.forEach((s) => void s.then((h) => h.remove()).catch(() => undefined));
      push.current(false); // sin marco de la app (acceso, cambio de servidor) no hay barras
    };
  }, [enabled]);
}
