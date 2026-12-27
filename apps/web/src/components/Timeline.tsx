import { CancelBadge } from "./Cancelled";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router";
import type { Appointment } from "@agendario/shared";
import { attachmentUrl } from "./Attachments";
import { Icon, type IconName } from "./Icon";
import { MapLinks } from "./MapLinks";
import { blankAddress } from "./AddressSearch";
import { ProjectChip } from "./ProjectLinks";
import { PrivacyMark } from "./Vault";
import { ThumbPicker } from "./Thumb";

/**
 * Línea de tiempo «carril de horas» (3.3.0): la usan Fechas › Citas y la bitácora de un proyecto.
 * Va de lo más antiguo (arriba) a lo más lejano (abajo), con la línea «HOY» en medio; al entrar, el recuadro
 * se coloca en ella. A la izquierda solo la hora (y, en los proyectos, el icono del tipo).
 */

export interface TimelineItem {
  key: string;
  /** Instante por el que se ordena (ms) */
  at: number;
  /** Día local «AAAA-MM-DD» */
  day: string;
  time: string;
  end?: string;
  upcoming: boolean;
  icon?: { name: IconName; label: string };
  node: ReactNode;
}

const pad = (n: number) => String(n).padStart(2, "0");
export const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hourOf = (d: Date) => d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

/** Columna de la izquierda y día de una cita (las de todo el día se guardan en UTC). */
export function appointmentSlot(x: Appointment): Pick<TimelineItem, "at" | "day" | "time" | "end" | "icon"> {
  const s = new Date(x.startsAt);
  const slot = x.allDay
    ? { at: s.getTime(), day: x.startsAt.slice(0, 10), time: "Todo", end: "el día" }
    : { at: s.getTime(), day: localDay(s), time: hourOf(s), end: hourOf(new Date(x.endsAt)) };
  return x.cancelled ? { ...slot, icon: { name: "ban", label: "Cancelada" } } : slot;
}

