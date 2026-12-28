import { isLite } from "../lib/platform";
import { createPortal } from "react-dom";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { PrivacyChoice, PrivacyMark, PrivacySelect, markPrivate } from "./Vault";
import { useVaultLevel } from "../lib/vault";
import { CalendarImportDialog } from "./CalendarImport";
import { OrigenTag } from "./OrigenTag";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  appointmentReminderLabel,
  calendarProviderLabels,
  oneLineAddress,
  type Address,
  type Appointment,
  type AppointmentInput,
  type CalendarAccount,
  type CalendarInfo,
  type CalendarProvider,
  type ContactDetail,
} from "@agendario/shared";
import { api } from "../lib/api";
import { syncNativeReminders } from "../lib/native";
import { AlarmNotice } from "./AlarmNotice";
import { ProjectChip, ProjectSelect, useAskJoinProject, useProjects } from "./ProjectLinks";
import { tagColorClasses } from "./Tags";
import { ReminderField } from "./ReminderField";
import { AddressDialog, blankAddress } from "./AddressSearch";
import { Avatar } from "./Avatar";
import { ContactPicker } from "./ContactPicker";
import { ContactMultiPicker } from "./ContactMultiPicker";
import { CitaTextoBox, type CamposEntendidos, type CitaEntendida } from "./CitaTexto";
import { AttachButton, AttachmentList, PendingFiles, uploadAttachments } from "./Attachments";
import { Modal, useAlert, useConfirm } from "./Dialogs";
import { Icon, Emo } from "./Icon";
import { isApp } from "../lib/platform";
import { MapLinks } from "./MapLinks";
import { appointmentSlot, Timeline, TimelineAppointment, useTimelineScroll, type TimelineItem } from "./Timeline";
import { Select } from "./Select";
import { showToast } from "../lib/toast";
import { CalendarLegend, CalendarsDialog, ExtRow, extByDay, useViewCalendars, useViewEvents, useViewEventChunks } from "./CalendarView";
import { CancelBadge, isCancelledTitle } from "./Cancelled";
import type { CalendarViewCalendar, CalendarViewEvent } from "@agendario/shared";

// ---------- Datos ----------

type Scope = "upcoming" | "past";
export const useAppointments = (scope: Scope = "upcoming", contactId?: string) =>
  useQuery({
    queryKey: ["appointments", scope, contactId ?? null],
    queryFn: () => api.get<Appointment[]>(`/appointments?scope=${scope}${contactId ? `&contactId=${contactId}` : ""}`),
  });

export const useCalendarAccounts = () => useQuery({ queryKey: ["calendar-accounts"], queryFn: () => api.get<CalendarAccount[]>("/calendar-accounts") });

/** Calendarios de cada cuenta activa (para elegir dónde se guarda la cita). */
function useCalendars(accounts: CalendarAccount[]) {
  const active = accounts.filter((a) => a.enabled);
  const results = useQueries({
    queries: active.map((a) => ({ queryKey: ["calendars", a.id], queryFn: () => api.get<CalendarInfo[]>(`/calendar-accounts/${a.id}/calendars`), staleTime: 5 * 60_000, retry: 0 })),
  });
  return active.map((account, i) => ({ account, calendars: results[i]?.data ?? [], loading: !!results[i]?.isLoading, error: results[i]?.error ? (results[i]!.error as Error).message : "" }));
}

// ---------- Fechas ----------

const pad = (n: number) => String(n).padStart(2, "0");
const localDT = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const utcDay = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const dayToIso = (day: string, plus = 0) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + plus)).toISOString();
};
const fmtDay = (d: Date, utc: boolean) => d.toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short", ...(utc ? { timeZone: "UTC" } : {}) });
const fmtTime = (d: Date) => d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

/** «sáb, 12 dic · 17:00–18:00», «sáb, 12 dic · todo el día», «12 dic → 14 dic». */
export function whenText(x: Pick<Appointment, "startsAt" | "endsAt" | "allDay">): string {
  const s = new Date(x.startsAt);
  const e = new Date(x.endsAt);
  if (x.allDay) {
    const last = new Date(e.getTime() - 86_400_000);
    return last.getTime() > s.getTime() ? `${fmtDay(s, true)} → ${fmtDay(last, true)}` : `${fmtDay(s, true)} · todo el día`;
  }
  const sameDay = s.toDateString() === e.toDateString();
  return sameDay ? `${fmtDay(s, false)} · ${fmtTime(s)}–${fmtTime(e)}` : `${fmtDay(s, false)} ${fmtTime(s)} → ${fmtDay(e, false)} ${fmtTime(e)}`;
}

const placeAddress = (x: Pick<Appointment, "locationText" | "locationLat" | "locationLon">): Address => ({
  ...blankAddress(""), country: "", street: x.locationText, lat: x.locationLat ?? undefined, lon: x.locationLon ?? undefined,
});

// ---------- Formulario ----------

type Person = { id: string; displayName: string; hasPhoto: boolean; updatedAt: string };
const LAST_CAL = "agendario-calendario-citas";
const readLast = () => { try { return localStorage.getItem(LAST_CAL) ?? ""; } catch { return ""; } };

