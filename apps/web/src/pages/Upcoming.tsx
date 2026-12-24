import { Emo } from "../components/Icon";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import type { PersonalEvent, UpcomingEvent } from "@agendario/shared";
import { PersonalEventsView, personalPhoto, usePersonalEvents } from "../components/PersonalEvents";
import { AppointmentsView, CalendarPage } from "../components/Appointments";
import { usePendingGifts } from "../lib/gifts";
import { Avatar } from "../components/Avatar";
import { api } from "../lib/api";
import { isApp } from "../lib/platform";
import { daysLabel, formatDate } from "../lib/format";

const monthNames = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const weekDays = ["L", "M", "X", "J", "V", "S", "D"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Color del regalo: rojo sin ideas · amarillo con ideas · verde comprado/regalado · gris otras fechas. */
const giftTone: Record<string, string> = {
  none: "text-red-500",
  ideas: "text-amber-500",
  bought: "text-emerald-600",
  given: "text-emerald-600",
  grey: "text-slate-400",
};
const giftRank = { none: 0, ideas: 1, bought: 2, given: 3, grey: 4 } as const;
type Tone = keyof typeof giftRank;
const toneOf = (e: UpcomingEvent): Tone => e.gift ?? "grey";

export function GiftIcon({ tone, className = "h-4 w-4" }: { tone: Tone; className?: string }) {
  if (tone === "grey") return <span className={`inline-block h-1.5 w-1.5 rounded-full bg-slate-400`} aria-hidden="true" />;
  return (
    <svg viewBox="0 0 24 24" className={`${className} ${giftTone[tone]}`} fill="currentColor" aria-hidden="true">
      <path d="M20 7h-2.2A3 3 0 0 0 12 3.8 3 3 0 0 0 6.2 7H4a1 1 0 0 0-1 1v3a1 1 0 0 0 1 1h7V7h2v5h7a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1Zm-11-.1a1 1 0 1 1 1-1V7H9a1 1 0 0 1 0-.1Zm6 .1h-1V5.9a1 1 0 1 1 1 1.1ZM4 13v6a2 2 0 0 0 2 2h5v-8Zm9 8h5a2 2 0 0 0 2-2v-6h-7Z" />
    </svg>
  );
}


function giftText(e: UpcomingEvent) {
  switch (e.gift) {
    case "none": return { text: "Sin ideas de regalo", cls: "text-red-700" };
    case "ideas": return { text: `💡 ${e.openGiftIdeas} ${e.openGiftIdeas === 1 ? "idea de regalo" : "ideas de regalo"}`, cls: "text-amber-700" };
    case "bought": return { text: `🛍️ Comprado: ${e.gifts?.map((g) => g.title).join(", ")}`, cls: "text-emerald-700" };
    case "given": return { text: `✓ Regalado: ${e.gifts?.map((g) => g.title).join(", ")}`, cls: "text-emerald-700" };
    default: return null;
  }
}

/** Efemérides anuales convertidas en eventos del calendario (sin contacto: clave «pe:<id>»). */
function personalOccurrences(list: PersonalEvent[] | undefined, from: string, to: string, todayIso: string): UpcomingEvent[] {
  const out: UpcomingEvent[] = [];
  const t0 = new Date(`${todayIso}T00:00:00`);
  for (const p of list ?? []) {
    if (!p.yearly) continue;
    const noYear = p.date.startsWith("--");
    const y0 = noYear ? null : Number(p.date.slice(0, 4));
    const mm = Number(p.date.slice(noYear ? 2 : 5, noYear ? 4 : 7));
    const dd = Number(p.date.slice(noYear ? 5 : 8));
    for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) {
      const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
      const d = mm === 2 && dd === 29 && !leap ? 28 : dd;
      const date = `${y}-${pad(mm)}-${pad(d)}`;
      if (date < from || date > to || (y0 && y < y0)) continue;
      out.push({
        contactId: `pe:${p.id}`, contactName: p.title, hasPhoto: p.hasPhoto, label: "Efeméride", kind: "other", key: `pe:${p.id}`, date,
        daysLeft: Math.round((new Date(`${date}T00:00:00`).getTime() - t0.getTime()) / 86_400_000),
        turning: y0 ? y - y0 : null, openGiftIdeas: 0, gift: null, emoji: p.emoji || "⭐",
      });
    }
  }
  return out;
}

