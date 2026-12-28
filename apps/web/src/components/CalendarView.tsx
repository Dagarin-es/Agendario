import { isLite } from "../lib/platform";
import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CalendarViewCalendar, CalendarViewEvent, CalendarViewEvents, CalendarViewPref } from "@agendario/shared";
import { api } from "../lib/api";
import { Modal } from "./Dialogs";
import { Emo, Icon } from "./Icon";
import { isCancelledTitle } from "./Cancelled";

/**
 * Vista de calendario (3.1): los eventos de todos los calendarios conectados, con sus colores, junto a las citas de Agendario.
 * Se leen en el momento desde el servidor (no se guardan) y son de solo lectura.
 */

interface CalendarsReply { calendars: CalendarViewCalendar[]; errors: { accountName: string; message: string }[] }

export const useViewCalendars = () =>
  useQuery({ queryKey: ["calview-cals"], queryFn: () => api.get<CalendarsReply>("/calendar-view/calendars"), staleTime: 5 * 60_000, retry: 0, enabled: !isLite });

/** Eventos entre dos fechas. Mientras llegan los de otro rango se siguen enseñando los anteriores. */
export function useViewEvents(from: Date | null, to: Date | null) {
  const f = from?.toISOString() ?? "";
  const t = to?.toISOString() ?? "";
  return useQuery({
    queryKey: ["calview-events", f, t],
    queryFn: () => api.get<CalendarViewEvents>(`/calendar-view/events?from=${encodeURIComponent(f)}&to=${encodeURIComponent(t)}`),
    enabled: !isLite && !!from && !!to,
    staleTime: 60_000,
    retry: 0,
    placeholderData: keepPreviousData,
  });
}

/** Varios tramos seguidos (la vista Agenda): el servidor admite como mucho dos meses por petición. */
export function useViewEventChunks(ranges: [Date, Date][]) {
  const results = useQueries({
    queries: ranges.map(([from, to]) => {
      const f = from.toISOString();
      const t = to.toISOString();
      return { queryKey: ["calview-events", f, t], queryFn: () => api.get<CalendarViewEvents>(`/calendar-view/events?from=${encodeURIComponent(f)}&to=${encodeURIComponent(t)}`), staleTime: 60_000, retry: 0, enabled: !isLite };
    }),
  });
  // Un evento que cruza dos tramos llega dos veces
  const events = new Map<string, CalendarViewEvent>();
  const errors = new Map<string, CalendarViewEvents["errors"][number]>();
  for (const r of results) {
    for (const e of r.data?.events ?? []) events.set(`${e.calendarKey}|${e.id}|${e.startsAt}`, e);
    for (const e of r.data?.errors ?? []) errors.set(e.calendarKey, e);
  }
  return { events: [...events.values()], errors: [...errors.values()], loading: results.some((r) => r.isFetching) };
}

export function useViewPrefs() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Record<string, CalendarViewPref | null>) => api.put<CalendarsReply>("/calendar-view/prefs", patch),
    onSuccess: (data) => {
      qc.setQueryData(["calview-cals"], data);
      qc.invalidateQueries({ queryKey: ["calview-events"] });
    },
  });
}

// ---------- Días ----------

const pad = (n: number) => String(n).padStart(2, "0");
const keyLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const keyUtc = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const fmtTime = (d: Date) => d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

/** Eventos agrupados por día (los de varios días aparecen en cada uno). Los de todo el día usan fechas UTC; los demás, la hora local. */
export function extByDay(events: CalendarViewEvent[]): Map<string, CalendarViewEvent[]> {
  const m = new Map<string, CalendarViewEvent[]>();
  const add = (k: string, e: CalendarViewEvent) => { const l = m.get(k); if (l) l.push(e); else m.set(k, [e]); };
  for (const e of events) {
    const s = new Date(e.startsAt);
    const en = new Date(e.endsAt);
    if (e.allDay) {
      for (let i = 0, d = new Date(s); i < 62 && (d.getTime() < en.getTime() || i === 0); i++, d = new Date(d.getTime() + 86_400_000)) add(keyUtc(d), e);
    } else {
      const last = en.getTime() > s.getTime() ? new Date(en.getTime() - 1) : s;
      for (let i = 0, d = new Date(s.getFullYear(), s.getMonth(), s.getDate()); i < 62 && keyLocal(d) <= keyLocal(last); i++, d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) add(keyLocal(d), e);
    }
  }
  return m;
}

// ---------- Piezas ----------

/** Un evento de otro calendario en la agenda del día: hora a la izquierda, barra del color del calendario, título y calendario. */
export function ExtRow({ e, cal }: { e: CalendarViewEvent; cal?: CalendarViewCalendar }) {
  const s = new Date(e.startsAt);
  const en = new Date(e.endsAt);
  return (
    <li className="ag-row flex gap-3 py-2.5">
      <div className="w-14 shrink-0 tabular-nums">
        {e.allDay ? <span className="block text-sm font-bold leading-tight text-slate-800">Todo el día</span> : (
          <>
            <span className="block text-xl font-extrabold leading-tight text-slate-900">{fmtTime(s)}</span>
            <span className="block text-sm text-slate-500">{fmtTime(en)}</span>
          </>
        )}
      </div>
      <span className="w-1 shrink-0 self-stretch rounded-full" style={{ background: cal?.color ?? "#94a3b8" }} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <span className={`block text-[16px] font-semibold leading-snug ${e.free ? "opacity-60" : ""}`}>{isCancelledTitle(e.title) && <Icon name="ban" size={15} label="Cancelada" className="mr-1 text-red-700" />}{e.title || "(Sin título)"}{e.free && <span className="ml-1.5 text-xs font-normal text-slate-500">(disponible)</span>}</span>
        {e.location && <span className="mt-0.5 block text-sm text-slate-600"><Emo e="📍" /> {e.location}</span>}
        {cal && (
          <span className="mt-1 inline-flex max-w-full items-center gap-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: cal.color }} aria-hidden="true" />
            <span className="truncate">{cal.name}</span>
          </span>
        )}
      </div>
    </li>
  );
}

