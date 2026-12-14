import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useMemo, useState } from "react";
import type { ContactSummary } from "@agendario/shared";
import { api } from "../lib/api";
import { Avatar } from "./Avatar";
import { Modal } from "./Dialogs";
import { TagChip, useTags } from "./Tags";

/** Lo mínimo de una persona destacada (de ella solo se usa eso al elegirla). */
type Pickable = Pick<ContactSummary, "id" | "displayName" | "hasPhoto" | "updatedAt"> & Partial<ContactSummary>;

/**
 * 2.7.0 · Selector de contactos con selección múltiple.
 * Se busca, se filtra por etiqueta y se va señalando: cada contacto señalado sube a «Elegidos»
 * (donde se puede quitar uno por error) y la ventana sigue abierta para buscar otro.
 * Al pie, «Añadir» confirma todos de golpe y «Cancelar» cierra sin cambiar nada.
 */
export function ContactMultiPicker({
  title, confirmText = "Añadir seleccionados", already = [], first = [], firstTitle = "Participantes del proyecto", onConfirm, onClose,
}: {
  title: string;
  confirmText?: string;
  /** Ya añadidos antes: salen marcados y no se pueden volver a elegir. */
  already?: string[];
  /** Destacados que salen delante cuando no se busca ni se filtra (p. ej. participantes del proyecto). */
  first?: Pickable[];
  firstTitle?: string;
  onConfirm: (chosen: ContactSummary[]) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [tagId, setTagId] = useState<string | null>(null);
  const [chosen, setChosen] = useState<ContactSummary[]>([]);
  const deferred = useDeferredValue(q);
  const { data: tags = [] } = useTags();
  const { data, isLoading } = useQuery({
    queryKey: ["contacts", deferred, tagId ?? ""],
    queryFn: () => {
      const p = new URLSearchParams();
      if (deferred) p.set("q", deferred);
      if (tagId) p.set("tag", tagId);
      const s = p.toString();
      return api.get<ContactSummary[]>(`/contacts${s ? `?${s}` : ""}`);
    },
    placeholderData: (prev) => prev,
  });
  const filtering = !!q.trim() || !!tagId;
  const top = filtering ? [] : first.filter((f) => !already.includes(f.id));
  const results: Pickable[] = useMemo(
    () => (data ?? []).filter((c) => !top.some((t) => t.id === c.id)).slice(0, 200),
    [data, top],
  );
  const isChosen = (id: string) => chosen.some((c) => c.id === id);
  const toggle = (c: Pickable) => {
    if (already.includes(c.id)) return;
    setChosen((cur) => (cur.some((x) => x.id === c.id) ? cur.filter((x) => x.id !== c.id) : [...cur, c as ContactSummary]));
  };
  // «Marcar los que se ven»: todo lo que ahora mismo sale en la lista y aún no está elegido
  const visible = [...top, ...results].filter((c) => !already.includes(c.id));
  const missing = visible.filter((c) => !isChosen(c.id));
  const markVisible = () => setChosen((cur) => [...cur, ...missing.filter((c) => !cur.some((x) => x.id === c.id)).map((c) => c as ContactSummary)]);

  const header = (t: string) => <li className="bg-slate-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">{t}</li>;
  const row = (c: Pickable) => {
    const was = already.includes(c.id);
    const on = isChosen(c.id);
    return (
      <li key={c.id}>
        <button type="button" disabled={was} aria-pressed={on} className={`flex w-full items-center gap-3 px-3 py-2 text-left ${was ? "opacity-50" : on ? "bg-indigo-50" : "hover:bg-indigo-50"}`} onClick={() => toggle(c)}>
          <span aria-hidden="true" className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs font-bold ${on || was ? "border-indigo-700 bg-indigo-700 text-white" : "border-slate-300 bg-white"}`}>{on || was ? "✓" : ""}</span>
          <Avatar id={c.id} name={c.displayName} hasPhoto={c.hasPhoto} size={32} version={c.updatedAt} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{c.displayName}</span>
            {(c.organization || was) && <span className="block truncate text-xs text-slate-500">{was ? "Ya está en la cita" : c.organization}</span>}
          </span>
        </button>
      </li>
    );
  };

  return (
    <Modal title={title} onClose={onClose} size="md">
      <div className="space-y-3 p-4">
        {/* Elegidos: suben aquí según se señalan */}
        <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-2">
          <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-indigo-800">Elegidos ({chosen.length})</p>
          {chosen.length === 0 ? (
            <p className="text-xs text-slate-500">Señala a quien quieras añadir: irá apareciendo aquí.</p>
          ) : (
            <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
              {chosen.map((c) => (
                <span key={c.id} className="inline-flex items-center gap-1.5 rounded-full bg-white py-0.5 pl-0.5 pr-1 text-sm ring-1 ring-indigo-200">
                  <Avatar id={c.id} name={c.displayName} hasPhoto={c.hasPhoto} size={22} version={c.updatedAt} />
                  {c.displayName}
                  <button type="button" className="flex h-6 w-6 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200" onClick={() => setChosen(chosen.filter((x) => x.id !== c.id))} aria-label={`Quitar a ${c.displayName}`}>✕</button>
                </span>
              ))}
            </div>
          )}
        </div>

        <input className="input" autoFocus={!first.length} placeholder="Buscar por nombre, empresa, email, teléfono…" value={q} onChange={(e) => setQ(e.target.value)} type="search" aria-label="Buscar contactos" />

        {tags.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Filtrar por etiqueta">
            {tags.map((t) => <TagChip key={t.id} tag={t} active={tagId === t.id} onClick={() => setTagId(tagId === t.id ? null : t.id)} />)}
          </div>
        )}

        {filtering && missing.length > 0 && (
          <button type="button" className="text-sm font-medium text-indigo-700 underline" onClick={markVisible}>Marcar los {missing.length} que se ven</button>
        )}

        {isLoading && <p className="text-sm text-slate-500">Buscando…</p>}
        {!isLoading && results.length === 0 && top.length === 0 && <p className="text-sm text-slate-500">Sin resultados.</p>}
        <ul className="max-h-[40vh] divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
          {top.length > 0 && <>{header(firstTitle)}{top.map(row)}{results.length > 0 && header("Resto de contactos")}</>}
          {results.map(row)}
        </ul>

        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="glass glass-btn gb" onClick={onClose}>Cancelar</button>
          <button type="button" className="glass glass-btn gb gb-primary" disabled={chosen.length === 0} onClick={() => onConfirm(chosen)}>
            {confirmText}{chosen.length > 0 ? ` (${chosen.length})` : ""}
          </button>
        </div>
      </div>
    </Modal>
  );
}