function PersonalRow({ e, p }: { e: UpcomingEvent; p?: PersonalEvent }) {
  return (
    <li>
      <Link to={`/upcoming?vista=efemerides&e=${e.key.slice(3)}`} className="card flex items-center gap-3 hover:border-indigo-300">
        {p?.hasPhoto ? (
          <img src={personalPhoto(p, "thumb")} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" />
        ) : (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-xl" aria-hidden="true">{e.emoji}</span>
        )}
        <div className="min-w-0 flex-1">
          <div className="font-medium">{e.contactName}</div>
          <div className="text-sm text-slate-500">
            {e.emoji} Efeméride · {formatDate(e.date)}{e.turning ? ` · hace ${e.turning} ${e.turning === 1 ? "año" : "años"}` : ""}
          </div>
        </div>
        <span className={`text-xs font-semibold ${e.daysLeft >= 0 && e.daysLeft <= 7 ? "text-rose-600" : "text-slate-500"}`}>
          {e.daysLeft < 0 ? `Hace ${-e.daysLeft} d` : daysLabel(e.daysLeft)}
        </span>
      </Link>
    </li>
  );
}

function EventRow({ e }: { e: UpcomingEvent }) {
  const g = giftText(e);
  return (
    <li>
      <Link to={`/contacts/${e.contactId}`} className="card flex items-center gap-3 hover:border-indigo-300">
        <Avatar id={e.contactId} name={e.contactName} hasPhoto={e.hasPhoto} />
        <div className="min-w-0 flex-1">
          <div className="font-medium">{e.contactName}</div>
          <div className="text-sm text-slate-500">
            {e.emoji ? `${e.emoji} ` : ""}{e.label}{e.auto ? " (por el nombre)" : ""} · {formatDate(e.date)}
            {e.turning ? ` · ${e.kind === "birthday" ? "cumple" : "hace"} ${e.turning} años` : ""}
          </div>
          {g && <div className={`mt-1 text-xs font-medium ${g.cls}`}>{g.text}</div>}
        </div>
        <div className="flex flex-col items-end gap-1">
          <GiftIcon tone={toneOf(e)} className="h-5 w-5" />
          <span className={`text-xs font-semibold ${e.daysLeft >= 0 && e.daysLeft <= 7 ? "text-rose-600" : "text-slate-500"}`}>
            {e.daysLeft < 0 ? `Hace ${-e.daysLeft} d` : daysLabel(e.daysLeft)}
          </span>
        </div>
      </Link>
    </li>
  );
}

type View = "eventos" | "efemerides" | "citas" | "calendario";

/** Fechas: tres pestañas, «Eventos» (de tus contactos), «Citas» (tus próximas citas) y «Efemérides» (tus fechas personales). Los recordatorios tienen su propia pantalla. */
export function UpcomingPage() {
  const [sp, setSp] = useSearchParams();
  const v = sp.get("vista");
  // Enlaces antiguos (avisos de Android ya programados): Fechas → Recordatorios
  if (v === "recordatorios") return <Navigate to="/reminders" replace />;
  // En la web, «Hoy» y «Nueva cita» van a la altura de las pestañas (si no caben, bajan solas)
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const view: View = v === "efemerides" || v === "citas" || v === "calendario" ? v : "eventos";
  const go = (v: View, e?: string | null) => {
    const n = new URLSearchParams();
    if (v !== "eventos") n.set("vista", v);
    if (e) n.set(v === "citas" ? "c" : "e", e);
    setSp(n, { replace: true }); // cambiar de pestaña no añade «atrás»
  };
  return (
    <div className="space-y-4">
      <h1 className="sr-only">Fechas</h1>
      {/* Siempre arriba al desplazar */}
      <div className="m3-subtabs-wrap banda-fija fechas-bar">
      <div className="m3-subtabs" role="tablist" aria-label="Fechas">
        {([["eventos", "🎉", "Eventos"], ["calendario", "🗓️", "Calendario"], ["citas", "📅", "Citas"], ["efemerides", "📜", "Efemérides"]] as const).map(([k, icon, t]) => (
          <button key={k} role="tab" aria-selected={view === k} onClick={() => go(k)} className={`m3-subtab ${view === k ? "is-on" : ""}`}>
            <span aria-hidden="true"><Emo e={icon} /> </span>{t}
          </button>
        ))}
      </div>
      {!isApp && view === "citas" && <div ref={setSlot} className="fechas-acciones" />}
      </div>
      {view === "eventos" ? <EventsView /> : view === "calendario" ? <CalendarPage /> : view === "citas" ? <AppointmentsView actionsSlot={slot} openId={sp.get("c")} onOpened={() => go("citas")} /> : <PersonalEventsView openId={sp.get("e")} onOpen={(id) => go("efemerides", id)} />}
    </div>
  );
}

