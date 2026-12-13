import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PrivateInPlace } from "../components/PrivateItems";
import { useGiftSort } from "../lib/giftSort";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import type { GiftIdea, GiftOverviewItem, GivenGift, IdeaListItem } from "@agendario/shared";
import { Avatar } from "../components/Avatar";
import { Modal } from "../components/Dialogs";
import { GiftEditDialog, GiftStatusButton, GiftThumb, GivenEditDialog, IdeaCard, PersonColumn, QuickIdeaForm } from "../components/Gifts";
import { givenImage, GivenGiftCard } from "../components/GiftExtras";
import { ReceivedGiftsList } from "../components/GiftsReceived";
import { WishesView } from "../components/Wishes";
import { api } from "../lib/api";
import { syncNativeReminders } from "../lib/native";
import { formatDate } from "../lib/format";
import { GiftIcon } from "./Upcoming";
import { Icon, Emo } from "../components/Icon";
import { StoreLink } from "../components/StoreLink";
import { useScrollMore } from "../lib/scrollMore";
import { SwipeRow } from "../components/SwipeRow";
import { useIdeaActions } from "../components/IdeaActions";
import { Select } from "../components/Select";

type Sort = "next" | "name";

function when(days: number) {
  if (days === 0) return "Hoy";
  if (days === 1) return "Mañana";
  return `En ${days} días`;
}

function Card({ it, onAdd, onEdit, onChanged }: { it: GiftOverviewItem; onAdd: () => void; onEdit: (g: GiftIdea) => void; onChanged: (g: GiftIdea) => void }) {
  const e = it.next;
  const tone = e?.gift === "none" ? "none" : e?.gift === "ideas" ? "ideas" : e?.gift ? "bought" : "grey";
  return (
    <article className="card flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Link to={`/contacts/${it.contactId}`} className="shrink-0"><Avatar id={it.contactId} name={it.contactName} hasPhoto={it.hasPhoto} version={it.photoVersion} size={52} /></Link>
        <div className="min-w-0 flex-1">
          <Link to={`/contacts/${it.contactId}`} className="block truncate font-semibold text-slate-900 hover:text-indigo-700">{it.contactName}</Link>
          {e && (
            <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-slate-600">
              <GiftIcon tone={tone as "none"} className="h-4 w-4" />
              {e.emoji && <span aria-hidden="true">{e.emoji}</span>}
              <span>{e.label}{e.turning ? ` (${e.turning})` : ""} · {formatDate(e.date)}</span>
              <span className={`font-medium ${e.daysLeft <= 7 ? "text-red-700" : e.daysLeft <= 30 ? "text-amber-700" : "text-slate-500"}`}>· {when(e.daysLeft)}</span>
            </p>
          )}
        </div>
        <button className="btn-ghost shrink-0 border border-slate-200 px-3 py-1.5 text-sm" onClick={onAdd}>+ Idea</button>
      </div>
      {it.ideas.length > 0 ? (
        <ul className="space-y-1.5">
          {it.ideas.map((g) => (
            <li key={g.id} className="flex items-center gap-2.5">
              <GiftThumb idea={g} size={40} />
              <span className="min-w-0 flex-1 truncate text-sm">
                {g.title}
              </span>
              <StoreLink url={g.url} className="is-icon" />
              <GiftStatusButton idea={g} onChanged={() => onChanged(g)} />
              <button className="btn-ghost shrink-0 px-1.5 py-1 text-sm" onClick={() => onEdit(g)} aria-label={`Editar ${g.title}`} title="Editar"><Icon name="edit" /></button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-400">Sin ideas todavía.</p>
      )}
    </article>
  );
}

/** Regalos: «Regalar» (fechas e ideas), «Regalados» (lo ya regalado), «Recibidos» (lo que te han regalado) y «Deseos» (lo que quieres que te regalen). */
export function GiftsPage() {
  const [params, setParams] = useSearchParams();
  const v = params.get("vista");
  const view = v === "recibidos" || v === "regalados" || v === "deseos" || v === "ideas" ? v : "regalar";
  const tabs = [
    { id: "regalar", emoji: "🎁", label: "Regalar" },
    { id: "ideas", emoji: "💡", label: "Ideas" },
    { id: "regalados", emoji: "✅", label: "Regalados" },
    { id: "recibidos", emoji: "🎀", label: "Recibidos" },
    { id: "deseos", emoji: "🧞", label: "Deseos" },
  ] as const;
  // La pestaña elegida, siempre a la vista en la banda (en el móvil se desplaza de lado)
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => { navRef.current?.querySelector<HTMLElement>(".is-on")?.scrollIntoView({ block: "nearest", inline: "nearest" }); }, [view]);
  // Flechas de cristal si hay pestañas ocultas a los lados
  const { more, slide } = useScrollMore(navRef);
  return (
    <div className="gifts-glass space-y-3">
      <h1 className="sr-only">Regalos</h1>
      {/* Siempre arriba al desplazar */}
      {/* Banda de pestañas pegada a la cabecera: siempre visible */}
      <div className="m3-subtabs-wrap banda-fija">
      <nav ref={navRef} className="m3-subtabs" role="tablist" aria-label="Regalos">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={view === t.id}
            onClick={() => setParams(t.id === "regalar" ? {} : { vista: t.id }, { replace: true })}
            className={`m3-subtab ${view === t.id ? "is-on" : ""}`}
          >
            <span className={`sub-emoji ${t.id === "deseos" ? "emoji-genio" : ""}`} aria-hidden="true"><Emo e={t.emoji} /></span>{t.label}
          </button>
        ))}
      </nav>
      {more.left && <button type="button" className="subtabs-more is-left" onClick={() => slide(-1)} aria-label="Ver pestañas anteriores"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg></button>}
      {more.right && <button type="button" className="subtabs-more is-right" onClick={() => slide(1)} aria-label="Ver más pestañas"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></button>}
      </div>
      {view === "ideas" ? <IdeasList /> : view === "recibidos" ? <ReceivedGiftsList /> : view === "regalados" ? <GivenList /> : view === "deseos" ? <WishesView /> : <ToGive />}
    </div>
  );
}

