import { useEffect, useRef, useState, type ReactNode } from "react";
import { openMenu, plainText } from "../lib/nativeDialogs";
import { Chevron } from "./Chevron";

export interface DropdownOption<T extends string> {
  value: T;
  label: ReactNode;
  sub?: ReactNode;
  icon?: ReactNode;
}

/**
 * Desplegable propio (no el selector de Android): se abre y se cierra al pulsarlo o al pulsar fuera.
 * La lista se abre en el propio hueco, así no se corta dentro de una ventana.
 */
export function Dropdown<T extends string>({ label, options, value, onChange }: { label: string; options: DropdownOption<T>[]; value: T; onChange: (v: T) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value) ?? options[0];
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [open]);
  const toggle = (e: React.MouseEvent) => {
    const texts = options.map((o) => ({ o, title: plainText(o.label), subtitle: plainText(o.sub) }));
    if (open || texts.some((t) => !t.title)) return setOpen(!open);
    openMenu(e.currentTarget, [{ items: texts.map(({ o, title, subtitle }) => ({ title: title!, ...(subtitle ? { subtitle } : {}), checked: o.value === value, onSelect: () => onChange(o.value) })) }], () => setOpen(true));
  };
  const row = (o: DropdownOption<T>) => (
    <>
      {o.icon && <span className="shrink-0 text-indigo-700">{o.icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium tabular-nums">{o.label}</span>
        {o.sub && <span className="block truncate text-xs text-slate-500">{o.sub}</span>}
      </span>
    </>
  );
  return (
    <div ref={ref}>
      <span className="label">{label}</span>
      <button type="button" className={`sel-box flex min-h-[52px] w-full items-center gap-3 rounded-2xl border bg-white px-3.5 py-2 text-left text-[15px] ${open ? "border-indigo-600 ring-1 ring-indigo-600" : "border-slate-300"}`} aria-haspopup="listbox" aria-expanded={open} onClick={toggle}>
        {current && row(current)}
        <span className="shrink-0 text-slate-500"><Chevron open={open} className="h-5 w-5" /></span>
      </button>
      {open && (
        <ul role="listbox" aria-label={label} className="mt-1 max-h-64 overflow-y-auto rounded-2xl menu-glass py-1" ref={(el) => el?.scrollIntoView({ block: "nearest" })}>
          {options.map((o) => (
            <li key={o.value} role="option" aria-selected={o.value === value}>
              <button type="button" className={`flex min-h-[48px] w-full items-center gap-3 px-3.5 py-2 text-left text-[15px] hover:bg-indigo-50 ${o.value === value ? "bg-indigo-50" : ""}`} onClick={() => { onChange(o.value); setOpen(false); }}>
                {row(o)}
                {o.value === value && <span className="shrink-0 font-bold text-indigo-700" aria-hidden="true">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
