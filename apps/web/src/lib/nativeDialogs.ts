/**
 * Confirmaciones y menús de Apple (solo en el iPad y el iPhone; apps/mobile/ios/App/App/NativeDialogs.swift).
 * En Android y en la web se usan los de siempre: aquí todo devuelve «no» sin hacer nada.
 */
import { Children, isValidElement, type ReactNode } from "react";
import { bridge, cssHex, toHex, type MenuOption, type MenuSection } from "./nativeBars";
import { isIOS } from "./platform";

const look = () => ({ dark: document.documentElement.classList.contains("dark"), tint: cssHex("--color-indigo-700") });

/** El texto de un contenido de React, o null si lleva algo que no es texto (un componente propio). */
export function plainText(node: ReactNode): string | null {
  let out = "";
  for (const n of Children.toArray(node)) {
    if (typeof n === "string" || typeof n === "number") { out += n; continue; }
    if (!isValidElement<{ children?: ReactNode }>(n)) return null;
    if (n.type === "br") { out += "\n"; continue; }
    if (typeof n.type === "function" || (typeof n.type === "object" && n.type !== null)) return null;
    const inner = plainText(n.props.children);
    if (inner === null) return null;
    const block = n.type === "p" || n.type === "div" || n.type === "li";
    out += block && out ? `\n${inner}` : inner;
  }
  return out;
}

/** Aviso o pregunta del sistema. `null` = no se puede enseñar así y hay que usar la ventana de la web. */
export async function nativeConfirm(o: { title: string; message?: ReactNode; confirm: string; cancel?: string; danger?: boolean }): Promise<boolean | null> {
  if (!isIOS) return null;
  const message = plainText(o.message);
  if (message === null) return null;
  try {
    return (await bridge.alert({ title: o.title, ...(message ? { message } : {}), confirm: o.confirm, ...(o.cancel ? { cancel: o.cancel } : {}), danger: !!o.danger, ...look() })).ok;
  } catch {
    return null;
  }
}

export type MenuEntry = Omit<MenuOption, "id" | "items"> & { onSelect?: () => void; items?: MenuEntry[] };
export type MenuBlock = Omit<MenuSection, "items"> & { items: MenuEntry[] };

/** Pone número a cada opción para saber cuál se ha elegido. */
export function numbered(blocks: MenuBlock[]) {
  const actions: (() => void)[] = [];
  const one = ({ onSelect, items, ...rest }: MenuEntry): MenuOption =>
    items ? { ...rest, items: items.map(one) } : { ...rest, id: String(actions.push(onSelect ?? (() => undefined)) - 1) };
  const sections: MenuSection[] = blocks.filter((b) => b.items.length).map((b) => ({ ...b, items: b.items.map(one) }));
  return { sections, run: (id?: string) => { if (id) actions[Number(id)]?.(); } };
}

/**
 * Abre el menú de Apple sobre `anchor`. Si no se puede (Android, web o un iOS anterior al 17.4), llama a `fallback`,
 * que abre el de la web.
 */
export function openMenu(anchor: Element, blocks: MenuBlock[], fallback: () => void) {
  if (!isIOS) return fallback();
  const r = anchor.getBoundingClientRect();
  const v = window.visualViewport; // con el teclado abierto la página puede estar desplazada
  const { sections, run } = numbered(blocks);
  bridge.menu({ x: r.left - (v?.offsetLeft ?? 0), y: r.top - (v?.offsetTop ?? 0), width: r.width, height: r.height, sections, ...look() })
    .then((res) => run(res.id), fallback);
}

/** Color de fondo de una clase (p. ej. el punto de una etiqueta) para el icono de una opción. */
export function classHex(className: string) {
  const el = document.createElement("i");
  el.className = className;
  document.body.append(el);
  const color = getComputedStyle(el).backgroundColor;
  el.remove();
  return toHex(color);
}

/** Abre un enlace elegido en un menú (tel:, mailto: y las webs salen a su app; lo decide Capacitor). */
export const followLink = (href: string) => { window.location.href = href; };