/** «Regalar»: quién tiene fechas de regalo, cuándo es la próxima y qué ideas hay. */
function ToGive() {
  const [sort, setSort] = useGiftSort();
  const [adding, setAdding] = useState<GiftOverviewItem | null>(null);
  const [editing, setEditing] = useState<GiftIdea | null>(null);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["gifts-overview"], queryFn: () => api.get<GiftOverviewItem[]>("/gifts/overview") });
  const list = useMemo(() => {
    const l = [...(data ?? [])];
    if (sort === "name") l.sort((a, b) => a.contactName.localeCompare(b.contactName, "es"));
    else l.sort((a, b) => (a.next?.date ?? "9").localeCompare(b.next?.date ?? "9"));
    return l;
  }, [data, sort]);
  const changed = (g: GiftIdea) => {
    for (const k of [["gifts-overview"], ["gifts-given"], ["contact", g.contactId], ["upcoming"], ["pending-gifts"]]) qc.invalidateQueries({ queryKey: k });
    void syncNativeReminders();
  };
  const pick = (s: Sort) => setSort(s);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-slate-500">{data ? `${data.length} ${data.length === 1 ? "persona" : "personas"} con fechas de regalo` : ""}</p>
        <label className="hidden shrink-0 items-center gap-2 text-sm text-slate-600 sm:flex">
          <span className="hidden sm:inline">Ordenar por</span>
          <Select className="input w-auto py-1.5" aria-label="Ordenar por" value={sort} onChange={(e) => pick(e.target.value as Sort)}>
            <option value="next">Próximas fechas</option>
            <option value="name">Nombre</option>
          </Select>
        </label>
      </div>
      {isLoading && <p className="text-slate-500">Cargando…</p>}
      {data && !data.length && <div className="card text-sm text-slate-500">Nadie tiene todavía fechas con 🎁. Márcalas en la ficha de cada contacto (Fechas importantes).</div>}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {list.map((it) => <Card key={it.contactId} it={it} onAdd={() => setAdding(it)} onEdit={setEditing} onChanged={changed} />)}
      </div>
      {editing && (
        <GiftEditDialog idea={editing} onClose={() => setEditing(null)} onSaved={() => {
          qc.invalidateQueries({ queryKey: ["gifts-overview"] });
          qc.invalidateQueries({ queryKey: ["contact", editing.contactId] });
          qc.invalidateQueries({ queryKey: ["upcoming"] });
          void syncNativeReminders();
        }} />
      )}
      {adding && (
        <Modal title={`Nueva idea para ${adding.contactName}`} onClose={() => setAdding(null)}>
          <QuickIdeaForm contactId={adding.contactId} onDone={() => setAdding(null)} onCancel={() => setAdding(null)} />
        </Modal>
      )}
    </div>
  );
}