/** Calendarios conectados con su color: tocar uno lo muestra o lo oculta; el engranaje abre los ajustes. */
export function CalendarLegend({ calendars, only, setOnly, onSettings }: { calendars: CalendarViewCalendar[]; only: string | null; setOnly: (k: string | null) => void; onSettings: () => void }) {
  if (!calendars.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Calendarios">
      {calendars.filter((c) => c.show).map((c) => {
        const mine = only === c.key;
        return (
          <button key={c.key} type="button" aria-pressed={mine} onClick={() => setOnly(mine ? null : c.key)}
            title={mine ? `Quitar el filtro de «${c.name}»` : `Ver solo «${c.name}»`}
            className={`inline-flex max-w-[12rem] items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${mine ? "border-indigo-500 bg-indigo-50" : only ? "border-slate-300 bg-white opacity-50" : "border-slate-300 bg-white"}`}>
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.color }} aria-hidden="true" />
            <span className="truncate">{c.name}</span>
            {mine && <Icon name="funnel" size={13} />}
          </button>
        );
      })}
      <button type="button" className="glass glass-btn !h-8 !w-8 !min-w-0 !rounded-full !p-0" onClick={onSettings} aria-label="Ajustes de los calendarios" title="Colores y ajustes de los calendarios"><Icon name="settings" size={16} /></button>
    </div>
  );
}

/** Color, visibilidad y «solo ocupado» de cada calendario. */
export function CalendarsDialog({ onClose }: { onClose: () => void }) {
  const { data, isLoading } = useViewCalendars();
  const prefs = useViewPrefs();
  const calendars = data?.calendars ?? [];
  const groups = [...new Set(calendars.map((c) => c.accountName))];
  return (
    <Modal title="Calendarios" size="md" high onClose={onClose}>
      <div className="space-y-4 p-4">
        <p className="text-sm text-slate-600">Elige qué calendarios se ven junto a tus citas, con qué nombre y de qué color (el nombre solo cambia en Agendario). Los de empresa pueden verse solo como «Ocupado», sin título ni lugar. Los eventos de otros calendarios solo se leen: no se guardan en Agendario.</p>
        {isLoading && <p className="text-sm text-slate-400">Cargando calendarios…</p>}
        {!isLoading && !calendars.length && <p className="text-sm text-slate-500">Todavía no hay calendarios conectados. Añádelos en Ajustes › Contactos › Calendarios.</p>}
        {data?.errors.map((x) => <p key={x.accountName} className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">No se han podido leer los calendarios de «{x.accountName}»: {x.message}</p>)}
        {groups.map((g) => (
          <section key={g}>
            <h3 className="mb-1 text-xs font-semibold uppercase text-slate-400">{g}</h3>
            <ul className="divide-y divide-slate-100">
              {calendars.filter((c) => c.accountName === g).map((c) => (
                <li key={c.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                  <input type="color" aria-label={`Color de ${c.name}`} className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-transparent p-0.5" value={c.color}
                    onBlur={(ev) => { if (ev.target.value.toLowerCase() !== c.color.toLowerCase()) prefs.mutate({ [c.key]: { color: ev.target.value } }); }} onChange={() => undefined} />
                  <input className="input !h-9 min-w-0 flex-1 basis-40 font-semibold" aria-label={`Nombre de ${c.serverName}`} title={`En el calendario se llama «${c.serverName}»`} defaultValue={c.name} key={c.name} maxLength={100}
                    onKeyDown={(ev) => { if (ev.key === "Enter") ev.currentTarget.blur(); }}
                    onBlur={(ev) => { const v = ev.target.value.trim(); if (v !== c.name) prefs.mutate({ [c.key]: { name: v === c.serverName ? "" : v } }); if (!v) ev.target.value = c.serverName; }} />
                  {c.serverColor && c.color.toLowerCase() !== c.serverColor.toLowerCase() && (
                    <button type="button" className="text-xs text-indigo-700 underline" onClick={() => prefs.mutate({ [c.key]: { color: c.serverColor! } })}>Color del calendario</button>
                  )}
                  <label className="flex min-h-9 cursor-pointer items-center gap-1.5 text-sm"><input type="checkbox" className="h-4 w-4" checked={c.show} onChange={(ev) => prefs.mutate({ [c.key]: { show: ev.target.checked } })} /> Ver</label>
                  <label className="flex min-h-9 cursor-pointer items-center gap-1.5 text-sm"><input type="checkbox" className="h-4 w-4" checked={c.busyOnly} onChange={(ev) => prefs.mutate({ [c.key]: { busyOnly: ev.target.checked } })} /> Solo «Ocupado»</label>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <div className="flex justify-end"><button type="button" className="glass glass-btn gb gb-primary" onClick={onClose}>Listo</button></div>
      </div>
    </Modal>
  );
}
