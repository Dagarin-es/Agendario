import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router";
import { interactionKindLabels, type Appointment, type ContactDetail, type Interaction, type InteractionKind } from "@agendario/shared";
import { api } from "../lib/api";
import { isApp } from "../lib/platform";
import { fmtDuration } from "../lib/duration";
import { messageLink, telLink } from "../lib/links";
import { messagingApps, messagingAppLabels } from "@agendario/shared";
import { ComposeMessageDialog } from "./ComposeMessage";
import { resolveDefaults, useUserPrefs } from "./QuickActions";
import { useListSwipe } from "../lib/swipePrefs";
import { AppointmentDialog, useAppointments, whenText } from "./Appointments";
import { Avatar } from "./Avatar";
import { AttachmentList } from "./Attachments";
import { Chevron } from "./Chevron";
import { useConfirm } from "./Dialogs";
import { Icon, type IconName } from "./Icon";
import { emptyDraft, InteractionForm, localInput, type Draft, type InteractionPrefill } from "./Interactions";
import { ProjectChip, useProjects } from "./ProjectLinks";
import { Select } from "./Select";
import { ScrollRow } from "./ScrollRow";
import { SwipeRow } from "./SwipeRow";
import { thumbs } from "./Thumb";
import { PrivacyMark } from "./Vault";
import { openMenu } from "../lib/nativeDialogs";

/** Menú «Añadir»: qué, icono de la web, texto e icono de Apple. */
const addOptions = [["cita", "calendar", "Nueva cita", "calendar"], ["mensaje", "chat", "Escribir mensaje", "message"], ["llamada", "phone", "Anotar llamada", "phone"], ["apunte", "note", "Nuevo apunte", "square.and.pencil"]] as const;

/**
 * Línea de tiempo de la ficha (3.0.0-beta.15): citas, llamadas y apuntes del contacto en un solo sitio,
 * con «PRÓXIMAS» arriba y «ANTERIORES» debajo. Sustituye a las pestañas «Llamadas y apuntes» y «Citas».
 */

type Filter = "todo" | "citas" | "llamadas" | "apuntes";
type Entry = { id: string; at: Date; key: string; up: boolean; group: Exclude<Filter, "todo">; cita?: Appointment; it?: Interaction };

const pad = (n: number) => String(n).padStart(2, "0");
const localKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmtTime = (d: Date) => d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
const groupOf = (k: InteractionKind): "llamadas" | "apuntes" => (k.startsWith("call") ? "llamadas" : "apuntes");

/** Etiqueta de cada tipo: texto corto, icono y colores (claro y oscuro los ajusta dark.css). */
const kindChip: Record<InteractionKind, { text: string; icon: IconName; cls: string }> = {
  call_out: { text: "Llamada saliente", icon: "phone", cls: "bg-green-100 text-green-800" },
  call_in: { text: "Llamada entrante", icon: "phone", cls: "bg-green-100 text-green-800" },
  call_missed: { text: "Perdida", icon: "phone", cls: "bg-red-100 text-red-800" },
  meeting: { text: "Reunión", icon: "handshake", cls: "bg-sky-100 text-sky-800" },
  message: { text: "Mensaje", icon: "chat", cls: "bg-sky-100 text-sky-800" },
  note: { text: "Apunte", icon: "note", cls: "bg-amber-100 text-amber-800" },
};
const TypeChip = ({ text, icon, cls }: { text: string; icon: IconName; cls: string }) => (
  <span className={`inline-flex h-6 items-center gap-1 rounded-lg px-2 text-[11px] font-bold uppercase tracking-wide ${cls}`}><Icon name={icon} size={13} />{text}</span>
);

/** Sello de fecha: día de la semana, número y mes. */
function DateTile({ k, up }: { k: string; up: boolean }) {
  const [y, m, d] = k.split("-").map(Number);
  const date = new Date(y!, m! - 1, d!);
  return (
    <div className={`flex h-[4.5rem] w-14 shrink-0 flex-col items-center justify-center rounded-2xl ${up ? "border-2 border-indigo-600 bg-white" : "border border-slate-200 bg-slate-50"}`}>
      <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{date.toLocaleDateString("es-ES", { weekday: "short" }).replace(".", "")}</span>
      <span className="text-2xl font-extrabold leading-none">{d}</span>
      <span className="text-[11px] font-medium text-slate-500">{date.toLocaleDateString("es-ES", { month: "short" }).replace(".", "")}</span>
    </div>
  );
}