/** «Regalados»: todo lo que ya has regalado, de lo más reciente a lo más antiguo, con buscador. */
function GivenList() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["gifts-given"], queryFn: () => api.get<GivenGift[]>("/gifts/given") });
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<GivenGift | null>(null);
  const [viewing, setViewing] = useState<GivenGift | null>(null);
  const norm = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const list = (data ?? []).filter((g) => {
    if (!q.trim()) return true;
    const hay = norm([g.title, g.contactName, g.eventLabel, g.givenNote, g.notes].join(" "));
    return norm(q).split(/\s+/).every((w) => hay.includes(w));
  });
  const saved = (g: GiftIdea) => {
    for (const k of [["gifts-given"], ["gifts-overview"], ["contact", g.contactId], ["upcoming"], ["pending-gifts"]]) qc.invalidateQueries({ queryKey: k });
    void syncNativeReminders();
  };
  return (
    <div className="space-y-3">
      <input className="input" type="search" placeholder="Buscar regalo, persona u ocasión…" value={q} onChange={(e) => setQ(e.target.value)} />
      {isLoading && <p className="text-slate-500">Cargando…</p>}
      {data && data.length === 0 && <div className="card text-sm text-slate-500">Todavía no has marcado ningún regalo como 🎁 Regalado. Cuando lo hagas, aparecerá aquí con su fecha, foto y valoración.</div>}
      {data && data.length > 0 && list.length === 0 && <p className="text-sm text-slate-500">Nada coincide con la búsqueda.</p>}
      <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        {list.map((g) => (
          <li key={g.id} className="gcard" data-st="given">
            <GivenGiftCard
              g={g}
              onPhoto={g.imageKey ? () => setViewing(g) : () => setEditing(g)}
              onEdit={() => setEditing(g)}
              person={(line) => <PersonColumn line={line} person={{ id: g.contactId, name: g.contactName, hasPhoto: g.hasPhoto, photoVersion: g.photoVersion, next: null }} />}
            />
          </li>
        ))}
      </ul>
      <PrivateInPlace match={(s) => s.t === "gift" && s.input.status === "given"} className="mt-1" />
      {editing && <GivenEditDialog idea={editing} onClose={() => setEditing(null)} onSaved={() => saved(editing)} />}
      {viewing && (
        <Modal title={viewing.title} onClose={() => setViewing(null)}>
          <div className="p-4"><img src={givenImage(viewing, "full") ?? ""} alt="" className="mx-auto max-h-[70vh] rounded-xl object-contain" /></div>
        </Modal>
      )}
    </div>
  );
}

type IdeaFilter = "all" | "free" | "assigned" | "bought";

