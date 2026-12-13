import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { PrivateInPlace, useAutoPrivate } from "./PrivateItems";
import { PrivacySelect } from "./Vault";
import { PrivacyChoice } from "./PrivateItems";
import { useVaultLevel } from "../lib/vault";
import { storePrivate } from "../lib/vaultMove";
import { appointmentSrc } from "../lib/vaultMove";
import { CalendarImportDialog } from "./CalendarImport";
import { OrigenTag } from "./OrigenTag";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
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
import { Select } from "./Select";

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

export function AppointmentDialog({ initial, contact, projectId: preset, quick = false, onClose }: { initial?: Appointment; contact?: Person; projectId?: string; quick?: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const showAlert = useAlert();
  const confirm = useConfirm();
  const vaultLevel = useVaultLevel();
  const { data: accounts = [] } = useCalendarAccounts();
  const cals = useCalendars(accounts);

  const now = new Date();
  const soon = new Date(now); soon.setMinutes(0, 0, 0); soon.setHours(soon.getHours() + 1);
  const s0 = initial ? new Date(initial.startsAt) : soon;
  const e0 = initial ? new Date(initial.endsAt) : new Date(soon.getTime() + 3600_000);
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
  const auto = useAutoPrivate(contact?.id);
  const [priv, setPriv] = useState<0 | 1 | 2>(auto.level);
  useEffect(() => setPriv(auto.level), [auto.level]);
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
      if (!initial && priv > 0) {
        // Privada: se guarda directamente cifrada (sin calendario, sin avisos del móvil, sin archivos)
        const owner = people[0]?.id ?? contact?.id ?? null;
        if (!owner) throw new Error("Para guardarla como privada, elige al menos una persona");
        await storePrivate(owner, { t: "appointment", input: { ...body(), calendar: null, projectId: null, reminderMin: null } }, priv as 1 | 2);
        return null;
      }
      const saved = await (initial ? api.patch<Appointment>(`/appointments/${initial.id}`, body()) : api.post<Appointment>("/appointments", body()));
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
        {!initial && <PrivacyChoice value={priv} onChange={setPriv} autoFocus note="No lleva calendario, avisos del móvil ni archivos." />}
        {initial && <PrivacySelect contactId={contact?.id ?? initial.contacts?.[0]?.id ?? null} src={() => appointmentSrc(initial)} remove={() => api.del(`/appointments/${initial.id}`)} onMoved={onClose} />}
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
          <label className="block">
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
          </label>
        </div>
        {cals.some((g) => g.error) && <p className="text-xs text-amber-700"><Emo e="⚠️" /> No se ha podido leer algún calendario: {cals.find((g) => g.error)?.error}</p>}
        {accounts.length === 0 && <p className="text-xs text-slate-500">Para guardar las citas en tu calendario, añade una cuenta en Ajustes › Sincronización › Calendarios.</p>}
        {initial?.calendar && calChoice?.value !== `${initial.calendar.accountId}|${initial.calendar.url}` && <p className="text-xs text-indigo-700">Al guardar, la cita se moverá de calendario.</p>}
        <p className="text-xs text-slate-500">
          📱 {reminder === null ? "Sin aviso." : `Te avisarán ${appointmentReminderLabel(reminder).toLowerCase()}: ${calChoice ? "en el calendario y, " : ""}en la app de Android, con una notificación (también en el coche).`}
          {people.length > 0 && " Las personas van en la descripción del evento; no se envía ninguna invitación."}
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
          <textarea className="input min-h-20" value={result} onChange={(e) => setResult(e.target.value)} maxLength={10000} placeholder="Cómo fue, qué se acordó… (se queda en Agendario; no va al calendario)" />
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
            <button type="button" className="glass glass-btn gb" onClick={onClose}>Cancelar</button>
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
        {err ? "⚠️" : x.sync === "pending" ? "⏳" : "📆"} {x.calendar.accountName ? `${x.calendar.accountName} · ` : ""}{x.calendar.name || "Calendario"}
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

export function AppointmentRow({ x, showPeople = true, showProject = true, onOpen }: { x: Appointment; showPeople?: boolean; showProject?: boolean; onOpen: () => void }) {
  return (
    <li className="py-2.5">
      <div className="flex items-start gap-3">
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
          <span className="block text-sm font-medium">{x.title}</span>
          <span className="block text-xs text-slate-500"><Emo e="📅" /> {whenText(x)}{x.reminderMin !== null && <> · ⏰ {appointmentReminderLabel(x.reminderMin).toLowerCase()}</>}</span>
          {x.locationText && <span className="block truncate text-xs text-slate-600"><Emo e="📍" /> {x.locationText}</span>}
          {x.notes && <span className="line-clamp-2 whitespace-pre-line text-xs text-slate-500">{x.notes}</span>}
          {x.result && <span className="line-clamp-2 whitespace-pre-line text-xs text-slate-700"><span className="font-medium">Resultado:</span> {x.result}</span>}
        </button>
        <button type="button" className="btn-ghost px-2" onClick={onOpen} aria-label="Editar" title="Editar"><Icon name="edit" /></button>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        {showPeople && x.contacts.map((c) => (
          <Link key={c.id} to={`/contacts/${c.id}`} className="inline-flex items-center gap-1 rounded-full bg-slate-100 py-0.5 pl-0.5 pr-2 text-xs hover:bg-indigo-50">
            <Avatar id={c.id} name={c.displayName} hasPhoto={c.hasPhoto} size={20} version={c.updatedAt} />{c.displayName}
          </Link>
        ))}
        {x.locationText && <MapLinks address={placeAddress(x)} />}
        {x.attachments.length > 0 && <span className="inline-flex items-center gap-1 rounded px-1.5 py-px text-xs text-slate-600 ring-1 ring-slate-200"><Emo e="📎" /> {x.attachments.length}</span>}
        {showProject && <ProjectChip id={x.projectId} />}
        <SyncBadge x={x} />
      </div>
    </li>
  );
}

/** Citas agrupadas por día, en el orden en que llegan. */
function byDay(list: Appointment[]) {
  const m = new Map<string, Appointment[]>();
  for (const x of list) {
    const d = new Date(x.startsAt);
    const key = x.allDay ? fmtDay(d, true) : fmtDay(d, false);
    m.set(key, [...(m.get(key) ?? []), x]);
  }
  return [...m.entries()];
}

/** Dos columnas: próximas (la primera en llegar arriba) y pasadas (la más reciente arriba). */
const SHOWN = 4;

function TwoColumns({ next, old, loading, onOpen, showPeople = true, card }: {
  next: Appointment[]; old: Appointment[]; loading: boolean; onOpen: (x: Appointment) => void; showPeople?: boolean; card: boolean;
}) {
  const [more, setMore] = useState(false);
  const col = (title: string, all: Appointment[], empty: string) => { const list = all.slice(0, SHOWN); return (
    <div className="min-w-0">
      <h3 className="mb-1 text-sm font-semibold text-slate-600">{title} <span className="font-normal text-slate-400">({list.length})</span></h3>
      {loading ? <p className="text-sm text-slate-400">Cargando…</p> : list.length === 0 ? <p className="py-1.5 text-sm text-slate-400">{empty}</p> : (
        <div className={card ? "space-y-3" : "space-y-2"}>
          {byDay(list).map(([day, items]) => (
            <section key={day} className={card ? "card !py-2" : ""}>
              <h4 className="px-1 pt-1 text-xs font-semibold uppercase text-slate-400">{day}</h4>
              <ul className="divide-y divide-slate-100">{items.map((x) => <AppointmentRow key={x.id} x={x} showPeople={showPeople} onOpen={() => onOpen(x)} />)}</ul>
            </section>
          ))}
        </div>
      )}
      {all.length > SHOWN && <button type="button" className="glass glass-btn gb mt-2 w-full" onClick={() => setMore(true)}>Ver más ({all.length - SHOWN} más)</button>}
    </div>
  ); };
  return (
    <>
      <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
        {col("📅 Próximas", next, "Ninguna cita pendiente.")}
        {col("🕘 Pasadas", old, "Todavía no hay citas pasadas.")}
      </div>
      {more && <AppointmentsMore next={next} old={old} showPeople={showPeople} onOpen={(x) => { setMore(false); onOpen(x); }} onClose={() => setMore(false)} />}
    </>
  );
}

// ---------- «Ver más»: calendario y lista con todas las citas ----------

const dayKey = (x: Appointment) => { const d = new Date(x.startsAt); return x.allDay ? utcDay(d) : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

function AppointmentsMore({ next, old, showPeople, onOpen, onClose }: { next: Appointment[]; old: Appointment[]; showPeople: boolean; onOpen: (x: Appointment) => void; onClose: () => void }) {
  const [view, setView] = useState<"cal" | "list">("list");
  const all = useMemo(() => [...old, ...next], [old, next]);
  const nextIds = useMemo(() => new Set(next.map((x) => x.id)), [next]);
  const [from, setFrom] = useState(todayKey());
  const [onlyFuture, setOnlyFuture] = useState(false);
  const [project, setProject] = useState("");
  const { data: projects = [] } = useProjects();
  const usedProjects = projects.filter((p) => all.some((x) => x.projectId === p.id));
  const [month, setMonth] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; });
  const [sel, setSel] = useState<string | null>(null);
  const byKey = useMemo(() => { const m = new Map<string, Appointment[]>(); for (const x of all) m.set(dayKey(x), [...(m.get(dayKey(x)) ?? []), x]); return m; }, [all]);
  const first = new Date(month.y, month.m, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(month.y, month.m + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => i - lead + 1);
  const move = (n: number) => { const d = new Date(month.y, month.m + n, 1); setMonth({ y: d.getFullYear(), m: d.getMonth() }); setSel(null); };
  const selList = sel ? [...(byKey.get(sel) ?? [])].sort((a, b) => a.startsAt.localeCompare(b.startsAt)) : [];
  const list = all
    .filter((x) => dayKey(x) >= from && (!onlyFuture || nextIds.has(x.id)) && (!project || x.projectId === project))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const tab = (v: "cal" | "list", t: string) => <button type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`glass glass-btn gb flex-1 ${view === v ? "gb-primary" : ""}`}>{t}</button>;
  return (
    <Modal title="Todas las citas" size="lg" onClose={onClose}>
      <div className="space-y-3 p-4">
        <div className="flex gap-2">{tab("list", "📋 Lista")}{tab("cal", "📆 Calendario")}</div>
        {view === "cal" ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <button type="button" className="glass glass-btn gb px-3" onClick={() => move(-1)} aria-label="Mes anterior">‹</button>
              <span className="font-medium capitalize">{first.toLocaleDateString("es-ES", { month: "long", year: "numeric" })}</span>
              <button type="button" className="glass glass-btn gb px-3" onClick={() => move(1)} aria-label="Mes siguiente">›</button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-500">{["L", "M", "X", "J", "V", "S", "D"].map((d) => <span key={d}>{d}</span>)}</div>
            <div className="grid grid-cols-7 gap-1">
              {cells.map((n, i) => {
                if (n < 1 || n > days) return <span key={i} />;
                const key = `${month.y}-${pad(month.m + 1)}-${pad(n)}`;
                const xs = byKey.get(key) ?? [];
                const fut = xs.some((x) => nextIds.has(x.id));
                const past = xs.some((x) => !nextIds.has(x.id));
                return (
                  <button key={i} type="button" disabled={!xs.length} onClick={() => setSel(key)} aria-label={`${n}${xs.length ? `, ${xs.length} cita(s)` : ""}`}
                    className={`flex h-12 flex-col items-center justify-center rounded-lg border text-sm ${sel === key ? "border-indigo-600 ring-2 ring-indigo-300" : "border-slate-200"} ${key === todayKey() ? "font-bold" : ""} ${xs.length ? "hover:bg-indigo-50" : "text-slate-400"}`}>
                    <span>{n}</span>
                    {xs.length > 0 && <span className="flex items-center gap-0.5 text-xs leading-none">
                      {fut && <span className="text-indigo-600" title="Futura">●</span>}
                      {past && <span className="text-slate-400" title="Pasada">●</span>}
                      {xs.length > 1 && <span className="text-slate-600">({xs.length})</span>}
                    </span>}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-500"><span className="text-indigo-600">●</span> futuras · <span className="text-slate-400">●</span> pasadas</p>
            {sel && <ul className="divide-y divide-slate-100">{selList.map((x) => <AppointmentRow key={x.id} x={x} showPeople={showPeople} onOpen={() => onOpen(x)} />)}</ul>}
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-2">
              <label className="block"><span className="label">Desde</span><input type="date" className="input" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /></label>
              <button type="button" className="glass glass-btn gb" onClick={() => setFrom(todayKey())}>Hoy</button>
              <button type="button" aria-pressed={onlyFuture} className={`glass glass-btn gb ${onlyFuture ? "gb-primary" : ""}`} onClick={() => setOnlyFuture(!onlyFuture)}>Solo futuras</button>
              <label className="block min-w-40 flex-1"><span className="label">Proyecto</span>
                <Select className="input" value={project} onChange={(e) => setProject(e.target.value)}>
                  <option value="">Todos</option>
                  {usedProjects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
              </label>
            </div>
            {list.length === 0 ? <p className="py-2 text-sm text-slate-400">No hay citas con esos filtros.</p> : (
              <div className="space-y-2">
                {byDay(list).map(([day, items]) => (
                  <section key={day}><h4 className="px-1 text-xs font-semibold uppercase text-slate-400">{day}</h4>
                    <ul className="divide-y divide-slate-100">{items.map((x) => <AppointmentRow key={x.id} x={x} showPeople={showPeople} onOpen={() => onOpen(x)} />)}</ul>
                  </section>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

/** Pestaña «Citas» de la ficha del contacto. */
export function ContactAppointments({ contact }: { contact: Person }) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const next = useAppointments("upcoming", contact.id);
  const old = useAppointments("past", contact.id);
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-sm text-slate-500">Citas con {contact.displayName}</span>
        <button className="glass glass-btn add-btn" onClick={() => setAdding(true)}><Icon name="plus" size={16} /> Añadir cita</button>
      </div>
      <TwoColumns next={next.data ?? []} old={old.data ?? []} loading={next.isLoading || old.isLoading} onOpen={setEditing} card={false} />
      <PrivateInPlace contactId={contact.id} match={(s) => s.t === "appointment"} />
      {adding && <AppointmentDialog contact={contact} onClose={() => setAdding(false)} />}
      {editing && <AppointmentDialog initial={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

/** Pestaña «Citas» de Fechas: todas las citas de todos los contactos, en dos columnas. */
export function AppointmentsView({ openId, onOpened }: { openId?: string | null; onOpened?: () => void }) {
  const [adding, setAdding] = useState(false);
  const [quick, setQuick] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const next = useAppointments("upcoming");
  const old = useAppointments("past");
  const { data: target } = useQuery({ queryKey: ["appointment", openId], queryFn: () => api.get<Appointment>(`/appointments/${openId}`), enabled: !!openId });
  // Abierta desde una notificación del móvil
  useEffect(() => { if (target) { setEditing(target); onOpened?.(); } }, [target, onOpened]);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="section-title mb-0"><Emo e="📅" /> Citas</h2>
        <div className="flex flex-wrap justify-end gap-2">
          <button className="glass glass-btn gb" onClick={() => setQuick(true)}><span aria-hidden="true">⚡</span> Cita rápida</button>
          <button className="glass glass-btn gb gb-primary" onClick={() => setAdding(true)}><Icon name="plus" size={16} /> Nueva cita</button>
        </div>
      </div>
      <AlarmNotice />
      <TwoColumns next={next.data ?? []} old={old.data ?? []} loading={next.isLoading || old.isLoading} onOpen={setEditing} card />
      <PrivateInPlace match={(s) => s.t === "appointment"} />
      {adding && <AppointmentDialog onClose={() => setAdding(false)} />}
      {quick && <AppointmentDialog quick onClose={() => setQuick(false)} />}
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
