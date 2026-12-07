import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { TagLite } from "@agendario/shared";
import { api } from "../lib/api";
import { TagChip, useTags, useTagPath } from "./Tags";
import { Emo } from "./Icon";

/**
 * Etiqueta de un dato concreto (teléfono, email o dirección).
 * Muestra la etiqueta si la tiene y un botón para cambiarla. Primero se ofrecen las etiquetas del
 * contacto; si eliges otra, se añade también al contacto.
 */
export function ItemTag({ contactId, itemId, current, contactTags }: { contactId: string; itemId?: string; current?: TagLite; contactTags: TagLite[] }) {
  const withPath = useTagPath();
  const qc = useQueryClient();
  const { data: all } = useTags();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number; maxH: number } | null>(null);
  // El panel sale en <body> (position: fixed) para que la tarjeta de la ficha no lo recorte,
  // con altura máxima y desplazamiento propio; deja libre la barra inferior (≈96 px).
  useEffect(() => {
    if (!open || !btn.current) { setPos(null); return; }
    const place = () => {
      const r = btn.current!.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      const left = Math.max(8, Math.min(r.left, vw - 248));
      const below = window.innerHeight - r.bottom - 96, above = r.top - 12;
      if (below >= 200 || below >= above) setPos({ left, top: r.bottom + 4, maxH: Math.max(120, below) });
      else setPos({ left, bottom: window.innerHeight - r.top + 4, maxH: Math.max(120, above) });
    };
    place();
    const onScroll = (e: Event) => { if (!panel.current?.contains(e.target as Node)) place(); };
    window.addEventListener("resize", place);
    window.addEventListener("scroll", onScroll, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", onScroll, true); };
  }, [open]);
  const save = useMutation({
    mutationFn: (tagId: string | null) => api.put(`/contacts/${contactId}/items/${itemId}/tag`, { tagId }),
    onSuccess: () => {
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["contact", contactId] });
      qc.invalidateQueries({ queryKey: ["contacts"] });
      qc.invalidateQueries({ queryKey: ["tags"] });
    },
  });
  if (!itemId) return null;
  const inContact = new Set(contactTags.map((t) => t.id));
  const others = (all ?? []).filter((t) => !inContact.has(t.id));

  return (
    <span className="relative inline-flex items-center gap-1 align-middle">
      {current && <TagChip tag={withPath(current)} small />}
      <button
        ref={btn}
        type="button"
        className="inline-flex h-6 items-center gap-0.5 rounded-md px-1 text-sm leading-none text-slate-400 hover:bg-slate-100 hover:text-indigo-700"
        onClick={() => setOpen(!open)}
        title={current ? "Cambiar la etiqueta de este dato" : "Asociar este dato a una etiqueta"}
        aria-label="Etiqueta de este dato"
      >
        <span className="text-[15px] leading-none"><Emo e="🏷️" /></span>
        {!current && <span className="text-base font-medium leading-none">+</span>}
      </button>
      {open && pos && createPortal(
        <>
        <span className="fixed inset-0 z-[79]" onClick={() => setOpen(false)} />
        <span
          ref={panel}
          className="fixed z-[80] block w-60 overflow-y-auto overscroll-contain rounded-xl menu-glass p-2 text-left"
          style={{ left: pos.left, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxH, WebkitOverflowScrolling: "touch" }}
        >
          <span className="mb-1 block text-[11px] text-slate-500">Asociar a la etiqueta:</span>
          <span className="flex flex-wrap gap-1">
            {contactTags.map((t) => (
              <TagChip key={t.id} tag={withPath(t)} active={current?.id === t.id} onClick={() => save.mutate(t.id)} />
            ))}
            {!contactTags.length && <span className="text-xs text-slate-400">El contacto no tiene etiquetas.</span>}
          </span>
          {others.length > 0 && (
            <>
              <span className="mb-1 mt-2 block text-[11px] text-slate-500">Otras (se añadirán también al contacto):</span>
              <span className="-m-0.5 flex flex-wrap gap-1 p-0.5">
                {others.map((t) => <TagChip key={t.id} tag={withPath(t)} onClick={() => save.mutate(t.id)} />)}
              </span>
            </>
          )}
          {current && (
            <button type="button" className="mt-2 block w-full rounded-lg px-2 py-1.5 text-left text-xs text-slate-600 hover:bg-slate-50" onClick={() => save.mutate(null)}>
              Quitar etiqueta (dato general)
            </button>
          )}
        </span>
        </>,
        document.body,
      )}
    </span>
  );
}