function EventsView() {
  const qc = useQueryClient();
  const now = new Date();
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [selected, setSelected] = useState<string | null>(null);
  const todayIso = iso(now);

  // Rejilla de 6 semanas empezando en lunes
  const grid = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1);
    const start = new Date(first);
    start.setDate(1 - ((first.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }, [cursor]);
  const from = iso(grid[0]!);
  const to = iso(grid[41]!);

  const { data: contactMonth } = useQuery({
    queryKey: ["upcoming", "range", from, to],
    queryFn: () => api.get<UpcomingEvent[]>(`/upcoming/range?from=${from}&to=${to}`),
    placeholderData: (p) => p,
  });
  const { data: contactNext, isLoading } = useQuery({ queryKey: ["upcoming", 30], queryFn: () => api.get<UpcomingEvent[]>(`/upcoming?days=30`) });
  // Las efemérides anuales también salen aquí, con su emoji
  const { data: personal } = usePersonalEvents();
  const personalById = useMemo(() => new Map((personal ?? []).map((p) => [p.id, p])), [personal]);
  const byDate = (a: UpcomingEvent, b: UpcomingEvent) => a.date.localeCompare(b.date) || a.contactName.localeCompare(b.contactName, "es");
  const monthEvents = useMemo(
    () => (contactMonth ? [...contactMonth, ...personalOccurrences(personal, from, to, todayIso)].sort(byDate) : undefined),
    [contactMonth, personal, from, to, todayIso],
  );
  const next30 = useMemo(() => {
    if (!contactNext) return undefined;
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30);
    return [...contactNext, ...personalOccurrences(personal, todayIso, iso(end), todayIso)].sort(byDate);
  }, [contactNext, personal, todayIso]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data: pending } = usePendingGifts();
  const markGiven = useMutation({
    mutationFn: (id: string) => api.patch(`/gift-ideas/${id}`, { status: "given" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pending-gifts"] });
      qc.invalidateQueries({ queryKey: ["upcoming"] });
    },
  });

  const byDay = useMemo(() => {
    const m = new Map<string, UpcomingEvent[]>();
    for (const e of monthEvents ?? []) m.set(e.date, [...(m.get(e.date) ?? []), e]);
    return m;
  }, [monthEvents]);

  const isCurrentMonth = cursor.y === now.getFullYear() && cursor.m === now.getMonth();
  const monthPrefix = `${cursor.y}-${pad(cursor.m + 1)}`;
  const list = selected
    ? byDay.get(selected) ?? []
    : isCurrentMonth
      ? next30 ?? []
      : (monthEvents ?? []).filter((e) => e.date.startsWith(monthPrefix));
  const listTitle = selected ? formatDate(selected) : isCurrentMonth ? "Próximos 30 días" : `${monthNames[cursor.m]} ${cursor.y}`;

  const move = (delta: number) => {
    const d = new Date(cursor.y, cursor.m + delta, 1);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
    setSelected(null);
  };

  return (
    <div className="space-y-4">
      {/* Regalos comprados sin entregar cuya fecha ya pasó */}
      {pending && pending.length > 0 && (
        <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-semibold"><Emo e="🛍️" /> Regalos comprados que no has marcado como regalados</p>
          <ul className="space-y-1.5">
            {pending.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 flex-1">
                  <strong>{p.title}</strong> para <Link className="text-indigo-800 underline" to={`/contacts/${p.contactId}`}>{p.contactName}</Link>
                  <span className="text-amber-800"> · {p.eventLabel || "fecha"} ({formatDate(p.givenAt)})</span>
                </span>
                <button className="btn-primary px-2.5 py-1 text-xs" onClick={() => markGiven.mutate(p.id)}>✓ Regalado</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      {/* Calendario (a la derecha en ordenador) */}
      <section className="card p-3 lg:sticky lg:order-2" style={{ top: "calc(var(--header-h, 68px) + 1rem)" }}>
        <div className="mb-2 flex items-center gap-2">
          <button className="btn-ghost px-3" onClick={() => move(-1)} aria-label="Mes anterior">‹</button>
          <h2 className="flex-1 text-center font-semibold text-indigo-950">{monthNames[cursor.m]} {cursor.y}</h2>
          <button className="btn-ghost px-3" onClick={() => move(1)} aria-label="Mes siguiente">›</button>
          {!isCurrentMonth && (
            <button className="btn-ghost px-2.5 text-xs" onClick={() => { setCursor({ y: now.getFullYear(), m: now.getMonth() }); setSelected(null); }}>Hoy</button>
          )}
        </div>
        <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-slate-400">
          {weekDays.map((d) => <div key={d} className="py-1">{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-0.5">
          {grid.map((d) => {
            const k = iso(d);
            const evs = byDay.get(k) ?? [];
            const inMonth = d.getMonth() === cursor.m;
            const tones = [...new Set(evs.map(toneOf))].sort((a, b) => giftRank[a] - giftRank[b]);
            const isToday = k === todayIso;
            const isSel = k === selected;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setSelected(isSel ? null : k)}
                className={`relative flex h-12 flex-col items-center justify-start gap-0.5 rounded-lg pt-0.5 text-sm transition ${
                  isSel ? "bg-indigo-700 text-white" : evs.length ? "bg-indigo-50/60 hover:bg-indigo-100" : "hover:bg-slate-50"
                } ${inMonth ? "" : "opacity-35"}`}
                aria-label={`${d.getDate()} ${monthNames[d.getMonth()]}${evs.length ? `: ${evs.length} ${evs.length === 1 ? "evento" : "eventos"}` : ""}`}
              >
                <span className={`flex h-5 w-5 items-center justify-center rounded-full text-xs ${isToday && !isSel ? "bg-indigo-700 font-semibold text-white" : ""}`}>{d.getDate()}</span>
                {tones.length > 0 && (
                  <span className={`relative ${isSel ? "rounded bg-white/90 px-0.5" : ""}`}>
                    {(() => {
                      // Emoji del evento más importante de ese día; si lleva regalo, un punto de color en la esquina
                      const main = [...evs].sort((a, b) => giftRank[toneOf(a)] - giftRank[toneOf(b)])[0]!;
                      if (!main.emoji) return <GiftIcon tone={tones[0]!} className="h-5 w-5" />;
                      return (
                        <>
                          <span className="text-lg leading-none">{main.emoji}</span>
                          {main.gift && <span className={`absolute -bottom-0.5 -right-1 h-2.5 w-2.5 rounded-full ring-2 ring-white ${main.gift === "none" ? "bg-red-500" : main.gift === "ideas" ? "bg-amber-500" : "bg-emerald-600"}`} />}
                        </>
                      );
                    })()}
                    {evs.length > 1 && (
                      <span className="absolute -right-2.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-700 px-1 text-[9px] font-bold leading-none text-white">{evs.length}</span>
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
          <span className="flex items-center gap-1"><GiftIcon tone="none" className="h-3.5 w-3.5" /> Sin ideas</span>
          <span className="flex items-center gap-1"><GiftIcon tone="ideas" className="h-3.5 w-3.5" /> Con ideas</span>
          <span className="flex items-center gap-1"><GiftIcon tone="bought" className="h-3.5 w-3.5" /> Comprado</span>
          <span className="flex items-center gap-1"><GiftIcon tone="grey" /> Otras fechas</span>
        </div>
      </section>

      <div className="space-y-3 lg:order-1">
      {(selected || !isCurrentMonth) && (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <span className="flex-1">Viendo: <strong className="text-slate-700">{listTitle}</strong></span>
          <button className="btn-ghost px-2.5 py-1 text-xs" onClick={() => { setSelected(null); setCursor({ y: now.getFullYear(), m: now.getMonth() }); }}>
            Ver próximos 30 días
          </button>
        </div>
      )}
      {isLoading && <p className="text-slate-500">Cargando…</p>}
      {!isLoading && list.length === 0 && <div className="card text-center text-slate-500">Nada en estas fechas.</div>}
      <ul className="space-y-2">
        {list.map((e, i) =>
          e.key.startsWith("pe:") ? (
            <PersonalRow key={`${e.key}-${e.date}-${i}`} e={e} p={personalById.get(e.key.slice(3))} />
          ) : (
            <EventRow key={`${e.contactId}-${e.key}-${e.date}-${i}`} e={e} />
          ),
        )}
      </ul>
      </div>
      </div>
    </div>
  );
}
