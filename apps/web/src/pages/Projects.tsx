import { ErrorText } from "../components/ErrorText";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { interactionKindLabels, type Appointment, type InteractionKind, type Project, type ProjectDetail, type ProjectNote, type ProjectPerson, type RecentNote } from "@agendario/shared";
import { api, postFile, saveBlob } from "../lib/api";
import { useLeaveTo } from "../lib/nav";
import { nativeApi, syncNativeReminders } from "../lib/native";
import { isApp } from "../lib/platform";
import { showToast } from "../lib/toast";
import { AppointmentDialog } from "../components/Appointments";
import { appointmentSlot, hourOf, localDay, Timeline, TimelineAppointment, useTimelineScroll, type TimelineItem } from "../components/Timeline";
import { Avatar } from "../components/Avatar";
import { ContactMultiPicker } from "../components/ContactMultiPicker";
import { Modal, useAlert, useConfirm } from "../components/Dialogs";
import { Icon, Emo, type IconName } from "../components/Icon";
import { localInput } from "../components/Interactions";
import { ProjectMark, useProjects } from "../components/ProjectLinks";
import { ReminderDialog, ReminderRow } from "../components/Reminders";
import { EmojiPicker } from "../components/EmojiPicker";
import { ColorPicker } from "../components/Tags";
import { toBase64 } from "../components/ShareContact";
import { ProjectCall } from "./ProjectCall";

const date = (iso: string) => new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
const dateTime = (iso: string) => new Date(iso).toLocaleString("es-ES", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const norm = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const matches = (q: string, ...texts: (string | null | undefined)[]) => norm(texts.filter(Boolean).join(" ")).includes(norm(q.trim()));

const ClosedBadge = () => <span className="shrink-0 rounded bg-slate-100 px-1.5 py-px text-xs font-medium text-slate-600 ring-1 ring-slate-200">Cerrado</span>;

// ---------- Lista ----------

function ProjectCard({ p }: { p: Project }) {
  const info = [
    p.entries ? `${p.entries} ${p.entries === 1 ? "anotación" : "anotaciones"}` : "Sin anotaciones",
    p.lastAt ? `última el ${date(p.lastAt)}` : "",
  ].filter(Boolean).join(" · ");
  return (
    <li>
      <Link to={`/projects/${p.id}`} className="card block hover:ring-1 hover:ring-indigo-300">
        <div className="flex items-center gap-2">
          <ProjectMark p={p} size={32} />
          <span className="min-w-0 flex-1 truncate font-semibold text-slate-900">{p.name}</span>
          {p.closedAt && <ClosedBadge />}
          {p.pending > 0 && <span className="shrink-0 rounded bg-amber-50 px-1.5 py-px text-xs font-medium text-amber-800 ring-1 ring-amber-200">{p.pending} {p.pending === 1 ? "pendiente" : "pendientes"}</span>}
        </div>
        {p.description && <p className="mt-0.5 line-clamp-2 text-sm text-slate-600">{p.description}</p>}
        <div className="mt-2 flex items-center gap-2">
          {p.participants.length > 0 && (
            <span className="flex shrink-0 -space-x-2">
              {p.participants.slice(0, 5).map((x) => <Avatar key={x.id} id={x.id} name={x.displayName} hasPhoto={x.hasPhoto} size={24} version={x.updatedAt} />)}
            </span>
          )}
          {p.participants.length > 5 && <span className="text-xs text-slate-500">+{p.participants.length - 5}</span>}
          <span className="min-w-0 truncate text-xs text-slate-500">{info}</span>
        </div>
      </Link>
    </li>
  );
}

export function ProjectsPage() {
  const { data, isLoading, error } = useProjects();
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const nav = useNavigate();
  const list = (data ?? []).filter((p) => !q.trim() || matches(q, p.name, p.description, ...p.participants.map((x) => x.displayName)));
  const open = list.filter((p) => !p.closedAt);
  const closed = list.filter((p) => p.closedAt);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h1 className="page-title text-lg font-semibold"><Emo e="🗂️" /> Proyectos</h1>
        <button type="button" className="glass glass-btn gb gb-primary ml-auto" onClick={() => setAdding(true)}><Icon name="plus" size={16} /> Nuevo proyecto</button>
      </div>
      {(data?.length ?? 0) > 0 && <input className="input" type="search" placeholder="Buscar por nombre, descripción o participante…" value={q} onChange={(e) => setQ(e.target.value)} />}
      {isLoading && <p className="text-slate-500">Cargando…</p>}
      {error && <ErrorText className="text-red-600">{(error as Error).message}</ErrorText>}
      {data && data.length === 0 && (
        <div className="card text-sm text-slate-500">
          Un proyecto es una bitácora para seguir un asunto: reúne las citas, llamadas y notas que tienen que ver con él, y las personas que participan. Crea el primero con «Nuevo proyecto».
        </div>
      )}
      {!!data?.length && !list.length && <p className="text-sm text-slate-500">Ningún proyecto coincide.</p>}
      <ul className="space-y-2">{open.map((p) => <ProjectCard key={p.id} p={p} />)}</ul>
      {closed.length > 0 && (
        <>
          <h2 className="px-1 pt-2 text-xs font-bold uppercase tracking-wide text-slate-400">Cerrados ({closed.length})</h2>
          <ul className="space-y-2">{closed.map((p) => <ProjectCard key={p.id} p={p} />)}</ul>
        </>
      )}
      {adding && <ProjectDialog onClose={() => setAdding(false)} onSaved={(p) => { setAdding(false); void nav(`/projects/${p.id}`); }} />}
    </div>
  );
}