export function ContactTimeline({ c, open, setOpen, prefill, onPrefillUsed, openId }: {
  c: ContactDetail; open: boolean; setOpen: (v: boolean) => void; prefill?: InteractionPrefill | null; onPrefillUsed?: () => void; openId?: string | null;
}) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const nav = useNavigate();
  const swipeProps = useListSwipe("llamadas");
  const nextCitas = useAppointments("upcoming", c.id);
  const pastCitas = useAppointments("past", c.id);
  const [filter, setFilter] = useState<Filter>("todo");
  const [proj, setProj] = useState("");
  const { data: projects = [] } = useProjects();
  const [adding, setAdding] = useState<Draft | null>(null);
  const [editing, setEditing] = useState<string | null>(openId ?? null);
  const [citaDialog, setCitaDialog] = useState<Appointment | "new" | null>(null);
  const [composing, setComposing] = useState(false);
  const { data: userPrefs } = useUserPrefs();
  const [menu, setMenu] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const [menuPos, setMenuPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const hoyRef = useRef<HTMLDivElement>(null);
  const placed = useRef(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["contact", c.id] });
  const remove = useMutation({ mutationFn: (id: string) => api.del(`/interactions/${id}`), onSuccess: refresh });

  // Desde el aviso «¿Apuntar la llamada?» llega una llamada ya rellenada
  useEffect(() => {
    if (prefill) { setOpen(true); setAdding(emptyDraft(prefill)); onPrefillUsed?.(); }
  }, [prefill, onPrefillUsed, setOpen]);
  useEffect(() => { if (openId) { setOpen(true); setEditing(openId); } }, [openId, setOpen]);
  // El menú «Añadir» sale en <body> (position: fixed) para que la tarjeta de la ficha no lo recorte;
  // se alinea con el borde derecho del botón y se abre hacia arriba si abajo no cabe (barra inferior ≈ 96 px).
  useEffect(() => {
    if (!menu || !menuBtn.current) { setMenuPos(null); return; }
    const place = () => {
      const r = menuBtn.current!.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      const left = Math.max(8, Math.min(r.right - 224, vw - 232));
      if (window.innerHeight - r.bottom - 96 >= 160) setMenuPos({ left, top: r.bottom + 6 });
      else setMenuPos({ left, bottom: window.innerHeight - r.top + 6 });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [menu]);

  const entries = useMemo(() => {
    const now = Date.now();
    const nextIds = new Set((nextCitas.data ?? []).map((x) => x.id));
    const out: Entry[] = [];
    for (const x of [...(nextCitas.data ?? []), ...(pastCitas.data ?? [])]) {
      const at = new Date(x.startsAt);
      out.push({ id: `a-${x.id}`, at, key: x.allDay ? x.startsAt.slice(0, 10) : localKey(at), up: nextIds.has(x.id), group: "citas", cita: x });
    }
    for (const it of c.interactions as Interaction[]) {
      const at = new Date(it.occurredAt);
      out.push({ id: `i-${it.id}`, at, key: localKey(at), up: at.getTime() > now, group: groupOf(it.kind), it });
    }
    return out;
  }, [nextCitas.data, pastCitas.data, c.interactions]);

  const counts = { todo: entries.length, citas: entries.filter((e) => e.group === "citas").length, llamadas: entries.filter((e) => e.group === "llamadas").length, apuntes: entries.filter((e) => e.group === "apuntes").length };
  const projOf = (e: Entry) => e.cita?.projectId ?? e.it?.projectId ?? null;
  const usedProjects = projects.filter((pr) => entries.some((e) => projOf(e) === pr.id));
  const shown = entries.filter((e) => (filter === "todo" || e.group === filter) && (!proj || projOf(e) === proj));
  const goHoy = () => { const box = scrollRef.current, hoy = hoyRef.current; if (box && hoy) box.scrollTo({ top: Math.max(0, hoy.offsetTop - box.offsetTop - 8), behavior: "smooth" }); };
  const upcoming = shown.filter((e) => e.up).sort((a, b) => a.at.getTime() - b.at.getTime());
  // Las pasadas van delante (la más antigua arriba, la más reciente justo antes de «Hoy»)
  const past = shown.filter((e) => !e.up).sort((a, b) => a.at.getTime() - b.at.getTime());

  // Al abrir (o cambiar de filtro) el recuadro se coloca en la línea «Hoy»: lo pasado queda por encima
  useEffect(() => { placed.current = false; }, [open, filter, proj]);
  useLayoutEffect(() => {
    if (!open || placed.current) return;
    const box = scrollRef.current, hoy = hoyRef.current;
    if (!box || !hoy) return;
    box.scrollTop = Math.max(0, hoy.offsetTop - box.offsetTop - 8);
    if (nextCitas.isSuccess && pastCitas.isSuccess) placed.current = true;
  });

  const callSwipe = (it: Interaction) => {
    const number = it.channel.replace(/[^\d+*#]/g, "").length >= 3 ? it.channel : c.phones[0]?.value;
    const p = swipeProps(
      number ? { label: "Llamar", icon: "phone", color: "#047857", run: () => { window.location.href = telLink(number); } } : undefined,
      { label: "Anotar", icon: "note", color: "#4338ca", run: () => nav(`/contacts/${c.id}/llamada/${it.id}`) },
    );
    return { ...p, enabled: p.enabled && it.kind.startsWith("call") };
  };

  // Un mensaje enviado por una app de chat: enlace para abrir esa conversación con el teléfono que se usa por defecto
  const openChat = (it: Interaction): string | null => {
    if (it.kind !== "message") return null;
    const app = messagingApps.find((a) => messagingAppLabels[a] === it.channel);
    const phone = resolveDefaults(c, c.prefs, userPrefs).messagePhone;
    return app && phone ? messageLink(app, phone.value, userPrefs?.countryCode ?? "34") : null;
  };

  const person = { id: c.id, displayName: c.displayName, hasPhoto: c.hasPhoto, updatedAt: c.updatedAt };
  const add = (what: "cita" | "mensaje" | "llamada" | "apunte") => {
    setMenu(false); setOpen(true);
    if (what === "cita") setCitaDialog("new");
    else if (what === "mensaje") setComposing(true);
    else setAdding(emptyDraft({ kind: what === "llamada" ? "call_out" : "note", channel: what === "llamada" ? c.phones[0]?.value : undefined }));
  };

  const card = (e: Entry) => {
    if (e.cita) {
      const x = e.cita;
      const s = new Date(x.startsAt);
      const others = x.contacts.filter((p) => p.id !== c.id);
      return (
        <div key={e.id} className={`rounded-2xl bg-white p-3 ${e.up ? "ring-2 ring-indigo-200 shadow-md" : "ring-1 ring-slate-200"}`}>
          <div className="flex items-center gap-2">
            <TypeChip text="Cita" icon="calendar" cls="bg-indigo-100 text-indigo-800" />
            <span className="text-sm font-semibold text-slate-600 tabular-nums">{x.allDay ? "Todo el día" : `${fmtTime(s)} – ${fmtTime(new Date(x.endsAt))}`}</span>
            <span className="flex-1" />
            <button type="button" className="btn-ghost h-9 px-2" onClick={() => setCitaDialog(x)} aria-label="Editar la cita" title="Editar"><Icon name="edit" /></button>
          </div>
          <button type="button" className="mt-1 block w-full text-left" onClick={() => setCitaDialog(x)}>
            <span className="block text-[17px] font-bold leading-snug">{x.title} <PrivacyMark level={x.privateLevel} />{x.thumb && <span className="relative -top-0.5 ml-1.5 inline-flex h-5 w-5 items-center justify-center align-middle leading-none"><Icon name={thumbs[x.thumb].icon} size={16} label={thumbs[x.thumb].label} /></span>}</span>
            {x.locationText && <span className="mt-0.5 block text-sm text-slate-600"><Icon name="map" size={14} /> {x.locationText}</span>}
            {x.notes && <span className="line-clamp-2 whitespace-pre-line text-sm text-slate-500">{x.notes}</span>}
            {x.result && <span className="line-clamp-2 whitespace-pre-line text-sm text-slate-700"><span className="font-medium">Resultado:</span> {x.result}</span>}
          </button>
          {(others.length > 0 || x.projectId) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {others.map((p) => (
                <Link key={p.id} to={`/contacts/${p.id}`} className="inline-flex items-center gap-1 rounded-full bg-slate-100 py-0.5 pl-0.5 pr-2 text-xs hover:bg-indigo-50">
                  <Avatar id={p.id} name={p.displayName} hasPhoto={p.hasPhoto} size={20} version={p.updatedAt} />{p.displayName}
                </Link>
              ))}
              <ProjectChip id={x.projectId} />
            </div>
          )}
          {(x.allDay || s.toDateString() !== new Date(x.endsAt).toDateString()) && <p className="mt-1 text-xs text-slate-500">{whenText(x)}</p>}
        </div>
      );
    }
    const it = e.it!;
    if (editing === it.id) {
      return (
        <div key={e.id}>
          <InteractionForm c={c} editing={it.id}
            initial={{ kind: it.kind, at: localInput(new Date(it.occurredAt)), durationMin: it.durationMin != null ? String(it.durationMin) : "", channel: it.channel, notes: it.notes, projectId: it.projectId }}
            attachments={it.attachments} privateLevel={it.privateLevel} onAttachmentsChanged={refresh}
            onCancel={() => setEditing(null)} onDone={() => { setEditing(null); refresh(); }} />
        </div>
      );
    }
    const ch = kindChip[it.kind];
    return (
      <div key={e.id} className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
        <SwipeRow {...callSwipe(it)}>
          <div className="flex flex-wrap items-center gap-2">
            <TypeChip {...ch} />
            <span className="text-sm font-semibold text-slate-600 tabular-nums">{fmtTime(e.at)}{it.durationMin != null && ` · ${fmtDuration(it.durationMin)}`}</span>
            {it.channel && <span className="truncate text-sm text-slate-500">{it.channel}</span>}
            <PrivacyMark level={it.privateLevel} />
            {c.reminders?.some((r) => r.interactionId === it.id) && <span className="text-indigo-700" title="Tiene un aviso"><Icon name="alarm" size={13} /></span>}
            {it.attachments?.length > 0 && <span className="text-sm text-slate-500" title={`${it.attachments.length} adjunto(s)`}><Icon name="attach" size={13} />{it.attachments.length > 1 ? it.attachments.length : ""}</span>}
          </div>
          {openChat(it) && <div className="mt-1"><a className="text-sm font-medium text-indigo-700 hover:underline" href={openChat(it)!} {...(isApp ? {} : { target: "_blank", rel: "noreferrer" })}><Icon name="chat" size={14} /> Abrir el chat</a></div>}
          {it.notes ? <p className="mt-1 whitespace-pre-wrap text-[15px] text-slate-800">{it.notes}</p> : it.kind === "call_missed" ? <p className="mt-1 text-sm text-slate-500">Sin respuesta.</p> : null}
          {it.projectId && <div className="mt-1"><ProjectChip id={it.projectId} /></div>}
          <AttachmentList items={it.attachments ?? []} onChanged={refresh} canDelete={false} compact />
          <div className="mt-1 flex gap-4 text-sm">
            <button className="font-medium text-indigo-700 hover:underline" onClick={() => setEditing(it.id)}>{!it.notes && it.kind.startsWith("call") ? "Añadir apunte" : "Editar"}</button>
            <button className="text-red-700 hover:underline" onClick={async () => (await confirm({ title: it.kind === "note" ? "¿Borrar este apunte?" : "¿Borrar esta anotación?", confirmText: "Borrar", danger: true })) && remove.mutate(it.id)}>Borrar</button>
          </div>
        </SwipeRow>
      </div>
    );
  };

  /** Entradas de un bloque, agrupadas por día (varias del mismo día comparten sello y línea). */
  const block = (list: Entry[], up: boolean) => {
    const days: { k: string; items: Entry[] }[] = [];
    for (const e of list) { const last = days[days.length - 1]; if (last && last.k === e.key) last.items.push(e); else days.push({ k: e.key, items: [e] }); }
    return days.map((d, i) => (
      <div key={d.k + i} className="flex gap-3 pb-3.5">
        <div className="flex flex-col items-center gap-1.5">
          <DateTile k={d.k} up={up} />
          <span className={`min-h-3 w-[3px] flex-1 rounded-full ${up ? "bg-indigo-300" : "bg-slate-200"}`} aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1 space-y-2.5 pt-0.5">{d.items.map(card)}</div>
      </div>
    ));
  };
  const hoyLine = (
    <div ref={hoyRef} className="my-1 flex items-center gap-3">
      <span className="h-0.5 flex-1 rounded-full bg-indigo-500" />
      <span className="rounded-full bg-indigo-600 px-3 py-1 text-xs font-extrabold tracking-widest text-white">HOY · {new Date().toLocaleDateString("es-ES", { day: "numeric", month: "short" }).replace(".", "")}</span>
      <span className="h-0.5 flex-1 rounded-full bg-indigo-500" />
    </div>
  );
  const chips: [Filter, string][] = [["todo", "Todo"], ["citas", "Citas"], ["llamadas", "Llamadas"], ["apuntes", "Apuntes"]];

  return (
    <div className="ficha-join glass">
      <div className="flex items-center gap-2 px-4 py-3">
        <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
          <h2 className="truncate text-lg font-extrabold">Línea de tiempo</h2>
          {counts.todo > 0 && <span className="text-sm text-slate-500">({counts.todo})</span>}
        </button>
        <div className="relative">
          <button ref={menuBtn} type="button" className="glass glass-btn gb gb-primary !h-10" aria-haspopup="menu" aria-expanded={menu} onClick={(e) => openMenu(e.currentTarget, [{ items: addOptions.map(([w, , title, symbol]) => ({ title, symbol, onSelect: () => add(w) })) }], () => setMenu(!menu))}><Icon name="plus" size={16} /> Añadir</button>
          {menu && menuPos && createPortal(
            <>
              <div className="fixed inset-0 z-[79]" onClick={() => setMenu(false)} />
              <div role="menu" className="menu-glass fixed z-[80] w-56 overflow-hidden rounded-2xl py-1" style={{ left: menuPos.left, top: menuPos.top, bottom: menuPos.bottom }}>
                {addOptions.map(([w, ic, t]) => (
                  <button key={w} type="button" role="menuitem" className="flex min-h-12 w-full items-center gap-3 px-4 text-left text-[15px] font-semibold hover:bg-indigo-50" onClick={() => add(w)}>
                    <Icon name={ic} size={18} className="text-indigo-700" /> {t}
                  </button>
                ))}
              </div>
            </>,
            document.body,
          )}
        </div>
        <button type="button" className="glass glass-btn !h-9 !w-9 !min-w-0 shrink-0 !rounded-full !p-0" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "Plegar" : "Desplegar"}>
          <Chevron open={open} className="h-5 w-5" />
        </button>
      </div>
      {open && (
        <div className="ficha-join-body">
          {counts.todo > 1 && (
            <div className="mb-3 flex items-center gap-2">
              <div className="min-w-0 flex-1"><ScrollRow className="flex gap-2 overflow-x-auto pb-1" role="tablist" label="Filtrar la línea de tiempo" dep={chips.length + usedProjects.length}>
                {chips.map(([f, t]) => (
                  <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
                    className={`m3-subtab is-compact shrink-0 ${filter === f ? "is-on" : ""}`}>{t} <span className="opacity-70">{counts[f]}</span></button>
                ))}
                {usedProjects.length > 0 && (
                  <Select className="input !h-9 !w-auto shrink-0 !py-0 text-sm" value={proj} onChange={(e) => setProj(e.target.value)} aria-label="Filtrar por proyecto">
                    <option value="">Todos los proyectos</option>
                    {usedProjects.map((pr) => <option key={pr.id} value={pr.id}>{pr.name}</option>)}
                  </Select>
                )}
              </ScrollRow></div>
              <button type="button" className="glass glass-btn gb shrink-0 !h-9" onClick={goHoy} title="Ir a hoy">Hoy</button>
            </div>
          )}
          {adding && <div className="mb-3"><InteractionForm c={c} initial={adding} onCancel={() => setAdding(null)} onDone={() => { setAdding(null); refresh(); }} /></div>}
          {counts.todo === 0 && !adding && <p className="text-sm text-slate-500">Aún no hay nada. Apunta las citas, las llamadas y de qué habláis: solo lo ves tú.</p>}
          {counts.todo > 0 && shown.length === 0 && <p className="text-sm text-slate-500">Nada con estos filtros.</p>}
          {counts.todo > 0 && shown.length > 0 && (
            <div ref={scrollRef} className="relative max-h-[60vh] overflow-y-auto overscroll-contain rounded-2xl">
              {past.length > 0 && <div className="mb-2 rounded-2xl bg-slate-100 px-2 pt-3 ring-1 ring-slate-200">{block(past, false)}</div>}
              {hoyLine}
              <div className="pt-3">{upcoming.length > 0 ? block(upcoming, true) : <p className="pb-3 text-sm text-slate-500">Nada próximo.</p>}</div>
            </div>
          )}
        </div>
      )}
      {citaDialog === "new" && <AppointmentDialog contact={person} onClose={() => setCitaDialog(null)} />}
      {composing && <ComposeMessageDialog c={c} onClose={() => setComposing(false)} />}
      {citaDialog && citaDialog !== "new" && <AppointmentDialog initial={citaDialog} onClose={() => setCitaDialog(null)} />}
    </div>
  );
}