export function AppointmentDialog({ initial, contact, projectId: preset, when, onClose }: { initial?: Appointment; contact?: Person; projectId?: string; when?: { start: Date; end: Date }; onClose: () => void }) {
  const qc = useQueryClient();
  const showAlert = useAlert();
  const confirm = useConfirm();
  const vaultLevel = useVaultLevel();
  const { data: accounts = [] } = useCalendarAccounts();
  const cals = useCalendars(accounts);

  const now = new Date();
  const soon = new Date(now); soon.setMinutes(0, 0, 0); soon.setHours(soon.getHours() + 1);
  const s0 = initial ? new Date(initial.startsAt) : when?.start ?? soon;
  const e0 = initial ? new Date(initial.endsAt) : when?.end ?? new Date(soon.getTime() + 3600_000);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [allDay, setAllDay] = useState(initial?.allDay ?? false);
  const [start, setStart] = useState(localDT(s0));
  const [end, setEnd] = useState(localDT(e0));
  const [startDay, setStartDay] = useState(initial?.allDay ? utcDay(s0) : localDT(s0).slice(0, 10));
  const [endDay, setEndDay] = useState(initial?.allDay ? utcDay(new Date(e0.getTime() - 86_400_000)) : localDT(e0).slice(0, 10));
  const [people, setPeople] = useState<Person[]>(initial?.contacts ?? (contact ? [contact] : []));
  const touched = useRef(new Set<string>());
  const [place, setPlaceRaw] = useState({ text: initial?.locationText ?? "", lat: initial?.locationLat ?? null, lon: initial?.locationLon ?? null });
  // Lo que se cambia a mano deja de seguir al texto de «Escribe la cita»
  const setPlace = (v: { text: string; lat: number | null; lon: number | null }) => { touched.current.add("place"); setPlaceRaw(v); };
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [result, setResult] = useState(initial?.result ?? "");
  const [cancelled, setCancelled] = useState(initial?.cancelled ?? false);
  const [cancelReason, setCancelReason] = useState(initial?.cancelReason ?? "");
  // Archivos: en una cita ya guardada se suben al momento; en una nueva, al guardarla
  const [atts, setAtts] = useState(initial?.attachments ?? []);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [projectId, setProjectId] = useState<string | null>(initial ? initial.projectId : preset ?? null);
  // Con proyecto elegido, al añadir personas salen primero sus participantes
  const { data: projects = [] } = useProjects();
  const participants = projects.find((x) => x.id === projectId)?.participants ?? [];
  const askJoin = useAskJoinProject();
  const [reminder, setReminder] = useState<number | null>(initial ? initial.reminderMin : 30);
  const [cal, setCal] = useState<string>(initial ? (initial.calendar ? `${initial.calendar.accountId}|${initial.calendar.url}` : "") : readLast());
  const [picking, setPicking] = useState(false);
  const [searching, setSearching] = useState(false);
  // 2.7.0 · El lugar puede ser un contacto (un restaurante, un local…): se elige y se coge su dirección
  const [placeContact, setPlaceContact] = useState(false);
  const [placeChoice, setPlaceChoice] = useState<{ who: Person; addresses: Address[] } | null>(null);

  // Direcciones de las personas de la cita: todas, para elegir una
  const details = useQueries({ queries: people.map((p) => ({ queryKey: ["contact", p.id], queryFn: () => api.get<ContactDetail>(`/contacts/${p.id}`), staleTime: 60_000 })) });
  const known = useMemo(
    () => details.flatMap((d, i) => (d.data?.addresses ?? []).map((a) => ({ who: people[i]!.displayName, address: a }))).filter((x) => oneLineAddress(x.address)),
    [details, people],
  );

  // Si la opción elegida ya no existe (cuenta quitada), se vuelve a «solo Agendario»
  const options = cals.flatMap((g) => g.calendars.map((c) => ({ value: `${g.account.id}|${c.url}`, accountId: g.account.id, url: c.url, name: c.name, group: g.account.name })));
  const calChoice = options.find((o) => o.value === cal) ?? (initial?.calendar && cal === `${initial.calendar.accountId}|${initial.calendar.url}` ? { value: cal, accountId: initial.calendar.accountId, url: initial.calendar.url, name: initial.calendar.name, group: initial.calendar.accountName } : null);

  const changeStart = (v: string) => {
    const diff = new Date(end).getTime() - new Date(start).getTime();
    setStart(v);
    if (v && Number.isFinite(diff)) setEnd(localDT(new Date(new Date(v).getTime() + Math.max(diff, 0))));
  };
  const toggleAllDay = (on: boolean) => {
    if (on) { setStartDay(start.slice(0, 10)); setEndDay(end.slice(0, 10) < start.slice(0, 10) ? start.slice(0, 10) : end.slice(0, 10)); }
    else { setStart(`${startDay}T09:00`); setEnd(`${endDay}T10:00`); }
    setAllDay(on);
  };

  /**
   * 2.7.1 · Lo que se va entendiendo del texto libre pasa al formulario **en vivo**, sin pisar lo que se haya tocado a mano:
   * un campo tocado («touched») ya no sigue al texto. Las personas que añade el texto se pueden quitar (y entonces no vuelven).
   */
  const touch = (campo: string) => { touched.current.add(campo); };
  const livePeople = useRef(new Set<string>());
  const dismissedPeople = useRef(new Set<string>());
  const peopleRef = useRef(people);
  peopleRef.current = people;
  const [live, setLive] = useState<CamposEntendidos | null>(null);
  const [priv, setPriv] = useState<0 | 1 | 2>(((contact as { privateLevel?: number } | undefined)?.privateLevel ?? 0) as 0 | 1 | 2);
  const applyLive = (c: CitaEntendida) => {
    setLive(c.campos);
    if (c.title && !touched.current.has("title")) setTitle(c.title);
    if (c.start && c.end && !touched.current.has("when")) {
      if (c.allDay) {
        const day = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        setAllDay(true);
        setStartDay(day(c.start));
        setEndDay(day(new Date(c.end.getTime() - 86_400_000)));
      } else {
        setAllDay(false);
        setStart(localDT(c.start));
        setEnd(localDT(c.end));
      }
    }
    const cur = peopleRef.current;
    const want = c.people.filter((w) => !dismissedPeople.current.has(w.id));
    const drop = cur.filter((p) => livePeople.current.has(p.id) && !want.some((w) => w.id === p.id)).map((p) => p.id);
    const add = want.filter((w) => !cur.some((p) => p.id === w.id));
    drop.forEach((id) => livePeople.current.delete(id));
    add.forEach((w) => livePeople.current.add(w.id));
    if (add.length || drop.length) setPeople((l) => [...l.filter((p) => !drop.includes(p.id)), ...add.filter((a) => !l.some((p) => p.id === a.id))]);
    if (c.projectId && !touched.current.has("project")) setProjectId(c.projectId);
    if (c.place && !touched.current.has("place")) setPlaceRaw(c.place);
    if (c.calendar && !touched.current.has("calendar")) setCal(c.calendar);
  };

  /** ✓ junto a un campo que se ha rellenado con lo escrito en «Escribe la cita» (y que no se ha tocado a mano después) */
  const tick = (ok: boolean | undefined, texto?: string) => (ok ? <span className="ml-1.5 font-semibold text-emerald-600" title="Entendido de lo que has escrito">✓{texto ? ` ${texto}` : ""}</span> : null);
  const deTexto = (campo: string) => !!live && !touched.current.has(campo);

  const body = (): AppointmentInput => ({
    title: title.trim(),
    startsAt: allDay ? dayToIso(startDay) : new Date(start).toISOString(),
    endsAt: allDay ? dayToIso(endDay, 1) : new Date(end).toISOString(),
    allDay,
    locationText: place.text.trim(),
    locationLat: place.text.trim() ? place.lat : null,
    locationLon: place.text.trim() ? place.lon : null,
    notes: notes.trim(),
    result: result.trim(),
    projectId,
    reminderMin: reminder,
    contactIds: people.map((p) => p.id),
    calendar: calChoice ? { accountId: calChoice.accountId, url: calChoice.url, name: calChoice.name } : null,
  });
  const valid = !!title.trim() && (allDay ? !!startDay && !!endDay && endDay >= startDay : !!start && !!end && new Date(end) >= new Date(start));

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["appointments"] });
    qc.invalidateQueries({ queryKey: ["projects"] });
    qc.invalidateQueries({ queryKey: ["project"] });
    for (const p of people) qc.invalidateQueries({ queryKey: ["contact", p.id] });
    void syncNativeReminders();
  };
  const save = useMutation({
    mutationFn: async () => {
      // Una cita privada nunca va a un calendario de fuera
      const input = !initial && priv > 0 ? { ...body(), calendar: null } : body();
      const saved = await (initial ? api.patch<Appointment>(`/appointments/${initial.id}`, body()) : api.post<Appointment>("/appointments", input));
      if (!initial && priv > 0 && saved) await markPrivate("appointment", saved.id, priv);
      if (initial && (cancelled !== initial.cancelled || (cancelled && cancelReason.trim() !== initial.cancelReason))) {
        await api.put(`/appointments/${initial.id}/cancel`, { cancelled, reason: cancelReason.trim() });
      }
      if (saved && pendingFiles.length) {
        try { await uploadAttachments(`/appointments/${saved.id}/attachments`, pendingFiles); }
        catch (e) { showAlert("La cita se ha guardado, pero no los archivos", (e as Error).message); }
      }
      return saved;
    },
    onSuccess: () => {
      try { localStorage.setItem(LAST_CAL, calChoice?.value ?? ""); } catch { /* sin almacenamiento */ }
      refresh();
      onClose();
    },
    onError: (e) => showAlert("No se ha podido guardar", (e as Error).message),
  });
  const del = useMutation({
    mutationFn: () => api.del(`/appointments/${initial!.id}`),
    onSuccess: () => { refresh(); onClose(); },
    onError: (e) => showAlert("No se ha podido borrar", (e as Error).message),
  });

  const reloadAtts = async () => {
    if (!initial) return;
    try { setAtts((await api.get<Appointment>(`/appointments/${initial.id}`)).attachments); } catch { /* se queda como estaba */ }
    qc.invalidateQueries({ queryKey: ["appointments"] });
  };
  const addFiles = async (files: File[]) => {
    if (!initial) { setPendingFiles((x) => [...x, ...files]); return; }
    setUploading(true);
    try { await uploadAttachments(`/appointments/${initial.id}/attachments`, files); await reloadAtts(); }
    catch (e) { showAlert("No se ha podido adjuntar", (e as Error).message); }
    finally { setUploading(false); }
  };

  const pickPlace = (a: Address) => setPlace({ text: oneLineAddress({ ...a, label: "" }), lat: typeof a.lat === "number" ? a.lat : null, lon: typeof a.lon === "number" ? a.lon : null });

  /** El lugar es un contacto: «Nombre, dirección». Si no está en la cita, se propone añadirlo como participante. */
  const usePlaceOf = async (who: Person, a: Address | null) => {
    const line = a ? oneLineAddress({ ...a, label: "" }) : "";
    setPlace({ text: line ? `${who.displayName}, ${line}` : who.displayName, lat: a && typeof a.lat === "number" ? a.lat : null, lon: a && typeof a.lon === "number" ? a.lon : null });
    if (!people.some((p) => p.id === who.id)) {
      const yes = await confirm({ title: "¿Añadirlo también a la cita?", message: `${who.displayName} es el lugar de la cita. ¿Quieres añadirlo además como participante?`, confirmText: "Añadir", cancelText: "No" });
      if (yes) setPeople((l) => (l.some((p) => p.id === who.id) ? l : [...l, who]));
    }
  };
  const choosePlaceContact = async (c: Person) => {
    setPlaceContact(false);
    let addresses: Address[] = [];
    try { addresses = (await api.get<ContactDetail>(`/contacts/${c.id}`)).addresses.filter((a) => oneLineAddress({ ...a, label: "" })); }
    catch (e) { await showAlert("No se ha podido leer el contacto", (e as Error).message); return; }
    const who: Person = { id: c.id, displayName: c.displayName, hasPhoto: c.hasPhoto, updatedAt: c.updatedAt };
    if (addresses.length === 0) { await showAlert("Este contacto no tiene dirección", `Se pone solo el nombre de «${c.displayName}» como lugar. Puedes añadirle una dirección en su ficha.`); await usePlaceOf(who, null); }
    else if (addresses.length === 1) await usePlaceOf(who, addresses[0]!);
    else setPlaceChoice({ who, addresses });
  };

  return (
    <Modal title={initial ? "Editar cita" : "📅 Nueva cita"} onClose={onClose} size="lg" full>
      <form className="space-y-4 p-4" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); if (valid) save.mutate(); }}>
        {!initial && <PrivacyChoice value={priv} onChange={setPriv} autoFocus note="No se enseña con el espacio cerrado ni va a ningún calendario de fuera." />}
        {initial && <PrivacySelect kind="appointment" id={initial.id} current={initial.privateLevel} onChanged={onClose} />}
        {initial && (cancelled ? (
          <div className="space-y-2 rounded-xl border-2 border-red-300 bg-red-50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-bold text-red-800"><Icon name="ban" /> Cita cancelada</span>
              <button type="button" className="glass glass-btn gb" onClick={() => setCancelled(false)}><Icon name="restore" size={16} /> Reactivar</button>
            </div>
            <label className="block"><span className="label">Motivo</span><textarea className="input min-h-16" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} maxLength={500} placeholder="Por qué se ha cancelado (opcional)" /></label>
            <button type="submit" className="glass glass-btn gb gb-primary w-full justify-center">Guardar</button>
            <p className="text-xs text-slate-600">No avisa.{initial.calendar || cal ? " En el calendario queda como «" + (title.trim() || "cita") + " - CANCELADA»." : ""} Se aplica al pulsar «Guardar».</p>
          </div>
        ) : (
          <div><button type="button" className="glass glass-btn gb" onClick={() => setCancelled(true)}><Icon name="ban" size={16} /> Marcar como cancelada</button></div>
        ))}
        {!initial && <CitaTextoBox people={people} onLive={applyLive} autoFocus={!vaultLevel} calendars={options} onGuardar={() => { if (valid && !save.isPending && !uploading) save.mutate(); }} />}
        <div className="relative">
          <input className="input pr-9 text-base font-medium" value={title} onChange={(e) => { touch("title"); setTitle(e.target.value); }} maxLength={200} placeholder="¿Qué cita es? (p. ej. «Comida con Ana»)" aria-label="Título" />
          {deTexto("title") && live?.title && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-semibold text-emerald-600" title="Entendido de lo que has escrito" aria-hidden="true">✓</span>}
        </div>

        {/* Cuándo */}
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={allDay} onChange={(e) => { touch("when"); toggleAllDay(e.target.checked); }} /> Todo el día</label>
          {allDay ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="block"><span className="label">Desde{tick(deTexto("when") && live?.dia)}</span><input type="date" className="input" value={startDay} onChange={(e) => { touch("when"); setStartDay(e.target.value); if (endDay < e.target.value) setEndDay(e.target.value); }} /></label>
              <label className="block"><span className="label">Hasta{tick(deTexto("when") && live?.dia)}</span><input type="date" className="input" value={endDay} min={startDay} onChange={(e) => { touch("when"); setEndDay(e.target.value); }} /></label>
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="block"><span className="label">Empieza{tick(deTexto("when") && live?.dia && live?.hora)}</span><input type="datetime-local" className="input" value={start} onChange={(e) => { touch("when"); changeStart(e.target.value); }} /></label>
              <label className="block"><span className="label">Acaba{tick(deTexto("when") && live?.dia && live?.duracion)}</span><input type="datetime-local" className="input" value={end} min={start} onChange={(e) => { touch("when"); setEnd(e.target.value); }} /></label>
            </div>
          )}
        </div>

        {/* Aviso y calendario */}
        <div className="grid gap-3 sm:grid-cols-2">
          <ReminderField value={reminder} onChange={setReminder} />
          {!isLite && <label className="block">
            <span className="label">¿En qué calendario se guarda?{tick(deTexto("calendar") && live?.calendar)}</span>
            <Select className="input" value={calChoice?.value ?? ""} onChange={(e) => { touch("calendar"); setCal(e.target.value); }}>
              <option value="">Solo en Agendario</option>
              {calChoice && !options.some((o) => o.value === calChoice.value) && <option value={calChoice.value}>{calChoice.group} · {calChoice.name || "Calendario"}</option>}
              {cals.map((g) => g.calendars.length > 0 && (
                <optgroup key={g.account.id} label={g.account.name}>
                  {g.calendars.map((c) => <option key={c.url} value={`${g.account.id}|${c.url}`}>{c.name}</option>)}
                </optgroup>
              ))}
            </Select>
            {calChoice
              ? <span className="mt-1.5 flex items-center gap-2 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-sm font-medium text-indigo-900 ring-1 ring-indigo-300"><Emo e="📆" /><span className="min-w-0 truncate">{calChoice.group ? `${calChoice.group} · ` : ""}{calChoice.name || "Calendario"}</span></span>
              : <span className="mt-1.5 block rounded-lg px-2.5 py-1.5 text-xs text-slate-500 ring-1 ring-slate-200">No se envía a ningún calendario: se queda solo en Agendario.</span>}
          </label>}
        </div>
        {cals.some((g) => g.error) && <p className="text-xs text-amber-700"><Emo e="⚠️" /> No se ha podido leer algún calendario: {cals.find((g) => g.error)?.error}</p>}
        {!isLite && accounts.length === 0 && <p className="text-xs text-slate-500">Para guardar las citas en tu calendario, añade una cuenta en Ajustes › Sincronización › Calendarios.</p>}
        {initial?.calendar && calChoice?.value !== `${initial.calendar.accountId}|${initial.calendar.url}` && <p className="text-xs text-indigo-700">Al guardar, la cita se moverá de calendario.</p>}
        <p className="text-xs text-slate-500">
          📱 {reminder === null ? "Sin aviso." : `Te avisarán ${appointmentReminderLabel(reminder).toLowerCase()}: ${calChoice ? "en el calendario y, " : ""}${isLite ? "con una notificación en el móvil." : "en la app de Android, con una notificación (también en el coche)."}`}
          {!isLite && people.length > 0 && " Las personas van en la descripción del evento; no se envía ninguna invitación."}
        </p>

        {/* Proyecto: antes que las personas, para que al añadirlas salgan primero las de ese proyecto */}
        <ProjectSelect value={projectId} onChange={(v) => { touch("project"); setProjectId(v); }} contactIds={people.map((p) => p.id)} tick={tick(deTexto("project") && live?.project)} />

        {/* Con quién */}
        <div>
          <span className="label">Con quién{tick(!!live?.people && people.some((p) => livePeople.current.has(p.id)))}</span>
          <div className="flex flex-wrap items-center gap-2">
            {people.map((p) => (
              <span key={p.id} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 py-1 pl-1 pr-1.5 text-sm">
                <Avatar id={p.id} name={p.displayName} hasPhoto={p.hasPhoto} size={24} version={p.updatedAt} />
                {p.displayName}
                <button type="button" className="ml-0.5 flex h-6 w-6 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200" onClick={() => { if (livePeople.current.has(p.id)) { dismissedPeople.current.add(p.id); livePeople.current.delete(p.id); } setPeople(people.filter((x) => x.id !== p.id)); }} aria-label={`Quitar a ${p.displayName}`}>✕</button>
              </span>
            ))}
            <button type="button" className="rounded-full border border-dashed border-slate-300 px-3 py-1.5 text-sm text-indigo-700 hover:bg-indigo-50" onClick={() => setPicking(true)}>+ Añadir persona</button>
          </div>
          {picking && (
            <ContactMultiPicker title="¿Con quién?" already={people.map((p) => p.id)} confirmText="Añadir participantes seleccionados" first={participants.filter((x) => !people.some((p) => p.id === x.id))} onClose={() => setPicking(false)}
              onConfirm={(chosen) => { setPeople([...people, ...chosen.filter((x) => !people.some((p) => p.id === x.id)).map((x) => ({ id: x.id, displayName: x.displayName, hasPhoto: x.hasPhoto, updatedAt: x.updatedAt }))]); setPicking(false); }} />
          )}
        </div>

        {/* Dónde */}
        <div className="space-y-2">
          <span className="label">Dónde{tick(deTexto("place") && live?.place)}</span>
          <div className="flex gap-2">
            <input className="input" value={place.text} onChange={(e) => setPlace({ text: e.target.value, lat: null, lon: null })} maxLength={500} placeholder="Lugar o dirección" aria-label="Lugar" />
            <button type="button" className="btn shrink-0 rounded-lg border border-indigo-300 bg-white px-3 text-indigo-800 hover:bg-indigo-50" onClick={() => setPlaceContact(true)}><span aria-hidden="true">👤</span> <span className="hidden sm:inline">Un contacto</span><span className="sm:hidden">Contacto</span></button>
            <button type="button" className="btn shrink-0 rounded-lg border border-indigo-300 bg-white px-3 text-indigo-800 hover:bg-indigo-50" onClick={() => setSearching(true)}><Icon name="map" /> <span className="hidden sm:inline">Buscar en el mapa</span><span className="sm:hidden">Mapa</span></button>
          </div>
          {place.text.trim() && (
            <p className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              {place.lat !== null ? <span className="text-emerald-700"><Emo e="📍" /> Ubicado en el mapa</span> : <span>Sin ubicar en el mapa: el botón «Abrir en mapa» buscará el texto.</span>}
              <MapLinks address={placeAddress({ locationText: place.text, locationLat: place.lat, locationLon: place.lon })} />
            </p>
          )}
          {known.length > 0 && !place.text.trim() && (
            <div>
              <span className="mb-1 block text-xs text-slate-500">Direcciones de las personas de la cita (toca una para usarla):</span>
              <ul className="flex flex-col gap-1.5">
                {known.map((k, i) => {
                  const line = oneLineAddress({ ...k.address, label: "" });
                  const on = place.text === line;
                  return (
                    <li key={`${k.who}${i}`}>
                      <button type="button" aria-pressed={on} onClick={() => pickPlace(k.address)}
                        className={`w-full rounded-lg border px-3 py-1.5 text-left text-sm ${on ? "border-indigo-600 bg-indigo-50" : "border-slate-200 hover:bg-slate-50"}`}>
                        <OrigenTag origen="contacto" nombre={k.who} />{k.address.label && <span className="text-slate-500"> · {k.address.label}</span>}
                        <span className="block text-slate-600">{line}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        <label className="block">
          <span className="label">Notas</span>
          <textarea className="input min-h-20" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={10000} placeholder="Qué hay que llevar, de qué hablar…" />
        </label>

        <label className="block">
          <span className="label">Resultado de la cita</span>
          <textarea className="input min-h-20" value={result} onChange={(e) => setResult(e.target.value)} maxLength={10000} placeholder={isLite ? "Cómo fue, qué se acordó…" : "Cómo fue, qué se acordó… (se queda en Agendario; no va al calendario)"} />
        </label>

        {/* Archivos */}
        <div>
          <div className="flex items-center gap-2">
            <span className="label !mb-0">Archivos</span>
            <AttachButton onFiles={(f) => void addFiles(f)} small />
            {uploading && <span className="text-xs text-slate-500">Subiendo…</span>}
          </div>
          <AttachmentList items={atts} onChanged={() => void reloadAtts()} />
          {pendingFiles.length > 0 && <div className="mt-2"><PendingFiles files={pendingFiles} onRemove={(i) => setPendingFiles(pendingFiles.filter((_, k) => k !== i))} /><p className="mt-1 text-xs text-slate-500">Se subirán al guardar la cita.</p></div>}
        </div>


        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {initial && <button type="button" className="glass glass-btn gb gb-danger" onClick={async () => { if (await confirm({ title: "¿Borrar la cita?", message: initial.calendar ? "También se borrará del calendario." : undefined, confirmText: "Borrar", danger: true })) del.mutate(); }}>Borrar</button>}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="glass glass-btn gb" onClick={onClose}>{initial ? "Cerrar" : "Cancelar"}</button>
            <button className="glass glass-btn gb gb-primary" disabled={!valid || save.isPending || uploading}>{save.isPending ? "Guardando…" : "Guardar"}</button>
          </div>
        </div>
      </form>
      {placeContact && <ContactPicker title="¿Qué contacto es el lugar?" first={people} firstTitle="Participantes de la cita" onClose={() => setPlaceContact(false)} onPick={(c) => void choosePlaceContact(c)} />}
      {placeChoice && (
        <Modal title={`¿Qué dirección de ${placeChoice.who.displayName}?`} onClose={() => setPlaceChoice(null)} size="md">
          <ul className="space-y-1.5 p-4">
            {placeChoice.addresses.map((a, i) => (
              <li key={i}>
                <button type="button" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-left text-sm hover:bg-indigo-50" onClick={() => { const w = placeChoice.who; setPlaceChoice(null); void usePlaceOf(w, a); }}>
                  {a.label && <span className="font-medium">{a.label} · </span>}{oneLineAddress({ ...a, label: "" })}
                </button>
              </li>
            ))}
          </ul>
        </Modal>
      )}
      {searching && (
        <AddressDialog
          address={place.text ? { ...blankAddress(""), country: "", street: place.text, lat: place.lat ?? undefined, lon: place.lon ?? undefined } : blankAddress("")}
          onClose={() => setSearching(false)}
          onSave={(a) => { pickPlace(a); setSearching(false); }}
        />
      )}
    </Modal>
  );
}

// ---------- Lista ----------

function SyncBadge({ x }: { x: Appointment }) {
  const qc = useQueryClient();
  const retry = useMutation({
    mutationFn: () => api.post<Appointment>(`/appointments/${x.id}/sync`, {}),
    onSettled: () => qc.invalidateQueries({ queryKey: ["appointments"] }),
  });
  if (!x.calendar) return null;
  const err = x.sync === "error";
  return (
    <>
      <span title={err ? x.syncError : x.sync === "pending" ? "Por enviar al calendario" : "Sincronizada con el calendario"}
        className={`inline-flex max-w-full items-center gap-1 truncate rounded px-1.5 py-px text-xs ring-1 ${err ? "bg-red-50 text-red-700 ring-red-200" : x.sync === "pending" ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-slate-50 text-slate-600 ring-slate-200"}`}>
        <Emo e={err ? "⚠️" : x.sync === "pending" ? "⏳" : "📆"} /> {x.calendar.accountName ? `${x.calendar.accountName} · ` : ""}{x.calendar.name || "Calendario"}
      </span>
      {err && (
        <span className="flex w-full flex-wrap items-center gap-2 text-xs text-red-700">
          <span className="min-w-0 flex-1">{x.syncError || "No se ha podido enviar al calendario."}</span>
          <button type="button" className="glass glass-btn gb shrink-0 px-2 py-0.5 text-xs" disabled={retry.isPending} onClick={(e) => { e.stopPropagation(); retry.mutate(); }}>{retry.isPending ? "Enviando…" : "Reintentar"}</button>
        </span>
      )}
    </>
  );
}

// ---------- «Ver más»: Lista, Semana y Mes (3.0.0-beta.15) ----------

const dayKey = (x: Appointment) => { const d = new Date(x.startsAt); return x.allDay ? utcDay(d) : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayKey = () => keyOf(new Date());
const parseKey = (k: string) => { const [y, m, d] = k.split("-").map(Number); return new Date(y!, m! - 1, d!); };
const addDays = (k: string, n: number) => { const d = parseKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const mondayKey = (k: string) => addDays(k, -((parseKey(k).getDay() + 6) % 7));
const nCitas = (n: number) => `${n} cita${n === 1 ? "" : "s"}`;
const sortByStart = (l: Appointment[]) => [...l].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
const groupByDay = (list: Appointment[]) => { const m = new Map<string, Appointment[]>(); for (const x of list) m.set(dayKey(x), [...(m.get(dayKey(x)) ?? []), x]); return [...m.entries()]; };

/** Color de la barra de una cita: el de su proyecto (índigo si no tiene). */
function useBarColor(projectId: string | null | undefined) {
  const { data = [] } = useProjects();
  const p = projectId ? data.find((x) => x.id === projectId) : undefined;
  return p?.color ? tagColorClasses[p.color].dot : "bg-indigo-400";
}

/** Franja de día: «Martes 22 diciembre · 2 citas». */
function DayBand({ k, n, label }: { k: string; n: number; label?: string }) {
  const d = parseKey(k);
  return (
    <div className="ag-band">
      <span className="text-lg font-extrabold capitalize">
        {d.toLocaleDateString("es-ES", { weekday: "long" })} {d.getDate()} <span className="text-sm font-medium opacity-80">{d.toLocaleDateString("es-ES", { month: "long" })}{k === todayKey() ? " · hoy" : ""}</span>
      </span>
      <span className="shrink-0 text-xs font-semibold opacity-80">{label ?? nCitas(n)}</span>
    </div>
  );
}

/** Una cita en la agenda: hora a la izquierda, barra de color, título y datos. */
function AgendaRow({ x, showPeople, onOpen }: { x: Appointment; showPeople: boolean; onOpen: () => void }) {
  const bar = useBarColor(x.projectId);
  const s = new Date(x.startsAt);
  const e = new Date(x.endsAt);
  const multi = x.allDay ? new Date(e.getTime() - 86_400_000).getTime() > s.getTime() : s.toDateString() !== e.toDateString();
  return (
    <li className="ag-row flex gap-3 py-3">
      <div className="w-14 shrink-0 tabular-nums">
        {x.allDay ? <span className="block text-sm font-bold leading-tight text-slate-800">Todo el día</span> : (
          <>
            <span className="block text-xl font-extrabold leading-tight text-slate-900">{fmtTime(s)}</span>
            <span className="block text-sm text-slate-500">{fmtTime(e)}</span>
          </>
        )}
      </div>
      <span className={`w-1 shrink-0 self-stretch rounded-full ${bar}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <button type="button" onClick={onOpen} className="block w-full text-left">
          <span className={`block text-[17px] font-bold leading-snug ${x.cancelled ? "text-slate-500 line-through" : ""}`}>{x.title} <PrivacyMark level={x.privateLevel} /></span>
          {x.cancelled && <CancelBadge reason={x.cancelReason} className="mt-0.5" />}
          {multi && <span className="block text-sm text-slate-500"><Emo e="📅" /> {whenText(x)}</span>}
          {x.locationText && <span className="mt-0.5 block text-sm text-slate-600"><Emo e="📍" /> {x.locationText}</span>}
          {x.reminderMin !== null && !x.cancelled && <span className="block text-xs text-slate-500">⏰ {appointmentReminderLabel(x.reminderMin).toLowerCase()}</span>}
          {x.notes && <span className="line-clamp-2 whitespace-pre-line text-sm text-slate-500">{x.notes}</span>}
          {x.result && <span className="line-clamp-2 whitespace-pre-line text-sm text-slate-700"><span className="font-medium">Resultado:</span> {x.result}</span>}
        </button>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {showPeople && x.contacts.map((c) => (
            <Link key={c.id} to={`/contacts/${c.id}`} className="inline-flex items-center gap-1 rounded-full bg-slate-100 py-0.5 pl-0.5 pr-2 text-xs hover:bg-indigo-50">
              <Avatar id={c.id} name={c.displayName} hasPhoto={c.hasPhoto} size={20} version={c.updatedAt} />{c.displayName}
            </Link>
          ))}
          {x.locationText && <MapLinks address={placeAddress(x)} />}
          {x.attachments.length > 0 && <span className="inline-flex items-center gap-1 rounded px-1.5 py-px text-xs text-slate-600 ring-1 ring-slate-200"><Emo e="📎" /> {x.attachments.length}</span>}
          <ProjectChip id={x.projectId} />
          <SyncBadge x={x} />
        </div>
      </div>
      <button type="button" className="btn-ghost h-10 self-start px-2" onClick={onOpen} aria-label="Editar" title="Editar"><Icon name="edit" /></button>
    </li>
  );
}

/** Día elegido: franja con la fecha y sus citas como agenda. */
function DayAgenda({ k, items, showPeople, onOpen }: { k: string; items: Appointment[]; showPeople: boolean; onOpen: (x: Appointment) => void }) {
  return (
    <section>
      <DayBand k={k} n={items.length} />
      {items.length === 0 ? <p className="px-1 py-3 text-sm text-slate-500">No hay citas este día.</p> : (
        <ul className="divide-y divide-slate-100">{items.map((x) => <AgendaRow key={x.id} x={x} showPeople={showPeople} onOpen={() => onOpen(x)} />)}</ul>
      )}
    </section>
  );
}

// ----- Semana: tira de 7 días y el día elegido por horas -----

const HOUR_PX = 64;

function TimelineBlock({ x, top, height, lane, lanes, onOpen }: { x: Appointment; top: number; height: number; lane: number; lanes: number; onOpen: () => void }) {
  const bar = useBarColor(x.projectId);
  const place = x.locationText.split(",")[0] ?? "";
  return (
    <button type="button" onClick={(ev) => { ev.stopPropagation(); onOpen(); }} title={x.title}
      className="ag-block absolute overflow-hidden rounded-xl bg-white px-2.5 py-1.5 text-left shadow-sm ring-1 ring-slate-200"
      style={{ top, height, left: `calc(48px + (100% - 48px) * ${lane} / ${lanes})`, width: `calc((100% - 48px) / ${lanes} - 4px)` }}>
      <span className={`absolute inset-y-0 left-0 w-1 ${bar}`} aria-hidden="true" />
      <span className="block truncate pl-1 text-xs font-bold text-indigo-800 tabular-nums">{fmtTime(new Date(x.startsAt))} – {fmtTime(new Date(x.endsAt))}</span>
      <span className={`block truncate pl-1 text-sm font-semibold leading-tight ${x.cancelled ? "text-slate-500 line-through" : ""}`}>{x.cancelled && <Icon name="ban" size={13} label="Cancelada" className="mr-1 text-red-700" />}{x.title}</span>
      {place && height >= 62 && <span className="block truncate pl-1 text-xs text-slate-500">{place}</span>}
    </button>
  );
}

/** Evento de otro calendario en las horas del día: tinte y barra del color del calendario (solo lectura). */
function ExtBlock({ e, cal, top, height, lane, lanes }: { e: CalendarViewEvent; cal?: CalendarViewCalendar; top: number; height: number; lane: number; lanes: number }) {
  const color = cal?.color ?? "#94a3b8";
  return (
    <div title={`${e.title}${cal ? ` · ${cal.name}` : ""}`} onClick={(ev) => ev.stopPropagation()}
      className={`absolute overflow-hidden rounded-xl px-2.5 py-1.5 text-left ${e.free ? "opacity-60" : ""}`}
      style={{ top, height, left: `calc(48px + (100% - 48px) * ${lane} / ${lanes})`, width: `calc((100% - 48px) / ${lanes} - 4px)`, background: `${color}2e`, boxShadow: `inset 3px 0 0 ${color}` }}>
      <span className="block truncate pl-1 text-xs font-bold tabular-nums text-slate-600">{fmtTime(new Date(e.startsAt))} – {fmtTime(new Date(e.endsAt))}</span>
      <span className="block truncate pl-1 text-sm font-semibold leading-tight">{isCancelledTitle(e.title) && <Icon name="ban" size={13} label="Cancelada" className="mr-1 text-red-700" />}{e.title || "(Sin título)"}</span>
    </div>
  );
}

/** Las horas del día con las citas y los eventos de los demás calendarios. Tocar un hueco libre crea una cita a esa hora. */
function DayTimeline({ day, cits, ext, calMap, onOpen, onSlot }: { day: string; cits: Appointment[]; ext: CalendarViewEvent[]; calMap: Map<string, CalendarViewCalendar>; onOpen: (x: Appointment) => void; onSlot: (start: Date) => void }) {
  const day0 = parseKey(day).getTime();
  const span = (startIso: string, endIso: string) => {
    const sm = Math.max(0, (new Date(startIso).getTime() - day0) / 60000);
    const em = Math.min(24 * 60, Math.max(sm + 30, (new Date(endIso).getTime() - day0) / 60000));
    return { sm, em };
  };
  type T = { id: string; sm: number; em: number; cita?: Appointment; ext?: CalendarViewEvent };
  const timed: T[] = [
    ...cits.filter((x) => !x.allDay).map((x) => ({ id: x.id, ...span(x.startsAt, x.endsAt), cita: x })),
    ...ext.filter((x) => !x.allDay).map((x, i) => ({ id: `${x.calendarKey}|${x.id}|${i}`, ...span(x.startsAt, x.endsAt), ext: x })),
  ].sort((p, q) => p.sm - q.sm);
  const h0 = Math.max(0, Math.min(8, timed.length ? Math.floor(Math.min(...timed.map((t) => t.sm)) / 60) : 8));
  const h1 = Math.min(24, Math.max(20, timed.length ? Math.ceil(Math.max(...timed.map((t) => t.em)) / 60) : 20));
  const ends: number[] = [];
  const placed = timed.map((t) => {
    let lane = ends.findIndex((end) => end <= t.sm);
    if (lane < 0) { lane = ends.length; ends.push(t.em); } else ends[lane] = t.em;
    return { ...t, lane };
  });
  const hours = Array.from({ length: h1 - h0 + 1 }, (_, i) => h0 + i);
  const pick = (ev: React.MouseEvent<HTMLDivElement>) => {
    const r = ev.currentTarget.getBoundingClientRect();
    const mins = Math.floor((((ev.clientY - r.top - 6) / HOUR_PX + h0) * 60) / 30) * 30;
    onSlot(new Date(day0 + Math.max(0, Math.min(23 * 60 + 30, mins)) * 60000));
  };
  return (
    <div className="relative mt-3 cursor-copy" style={{ height: (h1 - h0) * HOUR_PX + 8 }} onClick={pick} role="presentation">
      {hours.map((h) => (
        <div key={h} className="pointer-events-none absolute inset-x-0 border-t border-slate-200" style={{ top: (h - h0) * HOUR_PX + 4 }}>
          <span className="absolute -top-2.5 left-0 bg-[var(--app-surface,transparent)] pr-1 text-xs font-semibold text-slate-500 tabular-nums">{pad(h)}:00</span>
        </div>
      ))}
      {placed.map((t) => {
        const top = (t.sm / 60 - h0) * HOUR_PX + 6;
        const height = Math.max(36, ((t.em - t.sm) / 60) * HOUR_PX - 4);
        return t.cita
          ? <TimelineBlock key={t.id} x={t.cita} lane={t.lane} lanes={ends.length} onOpen={() => onOpen(t.cita!)} top={top} height={height} />
          : <ExtBlock key={t.id} e={t.ext!} cal={calMap.get(t.ext!.calendarKey)} lane={t.lane} lanes={ends.length} top={top} height={height} />;
      })}
    </div>
  );
}

/** Puntos de un día: las citas de Agendario y los eventos de cada calendario con su color. */
const CITA_COLOR = "#4f46e5";
/** Lo que se pinta de un día (citas de Agendario y eventos de los calendarios), con el color de cada uno y por hora. */
function dayItems(cits: Appointment[], ext: CalendarViewEvent[], calMap: Map<string, CalendarViewCalendar>) {
  return [
    ...cits.map((x) => ({ k: x.id, title: x.title, color: CITA_COLOR, off: x.cancelled, at: x.allDay ? "" : x.startsAt })),
    ...ext.map((e, i) => ({ k: `${e.calendarKey}${e.id}${i}`, title: e.title, off: isCancelledTitle(e.title), color: calMap.get(e.calendarKey)?.color ?? "#64748b", at: e.allDay ? "" : e.startsAt })),
  ].sort((a, b) => a.at.localeCompare(b.at));
}

/** Puntos de un día: siempre con el color de su calendario (con un aro blanco para que se vean sobre el día marcado). */
function DayDots({ cits, ext, calMap, on }: { cits: Appointment[]; ext: CalendarViewEvent[]; calMap: Map<string, CalendarViewCalendar>; on: boolean; nextIds?: Set<string> }) {
  const dots = dayItems(cits, ext, calMap).slice(0, 4);
  return (
    <span className="flex h-3 items-center gap-[3px]" aria-hidden="true">
      {dots.map((d) => d.off
        ? <span key={d.k} className={`inline-flex ${on ? "text-white" : "text-red-700"}`}><Icon name="ban" size={11} /></span>
        : <span key={d.k} className="h-2.5 w-2.5 rounded-full" style={{ background: d.color, boxShadow: on ? "0 0 0 1px #fff" : "0 0 0 1px rgba(255,255,255,.6)" }} />)}
    </span>
  );
}

/** Flechas de mes y semana: un círculo proporcionado a la letra del título. */
// Deslizar con el dedo a izquierda/derecha para pasar al periodo siguiente/anterior (solo táctil)
function useSwipeNav(onPrev: () => void, onNext: () => void) {
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  return {
    style: { touchAction: "pan-y" } as const,
    onTouchStart: (e: React.TouchEvent) => {
      const t = e.touches[0];
      start.current = e.touches.length === 1 && t ? { x: t.clientX, y: t.clientY, t: Date.now() } : null;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const s0 = start.current;
      start.current = null;
      const t = e.changedTouches[0];
      if (!s0 || !t) return;
      const dx = t.clientX - s0.x;
      const dy = t.clientY - s0.y;
      // Gesto claramente horizontal, suficientemente largo y no demasiado lento
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6 || Date.now() - s0.t > 700) return;
      if (dx < 0) onNext(); else onPrev();
    },
    onTouchCancel: () => { start.current = null; },
  };
}

function NavArrow({ dir, label, onClick }: { dir: "prev" | "next"; label: string; onClick: () => void }) {
  return (
    <button type="button" className="glass glass-btn !h-9 !w-9 !min-w-0 shrink-0 !rounded-full !p-0" onClick={onClick} aria-label={label}>
      <svg viewBox="0 0 24 24" className="mx-auto h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={dir === "prev" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} /></svg>
    </button>
  );
}

/** Lo que pasa un día: franja con la fecha, «Nueva cita», y la agenda (lista) o las horas, con todos los calendarios. */
function DayPanel({ k, cits, ext, calMap, mode, setMode, showPeople, onOpen, onNew }: {
  k: string; cits: Appointment[]; ext: CalendarViewEvent[]; calMap: Map<string, CalendarViewCalendar>; mode: "agenda" | "horas"; setMode: (m: "agenda" | "horas") => void;
  showPeople: boolean; onOpen: (x: Appointment) => void; onNew: (start: Date) => void;
}) {
  const total = cits.length + ext.length;
  const rows = [
    ...cits.map((x) => ({ allDay: x.allDay, at: x.startsAt, node: <AgendaRow key={x.id} x={x} showPeople={showPeople} onOpen={() => onOpen(x)} /> })),
    ...ext.map((e, i) => ({ allDay: e.allDay, at: e.startsAt, node: <ExtRow key={`${e.calendarKey}|${e.id}|${i}`} e={e} cal={calMap.get(e.calendarKey)} /> })),
  ].sort((p, q) => Number(q.allDay) - Number(p.allDay) || p.at.localeCompare(q.at));
  const defaultStart = () => {
    const d = parseKey(k);
    const now = new Date();
    if (k === todayKey()) { d.setHours(now.getHours() + 1, 0, 0, 0); if (d.getHours() < now.getHours()) d.setHours(23, 0, 0, 0); } else d.setHours(9, 0, 0, 0);
    return d;
  };
  return (
    <div className="space-y-2">
      <DayBand k={k} n={total} label={total === 0 ? "Libre" : `${total} evento${total === 1 ? "" : "s"}`} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="lg-seg !w-auto" role="tablist" aria-label="Cómo ver el día">
          {([["agenda", "Agenda", "list"], ["horas", "Horas", "calendar2"]] as const).map(([v, label, icon]) => (
            <button key={v} type="button" role="tab" aria-selected={mode === v} className={`m3-subtab is-compact justify-center ${mode === v ? "is-on" : ""}`} onClick={() => setMode(v)}><Icon name={icon} size={16} /> {label}</button>
          ))}
        </div>
        <button type="button" className="glass glass-btn gb gb-primary ml-auto" onClick={() => onNew(defaultStart())}><Icon name="plus" size={16} /> Nueva cita</button>
      </div>
      {mode === "agenda" ? (
        rows.length === 0 ? <p className="px-1 py-3 text-sm text-slate-500">Día libre: no hay citas ni eventos en tus calendarios.</p> : <ul className="divide-y divide-slate-100">{rows.map((r) => r.node)}</ul>
      ) : (
        <>
          <p className="text-xs text-slate-500">Toca un hueco libre para crear una cita a esa hora.</p>
          {rows.some((r) => r.allDay) && <ul className="divide-y divide-slate-100">{rows.filter((r) => r.allDay).map((r) => r.node)}</ul>}
          <DayTimeline day={k} cits={cits} ext={ext} calMap={calMap} onOpen={onOpen} onSlot={onNew} />
        </>
      )}
    </div>
  );
}

interface ViewProps {
  cursor: string; setCursor: (k: string) => void; byKey: Map<string, Appointment[]>; extMap: Map<string, CalendarViewEvent[]>; calMap: Map<string, CalendarViewCalendar>;
  nextIds: Set<string>; showPeople: boolean; mode: "agenda" | "horas"; setMode: (m: "agenda" | "horas") => void; onOpen: (x: Appointment) => void; onNew: (start: Date) => void;
}

function WeekView({ cursor, setCursor, byKey, extMap, calMap, nextIds, showPeople, mode, setMode, onOpen, onNew }: ViewProps) {
  const monday = mondayKey(cursor);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const sunday = days[6]!;
  // Número de semana del año (ISO 8601): la 1 es la que tiene el primer jueves de enero
  const thuDate = parseKey(addDays(monday, 3));
  const week = 1 + Math.floor(Math.round((thuDate.getTime() - new Date(thuDate.getFullYear(), 0, 1).getTime()) / 86_400_000) / 7);
  const range = `${parseKey(monday).getDate()} ${parseKey(monday).getMonth() === parseKey(sunday).getMonth() ? "" : parseKey(monday).toLocaleDateString("es-ES", { month: "long" }) + " "}al ${parseKey(sunday).toLocaleDateString("es-ES", { day: "numeric", month: "long" })}`;
  const swipe = useSwipeNav(() => setCursor(addDays(cursor, -7)), () => setCursor(addDays(cursor, 7)));
  return (
    <div className="space-y-3" {...swipe}>
      <div className="flex items-center justify-between gap-2">
        <NavArrow dir="prev" label="Semana anterior" onClick={() => setCursor(addDays(cursor, -7))} />
        <span className="text-center leading-tight"><b className="block text-lg font-extrabold">Semana {week}<span className="font-semibold text-slate-500"> de {thuDate.getFullYear()}</span></b><span className="text-sm text-slate-500">{range}</span></span>
        <NavArrow dir="next" label="Semana siguiente" onClick={() => setCursor(addDays(cursor, 7))} />
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((k, i) => {
          const xs = byKey.get(k) ?? [];
          const es = extMap.get(k) ?? [];
          const on = k === cursor;
          return (
            <button key={k} type="button" aria-pressed={on} onClick={() => setCursor(k)} aria-label={`${parseKey(k).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}${xs.length + es.length ? `, ${xs.length + es.length} eventos` : ""}`}
              className={`ag-day flex h-[4.5rem] flex-col items-center justify-center rounded-2xl border ${on ? "ag-day-on" : "border-slate-200 bg-white"} ${k === todayKey() && !on ? "ring-2 ring-indigo-300" : ""}`}>
              <span className="text-xs font-bold opacity-70">{["L", "M", "X", "J", "V", "S", "D"][i]}</span>
              <span className="text-xl font-extrabold leading-tight">{parseKey(k).getDate()}</span>
              <DayDots cits={xs} ext={es} calMap={calMap} on={on} />
            </button>
          );
        })}
      </div>
      <DayPanel k={cursor} cits={sortByStart(byKey.get(cursor) ?? [])} ext={extMap.get(cursor) ?? []} calMap={calMap} mode={mode} setMode={setMode} showPeople={showPeople} onOpen={onOpen} onNew={onNew} />
    </div>
  );
}

// ----- Mes -----

function MonthView({ cursor, setCursor, byKey, extMap, calMap, nextIds, showPeople, mode, setMode, onOpen, onNew }: ViewProps) {
  const cur = parseKey(cursor);
  const y = cur.getFullYear();
  const m = cur.getMonth();
  const first = new Date(y, m, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => i - lead + 1);
  const move = (n: number) => { const t = new Date(y, m + n, 1); setCursor(keyOf(new Date(t.getFullYear(), t.getMonth(), Math.min(cur.getDate(), new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate())))); };
  // Al elegir un día, la agenda queda debajo del mes: se baja lo justo para verla
  const panel = useRef<HTMLDivElement>(null);
  const pick = (k: string) => { setCursor(k); setTimeout(() => panel.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 60); };
  const swipe = useSwipeNav(() => move(-1), () => move(1));
  return (
    <div className="space-y-3" {...swipe}>
      <div className="flex items-center justify-between gap-2">
        <NavArrow dir="prev" label="Mes anterior" onClick={() => move(-1)} />
        <span className="text-lg font-extrabold first-letter:uppercase">{first.toLocaleDateString("es-ES", { month: "long", year: "numeric" })}</span>
        <NavArrow dir="next" label="Mes siguiente" onClick={() => move(1)} />
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500">{["L", "M", "X", "J", "V", "S", "D"].map((d) => <span key={d}>{d}</span>)}</div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((n, i) => {
          if (n < 1 || n > days) return <span key={i} />;
          const key = `${y}-${pad(m + 1)}-${pad(n)}`;
          const xs = byKey.get(key) ?? [];
          const es = extMap.get(key) ?? [];
          const on = key === cursor;
          const today = key === todayKey();
          return (
            <button key={i} type="button" aria-pressed={on} onClick={() => pick(key)} aria-label={`${n}${xs.length + es.length ? `, ${xs.length + es.length} eventos` : ""}`}
              className={`ag-day flex h-14 flex-col items-stretch gap-0.5 overflow-hidden rounded-xl border p-1 text-left sm:h-[6.5rem] ${today ? "ag-day-on" : on ? "border-2 border-indigo-600 bg-white" : "border-slate-200 bg-white"}`}>
              <span className="text-[11px] font-bold leading-none opacity-80">{n}</span>
              <span className="mx-auto mt-auto sm:hidden"><DayDots cits={xs} ext={es} calMap={calMap} on={today} /></span>
              <span className="hidden min-w-0 flex-1 flex-col gap-[3px] sm:flex">
                {(() => { const its = dayItems(xs, es, calMap); return <>
                  {its.slice(0, 3).map((it) => (
                    <span key={it.k} className="block truncate rounded-[5px] border-l-[3px] px-1 text-[10.5px] font-semibold leading-[15px]" style={{ borderColor: it.color, background: `color-mix(in srgb, ${it.color} 22%, transparent)` }}>{it.off && <Icon name="ban" size={10} label="Cancelada" className="mr-0.5" />}{it.title}</span>
                  ))}
                  {its.length > 3 && <span className="px-1 text-[10px] font-bold opacity-70">+{its.length - 3} más</span>}
                </>; })()}
              </span>
            </button>
          );
        })}
      </div>
      <div ref={panel}><DayPanel k={cursor} cits={sortByStart(byKey.get(cursor) ?? [])} ext={extMap.get(cursor) ?? []} calMap={calMap} mode={mode} setMode={setMode} showPeople={showPeople} onOpen={onOpen} onNew={onNew} /></div>
    </div>
  );
}

// ----- Agenda: todo seguido, por días (3.5.0) -----

const CHUNK_DAYS = 60;
const MAX_CHUNKS = 12;

/** Citas y eventos de todos los calendarios, seguidos por días. Los eventos se piden en tramos de dos meses según se baja. */
function AgendaView({ from, appointments, project, only, calMap, showPeople, onOpen }: {
  from: string; appointments: Appointment[]; project: string; only: string | null; calMap: Map<string, CalendarViewCalendar>; showPeople: boolean; onOpen: (x: Appointment) => void;
}) {
  const [chunks, setChunks] = useState(1);
  useEffect(() => setChunks(1), [from]);
  const ranges = useMemo(() => Array.from({ length: chunks }, (_, i) => [parseKey(addDays(from, i * CHUNK_DAYS)), parseKey(addDays(from, (i + 1) * CHUNK_DAYS))] as [Date, Date]), [from, chunks]);
  const { events, errors, loading } = useViewEventChunks(ranges);
  const end = addDays(from, chunks * CHUNK_DAYS);
  const days = useMemo(() => {
    const mine = appointments.filter((x) => dayKey(x) < end && (!only || (x.calendar && `${x.calendar.accountId}|${x.calendar.url}` === only)));
    const ext = extByDay(project ? [] : events.filter((e) => !only || e.calendarKey === only));
    const keys = new Set([...mine.map(dayKey), ...[...ext.keys()].filter((k) => k >= from && k < end)]);
    return [...keys].sort().map((k) => ({ k, cits: mine.filter((x) => dayKey(x) === k), ext: ext.get(k) ?? [] }));
  }, [appointments, events, project, only, from, end]);
  const more = chunks < MAX_CHUNKS;
  // Al llegar abajo (habiendo bajado) se piden otros dos meses
  const bottom = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bottom.current;
    if (!el || !more || loading) return;
    const io = new IntersectionObserver((list) => { if (list[0]?.isIntersecting && window.scrollY > 0) setChunks((n) => Math.min(MAX_CHUNKS, n + 1)); }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more, loading]);
  return (
    <div className="space-y-3">
      {errors.map((e) => <p key={e.calendarKey} className="rounded-xl bg-amber-50 px-3 py-1.5 text-xs text-amber-900">No se ha podido leer «{e.name}»: {e.message}</p>)}
      {days.length === 0 && !loading && <p className="py-2 text-sm text-slate-500">No hay nada hasta el {parseKey(addDays(end, -1)).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })}.</p>}
      {days.map(({ k, cits, ext }) => {
        const rows = [
          ...cits.map((x) => ({ allDay: x.allDay, at: x.startsAt, node: <AgendaRow key={x.id} x={x} showPeople={showPeople} onOpen={() => onOpen(x)} /> })),
          ...ext.map((e, i) => ({ allDay: e.allDay, at: e.startsAt, node: <ExtRow key={`${e.calendarKey}|${e.id}|${i}`} e={e} cal={calMap.get(e.calendarKey)} /> })),
        ].sort((p, q) => Number(q.allDay) - Number(p.allDay) || p.at.localeCompare(q.at));
        return (
          <section key={k}>
            <DayBand k={k} n={rows.length} label={`${rows.length} evento${rows.length === 1 ? "" : "s"}`} />
            <ul className="divide-y divide-slate-100">{rows.map((r) => r.node)}</ul>
          </section>
        );
      })}
      <div ref={bottom} className="flex flex-col items-center gap-1 py-2">
        {loading ? <p className="text-xs text-slate-400">Leyendo los calendarios…</p> : more
          ? <button type="button" className="glass glass-btn gb" onClick={() => setChunks((n) => n + 1)}>Ver dos meses más</button>
          : <p className="text-xs text-slate-400">Para ver más adelante, cambia «Desde» en los filtros.</p>}
      </div>
    </div>
  );
}

// ----- Filtros -----

function FiltersDialog({ view, from, setFrom, onlyFuture, setOnlyFuture, project, setProject, projects, count, onClear, onClose }: {
  view: "list" | "week" | "month"; from: string; setFrom: (v: string) => void; onlyFuture: boolean; setOnlyFuture: (v: boolean) => void;
  project: string; setProject: (v: string) => void; projects: { id: string; name: string }[]; count: number; onClear: () => void; onClose: () => void;
}) {
  return (
    <Modal title="Filtros" size="sm" high onClose={onClose}>
      <div className="space-y-4 p-4">
        {view === "list" && (
          <>
            <label className="block"><span className="label">Desde</span><input type="date" className="input" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /></label>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-medium">
              <input type="checkbox" className="h-5 w-5" checked={onlyFuture} onChange={(e) => setOnlyFuture(e.target.checked)} /> Solo citas futuras
            </label>
          </>
        )}
        <label className="block">
          <span className="label">Proyecto</span>
          <Select className="input" value={project} onChange={(e) => setProject(e.target.value)}>
            <option value="">Todos</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </label>
        {view !== "list" && <p className="text-xs text-slate-500">«Desde» y «Solo citas futuras» se usan en la vista Agenda.</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" className="glass glass-btn gb" onClick={onClear}>Quitar filtros</button>
          <button type="button" className="glass glass-btn gb gb-primary" onClick={onClose}>Ver {nCitas(count)}</button>
        </div>
      </div>
    </Modal>
  );
}

/** Pestaña «Calendario» de Fechas: Semana y Mes con todos los calendarios, integrada en la página (sin ventana). */
export function CalendarPage() {
  const next = useAppointments("upcoming");
  const old = useAppointments("past");
  // Los widgets de Android abren un día (?d=AAAA-MM-DD, con &v=month|week) y, con &nueva=1, la cita nueva de ese día
  const [sp, setSp] = useSearchParams();
  const parse = (q: URLSearchParams) => {
    const d = q.get("d") ?? "";
    return { day: /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : undefined, view: q.get("v") === "month" ? ("month" as const) : q.get("v") === "week" ? ("week" as const) : ("list" as const), nueva: q.get("nueva") === "1" };
  };
  const [open, setOpen] = useState(() => ({ ...parse(sp), n: 0 }));
  const first = useRef(true);
  useEffect(() => {
    const has = sp.has("d") || sp.has("v") || sp.has("nueva");
    if (!has) { first.current = false; return; }
    // Con la pantalla ya abierta, otro toque en un widget cambia de día: se vuelve a montar con lo nuevo
    if (!first.current) setOpen((o) => ({ ...parse(sp), n: o.n + 1 }));
    first.current = false;
    const n = new URLSearchParams(sp);
    n.delete("d"); n.delete("v"); n.delete("nueva");
    setSp(n, { replace: true });
  }, [sp]); // eslint-disable-line react-hooks/exhaustive-deps
  return <AppointmentsMore key={open.n} inline next={next.data ?? []} old={old.data ?? []} showPeople initialView={open.view} initialDay={open.day} initialNew={open.nueva} onClose={() => undefined} />;
}

function AppointmentsMore({ next, old, showPeople, initialView = "list", initialDay, initialNew = false, inline = false, onClose }: { next: Appointment[]; old: Appointment[]; showPeople: boolean; initialView?: "list" | "week" | "month"; initialDay?: string; initialNew?: boolean; inline?: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [view, setView] = useState<"list" | "week" | "month">(initialView);
  const [mode, setMode] = useState<"agenda" | "horas">("agenda");
  const all = useMemo(() => [...old, ...next], [old, next]);
  const nextIds = useMemo(() => new Set(next.map((x) => x.id)), [next]);
  const [from, setFrom] = useState(todayKey());
  const [onlyFuture, setOnlyFuture] = useState(false);
  const [project, setProject] = useState("");
  const [filtering, setFiltering] = useState(false);
  const [calSettings, setCalSettings] = useState(false);
  // Calendario elegido en la barra: solo se ven sus eventos (nada de citas sueltas de Agendario)
  const [only, setOnly] = useState<string | null>(null);
  // Cita abierta o nueva (desde un hueco del día): se edita encima del calendario, que se queda donde estaba
  const [dlg, setDlg] = useState<{ initial?: Appointment; when?: { start: Date; end: Date } } | null>(() => {
    if (!initialNew) return null;
    // Desde el «+» de un widget: cita nueva en el día pedido (a las 9:00; si es hoy, en la próxima hora en punto)
    const day = parseKey(initialDay ?? todayKey());
    const now = new Date();
    const start = keyOf(day) === todayKey() ? new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1) : new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9);
    return { when: { start, end: new Date(start.getTime() + 3600_000) } };
  });
  // Día elegido: lo comparten Semana y Mes (la semana y el mes se calculan a partir de él)
  const [cursor, setCursor] = useState(initialDay ?? todayKey());
  const { data: projects = [] } = useProjects();
  const usedProjects = projects.filter((p) => all.some((x) => x.projectId === p.id));
  const base = useMemo(() => all.filter((x) => !project || x.projectId === project), [all, project]);
  const byKey = useMemo(() => { const m = new Map<string, Appointment[]>(); for (const x of base) if (!only || (x.calendar && `${x.calendar.accountId}|${x.calendar.url}` === only)) m.set(dayKey(x), [...(m.get(dayKey(x)) ?? []), x]); return m; }, [base, only]);
  const list = useMemo(() => sortByStart(base.filter((x) => dayKey(x) >= from && (!onlyFuture || nextIds.has(x.id)))), [base, from, onlyFuture, nextIds]);
  const filtered = !!project || onlyFuture || from !== todayKey();

  // Eventos de los demás calendarios: solo en Semana y Mes, del rango que se está viendo (con un día de margen)
  const cals = useViewCalendars();
  const calendars = useMemo(() => cals.data?.calendars ?? [], [cals.data]);
  const calMap = useMemo(() => new Map(calendars.map((c) => [c.key, c])), [calendars]);
  const range = useMemo<[string, string] | null>(() => {
    if (view === "week") { const m = mondayKey(cursor); return [addDays(m, -1), addDays(m, 8)]; }
    if (view === "month") { const c = parseKey(cursor); return [keyOf(new Date(c.getFullYear(), c.getMonth(), 0)), keyOf(new Date(c.getFullYear(), c.getMonth() + 1, 2))]; }
    return null;
  }, [view, cursor]);
  const rangeFrom = useMemo(() => (range ? parseKey(range[0]) : null), [range]);
  const rangeTo = useMemo(() => (range ? parseKey(range[1]) : null), [range]);
  const ext = useViewEvents(rangeFrom, rangeTo);
  const extMap = useMemo(() => extByDay(project ? [] : (ext.data?.events ?? []).filter((e) => !only || e.calendarKey === only)), [ext.data, project, only]);

  // Sincronizar: se revisa cada cuenta conectada y se vuelven a leer los eventos
  const showAlert = useAlert();
  const [syncing, setSyncing] = useState(false);
  const syncAll = async () => {
    setSyncing(true);
    try {
      const accounts = (await api.get<CalendarAccount[]>("/calendar-accounts")).filter((x) => x.enabled);
      const results = await Promise.allSettled(accounts.map((x) => api.post(`/calendar-accounts/${x.id}/sync`, {})));
      // Una lectura con «fresh» vacía la memoria de eventos del servidor
      const t = parseKey(todayKey());
      await api.get(`/calendar-view/events?from=${encodeURIComponent(t.toISOString())}&to=${encodeURIComponent(parseKey(addDays(todayKey(), 1)).toISOString())}&fresh=1`);
      await Promise.all(["calview-cals", "calview-events", "appointments", "calendar-accounts"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
      void syncNativeReminders();
      const bad = accounts.filter((_, i) => results[i]!.status === "rejected");
      if (bad.length) await showAlert("No se ha podido sincronizar todo", `Revisa ${bad.map((x) => `«${x.name}»`).join(", ")} en Ajustes › Contactos › Calendarios.`);
      else showToast("Calendarios sincronizados");
    } catch (e) { await showAlert("No se ha podido sincronizar", (e as Error).message); }
    finally { setSyncing(false); }
  };

  // Además de volver a hoy, sube arriba: en la Agenda, hoy es el principio de la lista
  const goToday = () => { const t = todayKey(); setCursor(t); setFrom(t); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const clear = () => { setProject(""); setOnlyFuture(false); setFrom(todayKey()); };
  const newAt = (start: Date) => setDlg({ when: { start, end: new Date(start.getTime() + 3600_000) } });
  // En la pestaña «Calendario», los botones van en la cabecera y el selector en la banda fija de Fechas
  const [slots, setSlots] = useState<{ head: HTMLElement | null; band: HTMLElement | null }>({ head: null, band: null });
  useEffect(() => { if (inline) setSlots({ head: document.getElementById("header-actions"), band: document.getElementById("fechas-banda") }); }, [inline]);
  const selector = (
    <div className="lg-seg !w-full" role="tablist" aria-label="Vista del calendario">
      {([["list", "Agenda", "list"], ["week", "Semana", "calendar2"], ["month", "Mes", "calendar"]] as const).map(([v, label, icon]) => (
        <button key={v} type="button" role="tab" aria-selected={view === v} className={`m3-subtab is-compact flex-1 justify-center ${view === v ? "is-on" : ""}`} onClick={() => setView(v)}>
          <Icon name={icon} size={16} /> {label}
        </button>
      ))}
    </div>
  );
  const buttons = (
    <>
      {!isLite && <button type="button" className="glass glass-btn gb !h-9 !w-9 !min-w-0 !rounded-full !p-0" onClick={() => void syncAll()} disabled={syncing} aria-label="Sincronizar calendarios" title="Sincronizar calendarios">
        <span className={`inline-flex ${syncing ? "animate-spin" : ""}`}><Icon name="refresh" size={18} /></span>
      </button>}
      <button type="button" className="glass glass-btn gb relative !h-9 !w-9 !min-w-0 !rounded-full !p-0" onClick={() => setFiltering(true)} aria-label={filtered ? "Filtros (hay filtros activos)" : "Filtros"}>
        <Icon name="filter" size={18} />
        {filtered && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-indigo-600 ring-2 ring-white" aria-hidden="true" />}
      </button>
      <button type="button" className="glass glass-btn gb !h-9 !min-w-9 !rounded-full max-sm:!w-9 max-sm:!min-w-0 max-sm:!p-0 sm:px-3.5" onClick={goToday} title="Ir a hoy" aria-label="Hoy">
        <span className="inline-flex sm:hidden"><Icon name="today" size={18} /></span><span className="hidden sm:inline">Hoy</span>
      </button>
    </>
  );
  const title = <div className="flex items-center gap-2"><span className="min-w-0 flex-1 truncate">Todas las citas</span>{buttons}</div>;
  const viewProps = { cursor, setCursor, byKey, extMap, calMap, nextIds, showPeople, mode, setMode, onOpen: (x: Appointment) => setDlg({ initial: x }), onNew: newAt };
  const shell = (children: React.ReactNode) => inline
    ? <div className="space-y-3">{slots.head && createPortal(buttons, slots.head)}{slots.band && createPortal(selector, slots.band)}{children}</div>
    : <Modal title={title} size="lg" onClose={() => { if (!filtering && !dlg && !calSettings) onClose(); }}>{children}</Modal>;
  return shell(<>
      <div className={inline ? "space-y-3" : "space-y-3 p-4"}>
        {(inline || view !== "list") && (
          <div className="space-y-1.5">
            <CalendarLegend calendars={calendars} only={only} setOnly={setOnly} onSettings={() => setCalSettings(true)} />
            {ext.isFetching && <p className="text-xs text-slate-400">Leyendo los calendarios…</p>}
            {(ext.data?.errors ?? []).map((e) => <p key={e.calendarKey} className="rounded-xl bg-amber-50 px-3 py-1.5 text-xs text-amber-900">No se ha podido leer «{e.name}»: {e.message}</p>)}
            {ext.isError && <p className="rounded-xl bg-amber-50 px-3 py-1.5 text-xs text-amber-900">No se han podido leer los demás calendarios. Se ven solo las citas de Agendario.</p>}
          </div>
        )}
        {view === "list" && inline && (
          <AgendaView from={from} appointments={list} project={project} only={only} calMap={calMap} showPeople={showPeople} onOpen={(x) => setDlg({ initial: x })} />
        )}
        {view === "list" && !inline && (list.length === 0 ? <p className="py-2 text-sm text-slate-400">No hay citas con esos filtros.</p> : (
          <div className="space-y-3">
            {groupByDay(list).map(([k, items]) => <DayAgenda key={k} k={k} items={items} showPeople={showPeople} onOpen={(x) => setDlg({ initial: x })} />)}
          </div>
        ))}
        {view === "week" && <WeekView {...viewProps} />}
        {view === "month" && <MonthView {...viewProps} />}
      </div>
      {filtering && (
        <FiltersDialog view={view} from={from} setFrom={setFrom} onlyFuture={onlyFuture} setOnlyFuture={setOnlyFuture} project={project} setProject={setProject}
          projects={usedProjects} count={view === "list" ? list.length : base.length} onClear={clear} onClose={() => setFiltering(false)} />
      )}
      {calSettings && <CalendarsDialog onClose={() => setCalSettings(false)} />}
      {dlg && <AppointmentDialog initial={dlg.initial} when={dlg.when} onClose={() => { setDlg(null); qc.invalidateQueries({ queryKey: ["calview-events"] }); }} />}
  </>);
}

/** Pestaña «Citas» de Fechas: todas las citas en una línea de tiempo que se abre por hoy (3.3.0). */
export function AppointmentsView({ openId, onOpened }: { openId?: string | null; onOpened?: () => void }) {
  // «Hoy» y «Nueva cita» van en la cabecera: en la app solo el icono; en la web, texto si hay sitio
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => { setSlot(document.getElementById("header-actions")); }, []);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const next = useAppointments("upcoming");
  const old = useAppointments("past");
  const { data: target } = useQuery({ queryKey: ["appointment", openId], queryFn: () => api.get<Appointment>(`/appointments/${openId}`), enabled: !!openId });
  // Abierta desde una notificación del móvil
  useEffect(() => { if (target) { setEditing(target); onOpened?.(); } }, [target, onOpened]);
  const loading = next.isLoading || old.isLoading;
  const scroll = useTimelineScroll(next.isSuccess && old.isSuccess);
  const items = (upcoming: boolean, list: Appointment[]): TimelineItem[] => list.map((x) => ({
    key: x.id, ...appointmentSlot(x), upcoming,
    node: (
      <TimelineAppointment x={x} upcoming={upcoming} onOpen={() => setEditing(x)}>
        {x.calendar && x.sync !== "ok" ? <SyncBadge x={x} /> : null}
      </TimelineAppointment>
    ),
  }));
  const all = [...items(false, old.data ?? []), ...items(true, next.data ?? [])];
  const label = isApp ? "hidden" : "hidden lg:inline";
  const iconOnly = isApp ? "" : "lg:hidden";
  const actions = (
    <>
      {all.length > 0 && (
        <button type="button" className="glass glass-btn lg:px-3" onClick={scroll.goHoy} title="Ir a hoy" aria-label="Hoy">
          <span className={`inline-flex ${iconOnly}`}><Icon name="today" size={20} /></span><span className={label}>Hoy</span>
        </button>
      )}
      <button type="button" className="glass glass-btn lg:px-3" onClick={() => setAdding(true)} title="Nueva cita" aria-label="Nueva cita">
        <span className={`inline-flex ${iconOnly}`}><Icon name="plus" size={22} /></span><span className={label}>Nueva cita</span>
      </button>
    </>
  );
  return (
    <div className="space-y-4">
      {slot && createPortal(actions, slot)}
      <AlarmNotice />
      {loading ? <p className="text-sm text-slate-400">Cargando…</p> : all.length === 0 ? <p className="card text-sm text-slate-500">Todavía no hay ninguna cita.</p> : (
        <div className="card !pr-3"><Timeline items={all} scroll={scroll} /></div>
      )}
      {adding && <AppointmentDialog onClose={() => setAdding(false)} />}
      {editing && <AppointmentDialog initial={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

// ---------- Ajustes: cuentas de calendario ----------

export function CalendarSettings() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const showAlert = useAlert();
  const { data: accounts = [] } = useCalendarAccounts();
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState<CalendarAccount | null>(null);
  const [editing, setEditing] = useState<CalendarAccount | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["calendar-accounts"] });
  const reconnect = useMutation({
    mutationFn: (id: string) => api.post<{ ok: boolean; message: string; account: CalendarAccount }>(`/calendar-accounts/${id}/check`, {}),
    onSuccess: (r) => { refresh(); qc.invalidateQueries({ queryKey: ["calendars"] }); if (r.ok) sync.mutate(r.account.id); else void showAlert("Hay que volver a conectar", r.message); },
    onError: (e) => showAlert("No se ha podido comprobar", (e as Error).message),
  });
  const sync = useMutation({ mutationFn: (id: string) => api.post<CalendarAccount>(`/calendar-accounts/${id}/sync`, {}), onSuccess: () => { refresh(); qc.invalidateQueries({ queryKey: ["appointments"] }); void syncNativeReminders(); }, onError: (e) => showAlert("No se ha podido sincronizar", (e as Error).message) });
  const toggle = useMutation({ mutationFn: (a: CalendarAccount) => api.patch(`/calendar-accounts/${a.id}`, { enabled: !a.enabled }), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (id: string) => api.del(`/calendar-accounts/${id}`), onSuccess: () => { refresh(); qc.invalidateQueries({ queryKey: ["appointments"] }); } });
  return (
    <section className="card">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h2 className="section-title mb-0"><Emo e="📆" /> Calendarios</h2>
        <button className="glass glass-btn add-btn" onClick={() => setAdding(true)}><Icon name="plus" size={16} /> Conectar calendario</button>
      </div>
      <p className="mb-2 text-sm text-slate-500">Donde se guardan tus citas. Lo que cambies en Agendario se cambia en el calendario, y lo que cambies allí se cambia aquí (cada pocos minutos). Cada cita se guarda en el calendario que elijas al crearla. «Conectar calendario» usa una cuenta que ya tengas enlazada (Gmail, Fastmail) o una nueva; después eliges cuáles de sus calendarios quieres usar.</p>
      {accounts.length === 0 ? <p className="text-sm text-slate-400">Todavía no hay ninguna cuenta de calendario.</p> : (
        <ul className="divide-y divide-slate-100">
          {accounts.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-2 py-2">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium">{a.name} <span className="text-xs font-normal text-slate-500">· {calendarProviderLabels[a.provider]}{a.provider === "google" ? ` · con la cuenta de Google de Gmail (Ajustes › Contactos)${a.username ? ` (${a.username})` : ""}` : a.syncAccountId ? " · con la cuenta de Fastmail de Sincronización" : a.username ? ` · ${a.username}` : ""}</span></div>
                <div className={`text-xs ${a.lastStatus === "error" ? "text-red-700" : "text-slate-500"}`}>
                  {!a.enabled ? "Desactivada" : a.lastStatus === "error" ? `⚠️ ${a.lastError}` : a.lastSyncAt ? `Última revisión: ${new Date(a.lastSyncAt).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : "Conectada"}
                </div>
              </div>
              {a.lastStatus === "error" && a.enabled && <button className="btn-primary px-3 text-sm" disabled={reconnect.isPending} onClick={() => reconnect.mutate(a.id)}>{reconnect.isPending && reconnect.variables === a.id ? "Reconectando…" : "Reconectar"}</button>}
              <button className="btn-ghost px-2 text-sm" onClick={() => setEditing(a)}><Emo e="⚙️" /> Ajustes</button>
              <button className="btn-ghost px-2 text-sm" disabled={!a.enabled} onClick={() => setImporting(a)}><Emo e="📥" /> Traer eventos</button>
              <button className="btn-ghost px-2 text-sm" disabled={sync.isPending || !a.enabled} onClick={() => sync.mutate(a.id)}>{sync.isPending && sync.variables === a.id ? "Revisando…" : "Revisar ahora"}</button>
              <button className="btn-ghost px-2 text-sm" onClick={() => toggle.mutate(a)}>{a.enabled ? "Desactivar" : "Activar"}</button>
              <button className="btn-ghost px-2" aria-label="Quitar" title="Quitar" onClick={async () => { if (await confirm({ title: `¿Quitar «${a.name}»?`, message: "Las citas se quedan en Agendario y los eventos en el calendario, pero dejarán de estar enlazados.", confirmText: "Quitar", danger: true })) remove.mutate(a.id); }}><Icon name="trash" /></button>
            </li>
          ))}
        </ul>
      )}
      {importing && <CalendarImportDialog account={accounts.find((x) => x.id === importing.id) ?? importing} onClose={() => setImporting(null)} />}
      {editing && <EditCalendarDialog account={accounts.find((x) => x.id === editing.id) ?? editing} onClose={() => setEditing(null)} />}
      {adding && <AddCalendarDialog onClose={() => setAdding(false)} onAdded={(acc) => { setAdding(false); refresh(); setEditing(acc); }} />}
    </section>
  );
}

/** Nombres del desplegable «Tipo de cuenta» */
const providerName: Record<CalendarProvider, string> = { google: "Gmail (Google Calendar)", fastmail: "Fastmail", caldav: "Otro calendario (CalDAV)" };

function AddCalendarDialog({ onClose, onAdded }: { onClose: () => void; onAdded: (account: CalendarAccount) => void }) {
  const showAlert = useAlert();
  const { data: reusable } = useQuery({
    queryKey: ["calendar-accounts", "reusable"],
    queryFn: () => api.get<{ fastmail: { id: string; name: string; username: string }[]; google: { id: string; email: string; needsReconnect: boolean }[] }>("/calendar-accounts/reusable"),
  });
  const fastmail = reusable?.fastmail ?? [];
  const google = reusable?.google ?? [];
  const [provider, setProvider] = useState<CalendarProvider | null>(null);
  const [name, setName] = useState("");
  const [reuse, setReuse] = useState<string>("");
  const [gAcc, setGAcc] = useState<string>("");
  const [server, setServer] = useState("");
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  // Se sugiere lo que ya está enlazado en Sincronización: Fastmail si hay, si no Google
  useEffect(() => {
    if (!reusable || provider) return;
    const p: CalendarProvider = fastmail.length ? "fastmail" : google.length ? "google" : "fastmail";
    setProvider(p);
    setName(p === "google" ? "Gmail" : "Fastmail");
  }, [reusable, provider, fastmail.length, google.length]);
  useEffect(() => { if (provider === "fastmail" && fastmail.length && !reuse && !user) setReuse(fastmail[0]!.id); }, [fastmail, provider, reuse, user]);
  useEffect(() => { if (provider === "google" && google.length && !gAcc) setGAcc((google.find((g) => !g.needsReconnect) ?? google[0]!).id); }, [google, provider, gAcc]);
  const p = provider ?? "fastmail";
  const usingSync = p === "fastmail" && !!reuse;
  const gSel = google.find((g) => g.id === gAcc);
  const save = useMutation({
    mutationFn: () => api.post<CalendarAccount>("/calendar-accounts", { provider: p, name: name.trim(), serverUrl: p === "caldav" ? server.trim() : "", username: usingSync || p === "google" ? "" : user.trim(), password: usingSync || p === "google" ? "" : pass, syncAccountId: usingSync ? reuse : null, googleAccountId: p === "google" ? gAcc : null }),
    onSuccess: onAdded,
    onError: (e) => showAlert("No se ha podido conectar", (e as Error).message),
  });
  const valid = !!name.trim() && (p === "google" ? !!gSel && !gSel.needsReconnect : usingSync || (!!user.trim() && !!pass && (p === "fastmail" || !!server.trim())));
  const suggestions = [fastmail.length ? "Fastmail" : "", google.length ? "Google" : ""].filter(Boolean);
  return (
    <Modal title="Conectar un calendario" onClose={onClose} size="md">
      <form className="space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); if (valid) save.mutate(); }}>
        {suggestions.length > 0 && <p className="rounded-xl bg-indigo-50 px-3 py-2 text-sm text-indigo-900">Ya tienes enlazada {[fastmail.length ? "tu cuenta de Fastmail (Ajustes › Sincronización)" : "", google.length ? "tu cuenta de Google (Ajustes › Contactos › Gmail)" : ""].filter(Boolean).join(" y ")}: puedes usarla también como calendario, sin volver a poner contraseñas.</p>}
        <label className="block">
          <span className="label">Tipo de cuenta</span>
          <Select className="input" value={p} onChange={(e) => { const x = e.target.value as CalendarProvider; setProvider(x); setName(x === "fastmail" ? "Fastmail" : x === "google" ? "Gmail" : "Calendario"); }}>
            {(["google", "fastmail", "caldav"] as const).map((x) => <option key={x} value={x}>{providerName[x]}</option>)}
          </Select>
        </label>
        <label className="block"><span className="label">Nombre</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} /></label>
        {p === "fastmail" && fastmail.length > 0 && (
          <label className="block">
            <span className="label">Cuenta</span>
            <Select className="input" value={reuse} onChange={(e) => setReuse(e.target.value)}>
              {fastmail.map((r) => <option key={r.id} value={r.id}>Usar la de Sincronización: {r.name} ({r.username})</option>)}
              <option value="">Otra cuenta de Fastmail…</option>
            </Select>
          </label>
        )}
        {p === "google" && (google.length > 0 ? (
          <label className="block">
            <span className="label">Cuenta de Google</span>
            <Select className="input" value={gAcc} onChange={(e) => setGAcc(e.target.value)}>
              {google.map((g) => <option key={g.id} value={g.id}>Usar la de Gmail (Ajustes › Contactos): {g.email}{g.needsReconnect ? " (falta el permiso del calendario)" : ""}</option>)}
            </Select>
          </label>
        ) : (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">Primero conecta tu cuenta de Google en Ajustes › Contactos › Gmail. Con ese mismo acceso se guardan después las citas.</p>
        ))}
        {p === "google" && gSel?.needsReconnect && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">Esta cuenta se conectó antes de que Agendario usara el calendario. En Ajustes › Contactos › Gmail pulsa «Añadir permiso del calendario» en esa cuenta y acepta el calendario en Google; después vuelve aquí.</p>
        )}
        {p === "caldav" && <label className="block"><span className="label">Servidor</span><input className="input" value={server} onChange={(e) => setServer(e.target.value)} placeholder="https://caldav.ejemplo.com" /></label>}
        {p !== "google" && !usingSync && (
          <>
            <label className="block"><span className="label">Usuario</span><input className="input" value={user} onChange={(e) => setUser(e.target.value)} autoComplete="off" placeholder={p === "fastmail" ? "tu@fastmail.com" : ""} /></label>
            <label className="block"><span className="label">Contraseña</span><input className="input" type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="new-password" /></label>
          </>
        )}
        <p className="text-xs text-slate-500">
          {p === "fastmail"
            ? "En Fastmail, la contraseña de app tiene que incluir el acceso a «Calendarios» (Ajustes › Privacidad y seguridad › Contraseñas de apps). Si la de Sincronización solo tiene contactos, crea otra con calendarios o añádelo a esa."
            : p === "google"
              ? "Las citas se guardan en el calendario de Google que elijas, con título, hora, lugar y las personas en la descripción (sin enviar invitaciones). Solo se tocan los eventos que crea Agendario."
              : "Para Outlook todavía no hay conexión directa: usa su dirección CalDAV si la ofrece."}
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" className="glass glass-btn gb" onClick={onClose}>Cancelar</button>
          <button className="glass glass-btn gb gb-primary" disabled={!valid || save.isPending}>{save.isPending ? "Comprobando…" : "Conectar"}</button>
        </div>
      </form>
    </Modal>
  );
}