// ---------- Crear y editar ----------

const person = (x: ProjectPerson): ProjectPerson => ({ id: x.id, displayName: x.displayName, hasPhoto: x.hasPhoto, updatedAt: x.updatedAt });

function ProjectDialog({ initial, onClose, onSaved }: { initial?: Project; onClose: () => void; onSaved: (p: ProjectDetail) => void }) {
  const qc = useQueryClient();
  const showAlert = useAlert();
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [color, setColor] = useState(initial?.color ?? null);
  const [emoji, setEmoji] = useState(initial?.emoji ?? "");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [people, setPeople] = useState<ProjectPerson[]>([]);
  const [picking, setPicking] = useState(false);
  const save = useMutation({
    mutationFn: () => {
      const base = { name: name.trim(), description: description.trim(), color, emoji: emoji || null };
      return initial
        ? api.patch<ProjectDetail>(`/projects/${initial.id}`, base)
        : api.post<ProjectDetail>("/projects", { ...base, contactIds: people.map((p) => p.id) });
    },
    onSuccess: (p) => {
      qc.setQueryData(["project", p.id], p);
      qc.invalidateQueries({ queryKey: ["projects"] });
      onSaved(p);
    },
    onError: (e) => showAlert("No se ha podido guardar", (e as Error).message),
  });
  return (
    <Modal title={initial ? "Editar proyecto" : "Nuevo proyecto"} onClose={onClose} size="md">
      <form className="space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); if (name.trim()) save.mutate(); }}>
        <label className="block">
          <span className="label">Nombre</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus required />
        </label>
        <label className="block">
          <span className="label">Descripción (opcional)</span>
          <textarea className="input min-h-20" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />
        </label>
        <div>
          <span className="label">Emoji y color (opcionales)</span>
          <div className="mb-2 flex items-center gap-2">
            <ProjectMark p={{ color, emoji: emoji || null }} size={40} />
            <button type="button" className="glass glass-btn gb" aria-expanded={emojiOpen} onClick={() => setEmojiOpen(!emojiOpen)}>{emoji ? "Cambiar emoji" : "Elegir emoji"}</button>
            {(color || emoji) && <button type="button" className="ml-auto py-1 text-xs text-slate-500 hover:underline" onClick={() => { setColor(null); setEmoji(""); setEmojiOpen(false); }}>Quitar</button>}
          </div>
          {emojiOpen && (
            <div className="mb-2" onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}>
              <EmojiPicker value={emoji} onPick={(x) => { setEmoji(x); setEmojiOpen(false); }} onClear={() => { setEmoji(""); setEmojiOpen(false); }} />
            </div>
          )}
          <ColorPicker value={color} onChange={setColor} large />
        </div>
        {!initial && (
          <div>
            <span className="label">Participantes</span>
            <div className="flex flex-wrap items-center gap-2">
              {people.map((p) => (
                <span key={p.id} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 py-1 pl-1 pr-1.5 text-sm">
                  <Avatar id={p.id} name={p.displayName} hasPhoto={p.hasPhoto} size={24} version={p.updatedAt} />{p.displayName}
                  <button type="button" className="flex h-6 w-6 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200" onClick={() => setPeople(people.filter((x) => x.id !== p.id))} aria-label={`Quitar a ${p.displayName}`}>✕</button>
                </span>
              ))}
              <button type="button" className="rounded-full border border-dashed border-slate-300 px-3 py-1.5 text-sm text-indigo-700 hover:bg-indigo-50" onClick={() => setPicking(true)}>+ Añadir persona</button>
            </div>
            {picking && <ContactMultiPicker title="¿Quién participa?" already={people.map((p) => p.id)} confirmText="Añadir participantes seleccionados" onClose={() => setPicking(false)} onConfirm={(chosen) => { setPeople((l) => [...l, ...chosen.filter((x) => !l.some((p) => p.id === x.id)).map(person)]); setPicking(false); }} />}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="glass glass-btn gb" onClick={onClose}>Cancelar</button>
          <button className="glass glass-btn gb gb-primary" disabled={!name.trim() || save.isPending}>{save.isPending ? "Guardando…" : "Guardar"}</button>
        </div>
      </form>
    </Modal>
  );
}

// ---------- Nota suelta ----------

function NoteDialog({ projectId, initial, onClose, onSaved }: { projectId: string; initial?: ProjectNote; onClose: () => void; onSaved: () => void }) {
  const showAlert = useAlert();
  const [text, setText] = useState(initial?.text ?? "");
  const [at, setAt] = useState(localInput(initial ? new Date(initial.occurredAt) : new Date()));
  const save = useMutation({
    mutationFn: () => {
      const body = { text: text.trim(), occurredAt: new Date(at).toISOString() };
      return initial ? api.patch(`/project-notes/${initial.id}`, body) : api.post(`/projects/${projectId}/notes`, body);
    },
    onSuccess: () => { onSaved(); onClose(); },
    onError: (e) => showAlert("No se ha podido guardar", (e as Error).message),
  });
  const valid = !!text.trim() && !!at;
  return (
    <Modal title={initial ? "Editar nota" : "Nota del proyecto"} onClose={onClose} size="md">
      <form className="space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); if (valid) save.mutate(); }}>
        <input className="input" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} required aria-label="Fecha y hora" />
        <textarea className="input min-h-32" value={text} onChange={(e) => setText(e.target.value)} maxLength={20000} autoFocus placeholder="Qué ha pasado, qué se ha decidido…" aria-label="Nota" />
        <div className="flex justify-end gap-2">
          <button type="button" className="glass glass-btn gb" onClick={onClose}>Cancelar</button>
          <button className="glass glass-btn gb gb-primary" disabled={!valid || save.isPending}>{save.isPending ? "Guardando…" : "Guardar"}</button>
        </div>
      </form>
    </Modal>
  );
}

