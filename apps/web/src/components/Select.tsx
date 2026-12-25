import { Children, Fragment, isValidElement, useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { openMenu, type MenuBlock } from "../lib/nativeDialogs";
import { Chevron } from "./Chevron";

/**
 * Desplegable de toda la aplicación (2.6.1), con el mismo aspecto que el de «Proyecto».
 * Se usa como un <select>: dentro van <option> y <optgroup>, y onChange recibe `e.target.value`.
 * La lista se pinta en <body> para que ninguna ventana ni recuadro la recorte, y se abre hacia
 * arriba si abajo no cabe.
 */

type Item = { value: string; label: ReactNode; text: string; group?: string; disabled?: boolean };
type OptionProps = { value?: string | number; label?: string; children?: ReactNode; disabled?: boolean };

const textOf = (n: ReactNode): string =>
  typeof n === "string" || typeof n === "number" ? String(n) : Array.isArray(n) ? n.map(textOf).join("") : "";

function itemsOf(children: ReactNode, group?: string): Item[] {
  const out: Item[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement<OptionProps>(child)) return;
    if (child.type === Fragment) out.push(...itemsOf(child.props.children, group));
    else if (child.type === "optgroup") out.push(...itemsOf(child.props.children, child.props.label));
    else if (child.type === "option") {
      const text = textOf(child.props.children);
      out.push({ value: String(child.props.value ?? text), label: child.props.children, text, group, disabled: child.props.disabled });
    }
  });
  return out;
}

type Place = { left: number; width: number; maxHeight: number; top?: number; bottom?: number };

function placeFor(btn: HTMLElement, rows: number): Place {
  const r = btn.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  const vh = window.visualViewport?.height ?? window.innerHeight;
  // En la app, la barra inferior tapa la parte baja salvo dentro de una ventana
  const dock = document.documentElement.classList.contains("app") && !btn.closest('[role="dialog"]') ? 88 : 8;
  const below = vh - r.bottom - dock;
  const above = r.top - 8;
  const wanted = Math.min(rows * 42 + 10, 320);
  const up = below < wanted && above > below;
  const width = Math.min(Math.max(r.width, 190), vw - 16);
  return {
    left: Math.max(8, Math.min(r.left, vw - width - 8)),
    width,
    maxHeight: Math.max(132, Math.min(320, (up ? above : below) - 4)),
    ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }),
  };
}

export function Select({ value, onChange, children, className = "input", disabled, id, title, "aria-label": ariaLabel }: {
  value: string | number;
  onChange: (e: { target: { value: string } }) => void;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  id?: string;
  title?: string;
  "aria-label"?: string;
}) {
  const items = itemsOf(children);
  const current = items.find((o) => o.value === String(value)) ?? items[0];
  const [place, setPlace] = useState<Place | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const open = !!place;

  const close = useCallback((focus: boolean) => {
    setPlace(null);
    if (focus) btn.current?.focus();
  }, []);
  const showList = () => btn.current && setPlace(placeFor(btn.current, items.length));
  const show = () => {
    // Un texto con dibujos dentro no cabe en el menú de Apple: entonces, la lista propia
    if (!btn.current || items.some((o) => !o.text)) return void showList();
    const blocks: MenuBlock[] = [];
    let last: string | undefined;
    for (const o of items) {
      if (!blocks.length || o.group !== last) blocks.push({ ...(o.group ? { title: o.group } : {}), items: [] });
      last = o.group;
      blocks[blocks.length - 1]!.items.push({ title: o.text, checked: o.value === String(value), disabled: !!o.disabled, onSelect: () => { if (o.value !== String(value)) onChange({ target: { value: o.value } }); } });
    }
    openMenu(btn.current, blocks, () => void showList());
  };
  const choose = (o: Item) => {
    close(true);
    if (o.value !== String(value)) onChange({ target: { value: o.value } });
  };

  const buttons = () => [...(list.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];

  // Al abrir: la opción elegida a la vista y con el foco
  useLayoutEffect(() => {
    if (!open || !list.current) return;
    const sel = list.current.querySelector<HTMLButtonElement>('[aria-selected="true"] button') ?? buttons()[0];
    if (!sel) return;
    list.current.scrollTop = sel.offsetTop - list.current.clientHeight / 2 + sel.offsetHeight / 2;
    sel.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const inside = (t: EventTarget | null) => t instanceof Node && (!!list.current?.contains(t) || !!btn.current?.contains(t));
    const outside = (e: PointerEvent) => { if (!inside(e.target)) close(false); };
    // Escape cierra solo la lista, no la ventana que haya debajo
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close(true);
    };
    const move = (e: Event) => { if (!inside(e.target) && btn.current) setPlace(placeFor(btn.current, items.length)); };
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", esc, true);
    window.addEventListener("scroll", move, true);
    window.addEventListener("resize", move);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", esc, true);
      window.removeEventListener("scroll", move, true);
      window.removeEventListener("resize", move);
    };
  }, [open, close, items.length]);

  const onKey = (e: ReactKeyboardEvent) => {
    const all = buttons();
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    let next: HTMLButtonElement | undefined;
    if (e.key === "ArrowDown") next = all[Math.min(i + 1, all.length - 1)];
    else if (e.key === "ArrowUp") next = all[Math.max(i - 1, 0)];
    else if (e.key === "Home") next = all[0];
    else if (e.key === "End") next = all[all.length - 1];
    else if (e.key === "Tab") return close(false);
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && e.key !== " ") {
      // Escribir las primeras letras salta a esa opción
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : "") + e.key.toLowerCase(), at: now };
      next = all.find((b) => b.dataset.text?.startsWith(typed.current.text));
    } else return;
    e.preventDefault();
    next?.focus();
  };

  const rows: ReactNode[] = [];
  let group: string | undefined;
  items.forEach((o, i) => {
    if (o.group !== group) {
      group = o.group;
      if (group) rows.push(<li key={`g${i}`} role="presentation" className="px-3 pb-0.5 pt-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">{group}</li>);
    }
    const on = o.value === String(value);
    rows.push(
      <li key={`${o.value}-${i}`} role="option" aria-selected={on}>
        <button
          type="button"
          disabled={o.disabled}
          data-text={o.text.toLowerCase().replace(/^[^\p{L}\p{N}]+/u, "")}
          className={`flex min-h-[40px] w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-slate-800 outline-none hover:bg-indigo-50 focus-visible:bg-indigo-50 disabled:opacity-50 ${on ? "bg-indigo-50 font-semibold" : ""}`}
          onClick={() => choose(o)}
        >
          <span className="min-w-0 flex-1 break-words">{o.label}</span>
          {on && <span className="shrink-0 font-bold text-indigo-700" aria-hidden="true">✓</span>}
        </button>
      </li>,
    );
  });

  return (
    <>
      <button
        ref={btn}
        type="button"
        id={id}
        title={title}
        disabled={disabled}
        className={`sel ${className}`}
        data-value={String(value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel ? `${ariaLabel}: ${current?.text ?? ""}` : undefined}
        onClick={() => (open ? close(true) : show())}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); show(); }
        }}
      >
        <span className="min-w-0 flex-1 truncate">{current?.label}</span>
        <span className="shrink-0 text-slate-500"><Chevron open={open} className="h-4 w-4" /></span>
      </button>
      {place && createPortal(
        <ul
          ref={list}
          role="listbox"
          aria-label={ariaLabel}
          className="menu-glass fixed z-[90] overflow-y-auto overscroll-contain rounded-xl py-1"
          style={place}
          onKeyDown={onKey}
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          {rows}
        </ul>,
        document.body,
      )}
    </>
  );
}