function dayTitle(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(y!, m! - 1, d!);
  const now = new Date();
  const t = date.toLocaleDateString("es-ES", {
    weekday: "long", day: "numeric",
    ...(date.getMonth() !== now.getMonth() || date.getFullYear() !== now.getFullYear() ? { month: "long" } : {}),
    ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  }).replace(",", "");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Coloca el recuadro en «HOY» al abrir (cuando ya están los datos) y da el botón para volver. */
export function useTimelineScroll(ready: boolean) {
  const box = useRef<HTMLDivElement>(null);
  const hoy = useRef<HTMLDivElement>(null);
  const placed = useRef(false);
  const top = () => (box.current && hoy.current ? box.current.scrollTop + hoy.current.getBoundingClientRect().top - box.current.getBoundingClientRect().top - 6 : null);
  useLayoutEffect(() => {
    if (placed.current) return;
    const t = top();
    if (t === null) return;
    box.current!.scrollTop = Math.max(0, t);
    if (ready) placed.current = true;
  });
  // Lo de arriba puede crecer justo después (etiquetas de proyecto, fuentes…): se sigue «HOY» hasta que se toca
  useEffect(() => {
    const el = box.current;
    if (!ready || !el) return;
    const ro = new ResizeObserver(() => { const t = top(); if (t !== null) el.scrollTop = Math.max(0, t); });
    for (const child of el.children) ro.observe(child);
    const stop = () => ro.disconnect();
    const events = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    events.forEach((ev) => el.addEventListener(ev, stop, { once: true, passive: true }));
    const id = window.setTimeout(stop, 4000);
    return () => { stop(); window.clearTimeout(id); events.forEach((ev) => el.removeEventListener(ev, stop)); };
  }, [ready]);
  const goHoy = () => { const t = top(); if (t !== null) box.current!.scrollTo({ top: Math.max(0, t), behavior: "smooth" }); };
  return { box, hoy, goHoy };
}

export function Timeline({ items, scroll, className = "max-h-[56vh]" }: {
  items: TimelineItem[]; scroll: ReturnType<typeof useTimelineScroll>; className?: string;
}) {
  const sorted = [...items].sort((a, b) => a.at - b.at);
  const past = sorted.filter((x) => !x.upcoming);
  const next = sorted.filter((x) => x.upcoming);
  const block = (list: TimelineItem[], nextKey?: string) => list.map((x, i) => (
    <div key={x.key}>
      {(i === 0 || list[i - 1]!.day !== x.day) && <h3 className="mb-2 text-[15px] font-bold text-slate-900">{dayTitle(x.day)}</h3>}
      <div className="flex gap-2.5">
        <div className="flex w-12 shrink-0 flex-col items-end text-right">
          <span className="text-sm font-bold leading-[18px] tabular-nums text-slate-900">{x.time}</span>
          {x.end && <span className="text-xs tabular-nums text-slate-500">{x.end}</span>}
          {x.icon && (
            <span className="mt-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-indigo-700" title={x.icon.label}>
              <Icon name={x.icon.name} size={17} label={x.icon.label} />
            </span>
          )}
        </div>
        <div className={`min-w-0 flex-1 border-l-[3px] pb-4 pl-3 ${x.key === nextKey ? "border-indigo-600" : "border-indigo-200"}`}>{x.node}</div>
      </div>
    </div>
  ));
  const now = new Date();
  return (
    <div ref={scroll.box} className={`relative overflow-y-auto overscroll-contain ${className}`}>
      {block(past)}
      <div ref={scroll.hoy} className="mb-3.5 mt-0.5 flex items-center gap-2">
        <span className="rounded-full px-3 py-1 text-xs font-extrabold tracking-wide" style={{ background: "#c4151c", color: "#fff" }}>HOY {now.getDate()}</span>
        <span className="h-0.5 flex-1 rounded-full" style={{ background: "#c4151c" }} />
      </div>
      {next.length ? block(next, next[0]!.key) : <p className="pb-3 text-sm text-slate-500">Nada próximo.</p>}
    </div>
  );
}

/**
 * Una cita dentro de la línea de tiempo: en las que vienen destacan las notas previas («Para llevar»);
 * en las pasadas, el resultado, y las notas previas quedan en pequeño.
 */
export function TimelineAppointment({ x, upcoming, showProject = true, onOpen, children }: {
  x: Appointment; upcoming: boolean; showProject?: boolean; onOpen: () => void; children?: ReactNode;
}) {
  const multiDay = !x.allDay && new Date(x.startsAt).toDateString() !== new Date(x.endsAt).toDateString();
  return (
    <div className="flex cursor-pointer flex-col gap-1.5" onClick={onOpen}>
      <h4 className="m-0 text-[17px] font-bold leading-snug">
        <button type="button" className={`text-left ${x.cancelled ? "text-slate-500 line-through" : ""}`} onClick={(e) => { e.stopPropagation(); onOpen(); }}>{x.title}</button> <PrivacyMark level={x.privateLevel} />
      </h4>
      {x.cancelled && <CancelBadge reason={x.cancelReason} />}
      {(x.contacts.length > 0 || x.locationText || multiDay) && (
        <div className="text-[13px] leading-[18px] text-slate-500">
          {x.contacts.length > 0 && (
            <div>{x.contacts.map((c, i) => <span key={c.id}>{i > 0 && ", "}<Link to={`/contacts/${c.id}`} className="hover:underline" onClick={(e) => e.stopPropagation()}>{c.displayName}</Link></span>)}</div>
          )}
          {x.locationText && <div>{x.locationText}</div>}
          {multiDay && <div>Hasta el {new Date(x.endsAt).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div>}
        </div>
      )}
      {showProject && x.projectId && <div onClick={(e) => e.stopPropagation()}><ProjectChip id={x.projectId} /></div>}
      {upcoming && x.notes && (
        <div className="rounded-xl border-2 border-amber-500 bg-amber-100 px-2.5 py-2 text-amber-900">
          <div className="text-[11px] font-bold uppercase tracking-wider">Para llevar</div>
          <div className="line-clamp-6 whitespace-pre-line text-sm">{x.notes}</div>
        </div>
      )}
      {x.result && (
        <div className="rounded-xl bg-green-50 px-2.5 py-2 text-green-900">
          <div className="text-[11px] font-bold uppercase tracking-wider">Resultado</div>
          <div className="line-clamp-6 whitespace-pre-line text-sm">{x.result}</div>
        </div>
      )}
      {!upcoming && <ThumbPicker x={x} />}
      {!upcoming && x.notes && <div className="line-clamp-3 whitespace-pre-line text-[13px] leading-[18px] text-slate-500"><b>Notas previas:</b> {x.notes}</div>}
      {x.attachments.length > 0 && (
        <div className="break-words text-[13px] font-bold text-indigo-700">
          {x.attachments.length} adjunto{x.attachments.length > 1 ? "s" : ""}:{" "}
          {x.attachments.map((a, i) => (
            <span key={a.id}>{i > 0 && ", "}<a className="hover:underline" href={attachmentUrl(a)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{a.name}</a></span>
          ))}
        </div>
      )}
      {x.locationText && (
        <div onClick={(e) => e.stopPropagation()}>
          <MapLinks address={{ ...blankAddress(""), country: "", street: x.locationText, lat: x.locationLat ?? undefined, lon: x.locationLon ?? undefined }} />
        </div>
      )}
      {children && <div onClick={(e) => e.stopPropagation()}>{children}</div>}
    </div>
  );
}