// ---------- Ficha del proyecto ----------

/** Icono de cada tipo en la bitácora (sigue el estilo elegido: minimalista o colorido). */
const kindIcon: Record<InteractionKind, IconName> = { call_out: "phone", call_in: "phone", call_missed: "phone", meeting: "handshake", message: "chat", note: "note" };

type Entry =
  | { type: "cita"; at: string; x: Appointment }
  | { type: "apunte"; at: string; x: RecentNote }
  | { type: "nota"; at: string; x: ProjectNote };

export function ProjectDetailPage() {
  const { id } = useParams() as { id: string };
  const qc = useQueryClient();
  const confirm = useConfirm();
  const showAlert = useAlert();
  const leaveTo = useLeaveTo();
  const { data: p, isLoading, error } = useQuery({ queryKey: ["project", id], queryFn: () => api.get<ProjectDetail>(`/projects/${id}`) });
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [reminder, setReminder] = useState(false);
  const [note, setNote] = useState<ProjectNote | "new" | null>(null);
  const [appt, setAppt] = useState<Appointment | "new" | null>(null);
  const [q, setQ] = useState("");
  const scroll = useTimelineScroll(!!p);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["project", id] });
    qc.invalidateQueries({ queryKey: ["projects"] });
  };
  const fail = (title: string) => (e: unknown) => void showAlert(title, (e as Error).message);
  const addPeople = useMutation({ mutationFn: (contactIds: string[]) => api.post(`/projects/${id}/contacts`, { contactIds }), onSuccess: refresh, onError: fail("No se ha podido añadir") });
  const removePerson = useMutation({ mutationFn: (contactId: string) => api.del(`/projects/${id}/contacts/${contactId}`), onSuccess: refresh, onError: fail("No se ha podido quitar") });
  const close = useMutation({ mutationFn: (closed: boolean) => api.patch(`/projects/${id}`, { closed }), onSuccess: refresh, onError: fail("No se ha podido cambiar") });
  const removeNote = useMutation({ mutationFn: (noteId: string) => api.del(`/project-notes/${noteId}`), onSuccess: refresh, onError: fail("No se ha podido borrar") });
  const remove = useMutation({
    mutationFn: () => api.del(`/projects/${id}`),
    onSuccess: () => {
      qc.removeQueries({ queryKey: ["project", id] });
      for (const key of ["projects", "appointments", "reminders", "contact", "recent-notes"]) qc.invalidateQueries({ queryKey: [key] });
      void syncNativeReminders();
      leaveTo("/projects");
    },
    onError: fail("No se ha podido borrar"),
  });
  const pdf = useMutation({
    mutationFn: async () => {
      const f = await postFile(`/projects/${id}/pdf`, {}, "proyecto.pdf");
      if (isApp && nativeApi.shareContent) return nativeApi.shareContent({ data: await toBase64(f.blob), name: f.name, mime: "application/pdf" });
      saveBlob(f.blob, f.name);
      showToast(`Descargado: ${f.name}`, { ms: 3500 });
    },
    onError: fail("No se ha podido crear el PDF"),
  });

  if (isLoading) return <p className="p-4 text-slate-500">Cargando…</p>;
  if (error || !p) return <p className="p-4 text-red-700">No se ha encontrado el proyecto.</p>;

  const open = p.reminders.filter((r) => !r.doneAt);
  const now = Date.now();
  const entries: Entry[] = [
    ...p.appointments.map((x): Entry => ({ type: "cita", at: x.startsAt, x })),
    ...p.interactions.map((x): Entry => ({ type: "apunte", at: x.occurredAt, x })),
    ...p.notes.map((x): Entry => ({ type: "nota", at: x.occurredAt, x })),
  ];
  const shown = entries.filter((e) => {
    if (!q.trim()) return true;
    if (e.type === "cita") return matches(q, e.x.title, e.x.notes, e.x.result, e.x.locationText, ...e.x.contacts.map((c) => c.displayName));
    if (e.type === "apunte") return matches(q, e.x.notes, e.x.contactName);
    return matches(q, e.x.text);
  });
  const items: TimelineItem[] = shown.map((e): TimelineItem => {
    const d = new Date(e.at);
    if (e.type === "cita") {
      // Una cita sigue siendo «la que viene» hasta que termina
      const upcoming = new Date(e.x.endsAt).getTime() > now;
      return {
        key: `cita-${e.x.id}`, icon: { name: "calendar", label: "Cita" }, ...appointmentSlot(e.x), upcoming,
        node: <TimelineAppointment x={e.x} upcoming={upcoming} showProject={false} onOpen={() => setAppt(e.x)} />,
      };
    }
    const base = { at: d.getTime(), day: localDay(d), time: hourOf(d), upcoming: d.getTime() > now };
    if (e.type === "apunte") {
      return {
        ...base, key: `apunte-${e.x.id}`, icon: { name: kindIcon[e.x.kind], label: interactionKindLabels[e.x.kind] },
        node: <ProjectCall n={e.x} onChanged={() => { refresh(); qc.invalidateQueries({ queryKey: ["contact", e.x.contactId] }); qc.invalidateQueries({ queryKey: ["recent-notes"] }); }} />,
      };
    }
    return {
      ...base, key: `nota-${e.x.id}`, icon: { name: "note", label: "Nota" },
      node: (
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Nota</div>
          <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-800">{e.x.text}</p>
          <div className="mt-1 flex gap-4 text-xs">
            <button type="button" className="py-1 text-slate-500 hover:underline" onClick={() => setNote(e.x)}>Editar</button>
            <button type="button" className="py-1 text-red-600 hover:underline" onClick={async () => {
              if (await confirm({ title: "¿Borrar esta nota?", confirmText: "Borrar", danger: true })) removeNote.mutate(e.x.id);
            }}>Borrar</button>
          </div>
        </div>
      ),
    };
  });

  return (
    <div className="space-y-3">
      <section className="card">
        <div className="flex items-start gap-3">
          {(p.color || p.emoji) && <ProjectMark p={p} size={44} />}
          <h1 className="min-w-0 flex-1 text-xl font-bold text-slate-900">{p.name}</h1>
          {p.closedAt && <ClosedBadge />}
        </div>
        {p.description && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{p.description}</p>}
        <p className="mt-1 text-xs text-slate-500">Creado el {date(p.createdAt)}{p.closedAt && ` · cerrado el ${date(p.closedAt)}`}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="glass glass-btn gb" onClick={() => setEditing(true)}><Icon name="edit" size={16} /> Editar</button>
          <button type="button" className="glass glass-btn gb" disabled={close.isPending} onClick={() => close.mutate(!p.closedAt)}>
            <Icon name={p.closedAt ? "restore" : "done"} size={16} /> {p.closedAt ? "Reabrir" : "Cerrar proyecto"}
          </button>
          <button type="button" className="glass glass-btn gb" disabled={pdf.isPending} onClick={() => pdf.mutate()}><Icon name="file" size={16} /> {pdf.isPending ? "Preparando…" : "PDF"}</button>
          <button type="button" className="glass glass-btn gb gb-danger ml-auto" onClick={async () => {
            if (await confirm({ title: "¿Borrar el proyecto?", message: "Se borran el proyecto y sus notas sueltas. Las citas, llamadas y avisos se conservan, sin proyecto.", confirmText: "Borrar", danger: true })) remove.mutate();
          }}><Icon name="trash" size={16} /> Borrar</button>
        </div>
      </section>

      <section className="card">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="section-title mb-0">Participantes</h2>
          <button type="button" className="glass glass-btn add-btn" onClick={() => setPicking(true)}><Icon name="plus" size={16} /> Añadir persona</button>
        </div>
        {p.participants.length === 0 ? <p className="text-sm text-slate-500">Todavía no hay nadie.</p> : (
          <div className="flex flex-wrap gap-2">
            {p.participants.map((x) => (
              <span key={x.id} className="inline-flex items-center gap-1 rounded-full bg-slate-100 py-1 pl-1 pr-1 text-sm">
                <Link to={`/contacts/${x.id}`} className="inline-flex items-center gap-1.5 hover:underline">
                  <Avatar id={x.id} name={x.displayName} hasPhoto={x.hasPhoto} size={26} version={x.updatedAt} />{x.displayName}
                </Link>
                <button type="button" className="flex h-6 w-6 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200" aria-label={`Quitar a ${x.displayName} del proyecto`} onClick={async () => {
                  if (await confirm({ title: "¿Quitar del proyecto?", message: `${x.displayName} dejará de figurar como participante. Lo anotado se queda.`, confirmText: "Quitar", danger: true })) removePerson.mutate(x.id);
                }}>✕</button>
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <div className="flex items-center justify-between gap-2">
          <h2 className="section-title mb-0">Pendientes</h2>
          <button type="button" className="glass glass-btn add-btn" onClick={() => setReminder(true)}><Icon name="plus" size={16} /> Nuevo aviso</button>
        </div>
        {open.length === 0 ? <p className="mt-2 text-sm text-slate-500">Nada pendiente.</p> : (
          <ul className="divide-y divide-slate-100">{open.map((r) => <ReminderRow key={r.id} r={r} showProject={false} />)}</ul>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <h2 className="section-title mb-0 mr-auto">Bitácora</h2>
        {entries.length > 0 && <button type="button" className="glass glass-btn add-btn" onClick={scroll.goHoy} title="Ir a hoy">Hoy</button>}
        <button type="button" className="glass glass-btn add-btn" onClick={() => setNote("new")}><Icon name="plus" size={16} /> Nota</button>
        <button type="button" className="glass glass-btn add-btn" onClick={() => setAppt("new")}><Icon name="plus" size={16} /> Cita</button>
      </div>
      {entries.length > 6 && <input className="input" type="search" placeholder="Buscar en la bitácora…" value={q} onChange={(e) => setQ(e.target.value)} />}
      {entries.length === 0 && (
        <div className="card text-sm text-slate-500">
          Aún no hay nada anotado. Añade una nota o una cita desde aquí. Las llamadas y apuntes de una persona se enlazan eligiendo el proyecto al escribirlos.
        </div>
      )}
      {entries.length > 0 && shown.length === 0 && <p className="text-sm text-slate-500">Nada coincide.</p>}
      {shown.length > 0 && <div className="card !pr-3"><Timeline items={items} scroll={scroll} /></div>}

      {editing && <ProjectDialog initial={p} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} />}
      {picking && <ContactMultiPicker title="¿Quién participa?" already={p.participants.map((x) => x.id)} confirmText="Añadir participantes seleccionados" onClose={() => setPicking(false)} onConfirm={(chosen) => { setPicking(false); addPeople.mutate(chosen.map((x) => x.id)); }} />}
      {reminder && <ReminderDialog projectId={p.id} onClose={() => { setReminder(false); refresh(); }} />}
      {note && <NoteDialog projectId={p.id} initial={note === "new" ? undefined : note} onClose={() => setNote(null)} onSaved={refresh} />}
      {appt && <AppointmentDialog initial={appt === "new" ? undefined : appt} projectId={p.id} onClose={() => { setAppt(null); refresh(); }} />}
    </div>
  );
}
