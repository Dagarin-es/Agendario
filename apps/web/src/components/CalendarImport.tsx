import { iosSwitch } from "../lib/platform";
import { ErrorText } from "./ErrorText";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { CalendarAccount, CalendarInfo, ImportPreview } from "@agendario/shared";
import { api } from "../lib/api";
import { Modal, useAlert } from "./Dialogs";
import { Emo } from "./Icon";
import { Select } from "./Select";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const when = (s: string, allDay: boolean) =>
  new Date(s).toLocaleString("es-ES", allDay ? { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" } : { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/**
 * Traer eventos de un calendario a Agendario: elegir calendario y fechas, marcar cuáles y confirmar los contactos.
 * Además, marcar un calendario para que se traigan solos los eventos nuevos (de hoy a seis meses).
 */
export function CalendarImportDialog({ account, onClose }: { account: CalendarAccount; onClose: () => void }) {
  const qc = useQueryClient();
  const showAlert = useAlert();
  const cals = useQuery({ queryKey: ["calendar-accounts", account.id, "calendars"], queryFn: () => api.get<CalendarInfo[]>(`/calendar-accounts/${account.id}/calendars`) });
  const [calendar, setCalendar] = useState("");
  const today = new Date();
  const [from, setFrom] = useState(iso(today));
  const [to, setTo] = useState(iso(new Date(today.getFullYear(), today.getMonth() + 3, today.getDate())));
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [sugg, setSugg] = useState<Record<string, string[]>>({});
  const list = cals.data ?? [];
  const cal = calendar || list[0]?.url || "";
  const calName = list.find((x) => x.url === cal)?.name ?? "";

  const search = useMutation({
    mutationFn: () => api.get<ImportPreview>(`/calendar-accounts/${account.id}/import/preview?calendar=${encodeURIComponent(cal)}&from=${from}&to=${to}`),
    onSuccess: (p) => { setPreview(p); setChecked(Object.fromEntries(p.candidates.map((x) => [x.href, true]))); setSugg({}); },
    onError: (e) => showAlert("No se han podido leer los eventos", (e as Error).message),
  });
  const run = useMutation({
    mutationFn: () => api.post<{ added: number }>(`/calendar-accounts/${account.id}/import`, {
      calendar: cal, calendarName: calName, from, to,
      items: (preview?.candidates ?? []).filter((x) => checked[x.href]).map((x) => ({ href: x.href, contactIds: sugg[x.href] ?? [] })),
    }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["appointments"] });
      qc.invalidateQueries({ queryKey: ["contact"] });
      setPreview(null);
      showAlert("Hecho", r.added === 1 ? "Se ha traído 1 cita." : `Se han traído ${r.added} citas.`);
    },
    onError: (e) => showAlert("No se han podido traer", (e as Error).message),
  });
  const auto = useMutation({
    mutationFn: (urls: string[]) => api.put<CalendarAccount>(`/calendar-accounts/${account.id}/import-auto`, { urls }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["calendar-accounts"] }),
    onError: (e) => showAlert("No se ha podido guardar", (e as Error).message),
  });
  const autoUrls = account.importUrls ?? [];
  const n = (preview?.candidates ?? []).filter((x) => checked[x.href]).length;

  return (
    <Modal title={<span><Emo e="📥" /> Traer eventos de «{account.name}»</span>} onClose={onClose} size="lg">
      <div className="space-y-4 p-4">
        {cals.isLoading && <p className="text-slate-500">Leyendo los calendarios…</p>}
        {cals.error && <ErrorText className="text-red-700">{(cals.error as Error).message}</ErrorText>}
        {list.length > 0 && (
          <>
            <div className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-900">
              Los eventos que traigas pasan a ser citas de Agendario y siguen enlazados con el calendario: lo que cambies en un sitio se cambia en el otro. Las personas, el proyecto, el resultado y los adjuntos solo viven en Agendario. Los eventos que se repiten no se traen.
            </div>
            <div>
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Traer solos los eventos nuevos de…</span>
              <ul className="space-y-1">
                {list.map((x) => (
                  <li key={x.url}>
                    <label className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50">
                      <input {...iosSwitch} type="checkbox" className="h-4 w-4" checked={autoUrls.includes(x.url)} disabled={auto.isPending}
                        onChange={(e) => auto.mutate(e.target.checked ? [...autoUrls, x.url] : autoUrls.filter((u) => u !== x.url))} />
                      <span>{x.name}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-xs text-slate-500">Se revisan cada pocos minutos, de hoy a seis meses. Los invitados se reconocen por su correo.</p>
            </div>
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <span className="block text-sm font-medium text-slate-700">Traer ahora, eligiendo</span>
              <div className="flex flex-wrap items-end gap-2">
                <label className="min-w-40 flex-1"><span className="label">Calendario</span>
                  <Select className="input" value={cal} onChange={(e) => { setCalendar(e.target.value); setPreview(null); }}>
                    {list.map((x) => <option key={x.url} value={x.url}>{x.name}</option>)}
                  </Select>
                </label>
                <label><span className="label">Desde</span><input type="date" className="input" value={from} onChange={(e) => { setFrom(e.target.value); setPreview(null); }} /></label>
                <label><span className="label">Hasta</span><input type="date" className="input" value={to} onChange={(e) => { setTo(e.target.value); setPreview(null); }} /></label>
                <button type="button" className="glass glass-btn gb gb-primary" disabled={!cal || !from || !to || search.isPending} onClick={() => search.mutate()}>{search.isPending ? "Buscando…" : "Buscar eventos"}</button>
              </div>
            </div>
          </>
        )}
        {preview && (
          <div className="space-y-2">
            <p className="text-sm text-slate-600">
              {preview.candidates.length === 0 ? "No hay eventos nuevos en esas fechas." : `${preview.candidates.length} ${preview.candidates.length === 1 ? "evento nuevo" : "eventos nuevos"}.`}
              {preview.alreadyHere > 0 && ` ${preview.alreadyHere} ya estaban en Agendario.`}
              {preview.skippedRecurring > 0 && ` ${preview.skippedRecurring} se repiten y no se traen.`}
            </p>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {preview.candidates.map((x) => (
                <li key={x.href} className="p-2.5">
                  <label className="flex items-start gap-2.5">
                    <input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={!!checked[x.href]} onChange={(e) => setChecked({ ...checked, [x.href]: e.target.checked })} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{x.title}</span>
                      <span className="block text-xs text-slate-500">{when(x.startsAt, x.allDay)}{x.allDay ? " · todo el día" : ""}{x.location ? ` · ${x.location}` : ""}</span>
                    </span>
                  </label>
                  {(x.matched.length > 0 || x.suggested.length > 0 || x.unknownGuests.length > 0) && (
                    <div className="ml-6.5 mt-1.5 flex flex-wrap items-center gap-1.5 pl-6 text-xs">
                      {x.matched.map((p) => <span key={p.id} className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-900">👤 {p.displayName}</span>)}
                      {x.suggested.map((p) => {
                        const on = (sugg[x.href] ?? []).includes(p.id);
                        return (
                          <button key={p.id} type="button" aria-pressed={on} title="Parece que se refiere a este contacto: confirma si quieres añadirlo"
                            className={`rounded-full border px-2 py-0.5 ${on ? "border-indigo-700 bg-indigo-700 text-white" : "border-dashed border-slate-400 text-slate-700 hover:bg-slate-50"}`}
                            onClick={() => setSugg({ ...sugg, [x.href]: on ? (sugg[x.href] ?? []).filter((i) => i !== p.id) : [...(sugg[x.href] ?? []), p.id] })}>
                            {on ? "✓ " : "¿"}{p.displayName}{on ? "" : "?"}
                          </button>
                        );
                      })}
                      {x.unknownGuests.length > 0 && <span className="text-slate-500">Invitados sin contacto: {x.unknownGuests.slice(0, 4).join(", ")}{x.unknownGuests.length > 4 ? "…" : ""}</span>}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={onClose}>Cerrar</button>
              <button type="button" className="btn-primary" disabled={n === 0 || run.isPending} onClick={() => run.mutate()}>{run.isPending ? "Trayendo…" : `Traer ${n} ${n === 1 ? "cita" : "citas"}`}</button>
            </div>
          </div>
        )}
        {!preview && <div className="flex justify-end"><button type="button" className="btn-ghost" onClick={onClose}>Cerrar</button></div>}
      </div>
    </Modal>
  );
}
