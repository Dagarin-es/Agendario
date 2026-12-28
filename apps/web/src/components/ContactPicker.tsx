import { rankByName } from "../lib/contactRank";
import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";
import type { ContactSummary } from "@agendario/shared";
import { api } from "../lib/api";
import { Avatar } from "./Avatar";
import { Modal } from "./Dialogs";

/** Lo mínimo de una persona destacada (de ella solo se usa eso al elegirla). */
type Pickable = Pick<ContactSummary, "id" | "displayName" | "hasPhoto" | "updatedAt"> & Partial<ContactSummary>;

/** Buscador de contactos en una ventana (p. ej. para enlazar la empresa). */
export function ContactPicker({
  title, initial = "", excludeId, first = [], firstTitle = "Participantes del proyecto", onPick, onClose,
}: { title: string; initial?: string; excludeId?: string; first?: Pickable[]; firstTitle?: string; onPick: (c: ContactSummary) => void; onClose: () => void }) {
  const [q, setQ] = useState(initial);
  const deferred = useDeferredValue(q);
  const { data, isLoading } = useQuery({
    queryKey: ["contacts", deferred, ""],
    queryFn: () => api.get<ContactSummary[]>(`/contacts${deferred ? `?q=${encodeURIComponent(deferred)}` : ""}`),
    placeholderData: (prev) => prev,
  });
  // Sin buscar nada, delante los destacados (p. ej. los participantes del proyecto); al buscar, todos por igual
  const top = q.trim() ? [] : first;
  // 2.7.1 · Si lo escrito es el nombre de un contacto (p. ej. una empresa), va antes que quienes solo la tienen como empresa
  const results: Pickable[] = rankByName((data ?? []).filter((c) => c.id !== excludeId && !top.some((t) => t.id === c.id)), deferred).slice(0, 50);
  const header = (t: string) => <li className="bg-slate-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">{t}</li>;
  const row = (c: Pickable) => (
    <li key={c.id}>
      <button type="button" className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-indigo-50" onClick={() => onPick(c as ContactSummary)}>
        <Avatar id={c.id} name={c.displayName} hasPhoto={c.hasPhoto} size={32} version={c.updatedAt} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{c.displayName}</span>
          {c.organization && <span className="block truncate text-xs text-slate-500">{c.organization}</span>}
        </span>
      </button>
    </li>
  );

  return (
    <Modal title={title} onClose={onClose} size="md">
      <div className="space-y-3 p-4">
        <input className="input" autoFocus={!first.length} placeholder="Buscar por nombre, empresa, email, teléfono…" value={q} onChange={(e) => setQ(e.target.value)} type="search" />
        {isLoading && <p className="text-sm text-slate-500">Buscando…</p>}
        {!isLoading && results.length === 0 && top.length === 0 && <p className="text-sm text-slate-500">Sin resultados.</p>}
        <ul className="max-h-[50vh] divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
          {top.length > 0 && <>{header(firstTitle)}{top.map(row)}{results.length > 0 && header("Resto de contactos")}</>}
          {results.map(row)}
        </ul>
      </div>
    </Modal>
  );
}