/** «Ideas»: todas las ideas de regalo, tengan o no persona; las sin asignar se pueden asignar desde aquí. */
function IdeasList() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["gifts-ideas"], queryFn: () => api.get<IdeaListItem[]>("/gifts/ideas") });
  // Próxima fecha con regalo de cada persona (la misma consulta que la pestaña «Regalar»)
  const overview = useQuery({ queryKey: ["gifts-overview"], queryFn: () => api.get<GiftOverviewItem[]>("/gifts/overview") });
  const nextOf = new Map((overview.data ?? []).map((o) => [o.contactId, o.next]));
  const [filter, setFilter] = useState<IdeaFilter>("all");
  const [q, setQ] = useState("");
  // El widget «Nueva idea de regalo» abre esta pantalla con ?nueva=1 y el formulario ya listo
  const [adding, setAdding] = useState(() => new URLSearchParams(window.location.search).get("nueva") === "1");
  const [editing, setEditing] = useState<IdeaListItem | null>(null);
  const refresh = (contactId?: string | null) => {
    for (const k of [["gifts-ideas"], ["gifts-overview"], ["upcoming"], ["pending-gifts"], ["contact", contactId]]) qc.invalidateQueries({ queryKey: k });
    void syncNativeReminders();
  };
  const actions = useIdeaActions(refresh, () => setEditing(null));
  const norm = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const all = data ?? [];
  const counts = { all: all.length, free: all.filter((i) => !i.contactId).length, assigned: all.filter((i) => i.contactId && i.status === "idea").length, bought: all.filter((i) => i.status === "bought").length };
  const list = all.filter((i) => {
    if (filter === "free" && i.contactId) return false;
    if (filter === "assigned" && (!i.contactId || i.status !== "idea")) return false;
    if (filter === "bought" && i.status !== "bought") return false;
    if (!q.trim()) return true;
    const hay = norm([i.title, i.contactName ?? "", i.notes].join(" "));
    return norm(q).split(/\s+/).every((w) => hay.includes(w));
  });
  const filters: [IdeaFilter, string][] = [["all", "Todas"], ["free", "Sin asignar"], ["assigned", "Asignadas"], ["bought", "Comprados"]];
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <input className="input min-w-0 flex-1" type="search" placeholder="Buscar idea o persona…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="glass glass-btn gb gb-primary shrink-0" onClick={() => setAdding(true)}><Icon name="plus" size={16} /> Idea</button>
      </div>
      <div className="lg-seg glass overflow-x-auto" role="radiogroup" aria-label="Filtrar ideas">
        {filters.map(([id, label]) => (
          <button key={id} type="button" role="radio" aria-checked={filter === id} onClick={() => setFilter(id)}
            className={`m3-subtab is-compact !flex-1 ${filter === id ? "is-on" : ""}`}>
            {label} <span className="opacity-70">{counts[id]}</span>
          </button>
        ))}
      </div>
      {isLoading && <p className="text-slate-500">Cargando…</p>}
      {data && !all.length && <div className="card text-sm text-slate-500">Todavía no tienes ideas. Apunta una con «+ Idea» (sin asignarla a nadie, si aún no sabes para quién) o compártela desde el móvil.</div>}
      {all.length > 0 && !list.length && <p className="text-sm text-slate-500">No hay ideas con ese filtro.</p>}
      <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        {list.map((i) => (
          <li key={i.id} className="min-w-0">
            <SwipeRow {...actions.swipe(i)} className="h-full rounded-3xl">
              <IdeaCard
                idea={i}
                onChanged={() => refresh(i.contactId)}
                onEdit={() => setEditing(i)}
                onDelete={() => void actions.remove(i)}
                person={i.contactId ? { id: i.contactId, name: i.contactName ?? "", hasPhoto: i.hasPhoto, photoVersion: i.photoVersion, next: nextOf.get(i.contactId) ?? null } : undefined}
                moreActions={!i.contactId ? <button type="button" className="gchip" onClick={() => actions.assign(i)}>Asignar a…</button> : undefined}
              />
            </SwipeRow>
          </li>
        ))}
      </ul>
      <PrivateInPlace match={(s) => s.t === "gift" && s.input.status !== "given"} className="mt-1" />
      {adding && (
        <Modal title="Nueva idea" onClose={() => setAdding(false)}>
          <QuickIdeaForm contactId={null} onDone={() => setAdding(false)} onCancel={() => setAdding(false)} />
        </Modal>
      )}
      {editing && (
        <GiftEditDialog
          idea={editing}
          onClose={() => setEditing(null)}
          onSaved={() => refresh(editing.contactId)}
          extra={!editing.contactId ? (
            <button type="button" className="btn-ghost w-full border border-indigo-300 text-indigo-800" onClick={() => actions.assign(editing)}>Asignar a una persona…</button>
          ) : undefined}
        />
      )}
      {actions.node}
    </div>
  );
}