/** Ajustes de una cuenta de calendario: nombre, cuenta de Google enlazada, qué calendarios se usan y comprobar la conexión (sin borrar nada). */
function EditCalendarDialog({ account, onClose }: { account: CalendarAccount; onClose: () => void }) {
  const qc = useQueryClient();
  const showAlert = useAlert();
  const { data: reusable } = useQuery({
    queryKey: ["calendar-accounts", "reusable"],
    queryFn: () => api.get<{ google: { id: string; email: string; needsReconnect: boolean }[] }>("/calendar-accounts/reusable"),
  });
  const cals = useQuery({ queryKey: ["calendars-all", account.id], queryFn: () => api.get<CalendarInfo[]>(`/calendar-accounts/${account.id}/calendars?all=1`), retry: 0 });
  const [name, setName] = useState(account.name);
  const [gAcc, setGAcc] = useState(account.googleAccountId ?? "");
  const [hidden, setHidden] = useState<string[] | null>(null);
  const list = cals.data ?? [];
  const hiddenNow = hidden ?? list.filter((c) => c.hidden).map((c) => c.url);
  const toggle = (url: string) => setHidden(hiddenNow.includes(url) ? hiddenNow.filter((u) => u !== url) : [...hiddenNow, url]);
  const done = () => { void qc.invalidateQueries({ queryKey: ["calendar-accounts"] }); void qc.invalidateQueries({ queryKey: ["calendars"] }); void qc.invalidateQueries({ queryKey: ["calendars-all"] }); };
  const save = useMutation({
    mutationFn: () => api.patch(`/calendar-accounts/${account.id}`, {
      name: name.trim() || account.name,
      ...(account.provider === "google" && gAcc ? { googleAccountId: gAcc } : {}),
      ...(hidden ? { hiddenUrls: hidden } : {}),
    }),
    onSuccess: () => { done(); onClose(); },
    onError: (e) => showAlert("No se ha podido guardar", (e as Error).message),
  });
  const check = useMutation({
    mutationFn: async () => {
      // Primero se guarda la cuenta elegida, para comprobar justo esa
      if (account.provider === "google" && gAcc && gAcc !== account.googleAccountId) await api.patch(`/calendar-accounts/${account.id}`, { googleAccountId: gAcc });
      return api.post<{ ok: boolean; message: string }>(`/calendar-accounts/${account.id}/check`, {});
    },
    onSuccess: (r) => { done(); void cals.refetch(); void showAlert(r.ok ? "Conexión correcta" : "Hay que volver a conectar", r.message); },
    onError: (e) => showAlert("No se ha podido comprobar", (e as Error).message),
  });
  const google = reusable?.google ?? [];
  return (
    <Modal title={`Ajustes de «${account.name}»`} onClose={onClose} size="md">
      <form className="space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); save.mutate(); }}>
        <label className="block"><span className="label">Nombre</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} /></label>
        {account.provider === "google" && (
          <label className="block">
            <span className="label">Cuenta de Google</span>
            <Select className="input" value={gAcc} onChange={(e) => setGAcc(e.target.value)}>
              {!google.some((g) => g.id === gAcc) && <option value={gAcc}>(la cuenta enlazada ya no está conectada)</option>}
              {google.map((g) => <option key={g.id} value={g.id}>{g.email}{g.needsReconnect ? " (falta el permiso del calendario)" : ""}</option>)}
            </Select>
            <span className="mt-1 block text-xs text-slate-500">Si has vuelto a conectar la cuenta en <Link className="underline" to="/settings?tab=contactos">Ajustes › Contactos › Gmail</Link>, elígela aquí y pulsa «Revisar conexión»: no hace falta borrar este calendario.</span>
          </label>
        )}
        <div>
          <span className="label">Calendarios que quieres usar</span>
          {cals.isLoading ? <p className="text-sm text-slate-500">Cargando calendarios…</p> : cals.error ? (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">No se han podido leer los calendarios: {(cals.error as Error).message} Pulsa «Revisar conexión».</p>
          ) : list.length === 0 ? <p className="text-sm text-slate-500">Esta cuenta no tiene calendarios.</p> : (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {list.map((c) => (
                <li key={c.url}>
                  <label className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm">
                    <input type="checkbox" checked={!hiddenNow.includes(c.url)} onChange={() => toggle(c.url)} />
                    <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-1 text-xs text-slate-500">Los que dejes sin marcar no salen al elegir calendario de una cita ni al traer eventos. Las citas que ya estén en ellos se quedan como están.</p>
        </div>
        <div className="flex flex-wrap justify-between gap-2">
          <button type="button" className="glass glass-btn gb" disabled={check.isPending} onClick={() => check.mutate()}>{check.isPending ? "Revisando…" : "Revisar conexión"}</button>
          <div className="flex gap-2">
            <button type="button" className="glass glass-btn gb" onClick={onClose}>Cancelar</button>
            <button className="glass glass-btn gb gb-primary" disabled={save.isPending}>{save.isPending ? "Guardando…" : "Guardar"}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
