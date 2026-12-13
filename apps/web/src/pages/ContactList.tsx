import { ListWebLinks } from "../components/SiteIcon";
import { LockIcon } from "../components/Vault";
import { useVaultItems } from "../components/PrivateItems";
import { useVaultLevel } from "../lib/vault";
import { keepInView } from "../lib/keepInView";
import { ReminderMark } from "../components/ReminderMark";
import { LetterIndex } from "../components/LetterIndex";
import { sortOptions, useSortPref, type SortId } from "../lib/sort";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAlert } from "../components/Dialogs";
import { Fragment, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams, useLocation } from "react-router";
import { geoStatusLabels, geoStatuses, type ContactSummary } from "@agendario/shared";
import { GeoIcon } from "../components/MapLinks";
import { HistoryIcon } from "../components/HistoryIcon";
import { Avatar } from "../components/Avatar";
import { useBulkActions } from "../components/BulkBar";
import { useDuplicateCount } from "../components/Layout";
import { useScrollMore } from "../lib/scrollMore";
import { TagChip, tagTree, useTagPath, useTags } from "../components/Tags";
import { api } from "../lib/api";
import { isApp } from "../lib/platform";
import { haptic } from "../lib/native";
import { useReminders } from "../components/Reminders";
import { StarIcon } from "../components/StarIcon";
import { SwipeRow } from "../components/SwipeRow";
import { useContactSwipe } from "../components/SwipeActions";
import { useListSwipe } from "../lib/swipePrefs";
import { Select } from "../components/Select";

/** Un contacto privado en la lista (beta.8): mismo aspecto que los demás, con su candado; su ficha es /privado/:id */
type ListContact = ContactSummary & { priv?: { rowId: string; level: 1 | 2 } };
const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const lvs = (a: unknown): string[] => (Array.isArray(a) ? (a as { value?: string }[]).map((x) => x.value ?? "").filter(Boolean) : []);
function privateSummary(r: { id: string; item: { title: string; at: string; level: 1 | 2; src?: unknown } }): ListContact | null {
  const src = r.item.src as { t?: string; input?: Record<string, unknown> } | undefined;
  if (src?.t !== "contact") return null;
  const i = src.input ?? {};
  const t = (k: string) => (typeof i[k] === "string" ? (i[k] as string) : "");
  return {
    id: `p:${r.id}`, displayName: r.item.title, givenName: t("givenName"), familyName: t("familyName"), nickname: t("nickname"), organization: t("organization"),
    hasPhoto: false, ownerId: "", ownerName: "", isMine: true, canEdit: true, updatedAt: r.item.at, tags: [], geo: "none",
    phone: lvs(i.phones)[0], email: lvs(i.emails)[0], priv: { rowId: r.id, level: r.item.level },
  };
}

const PAGE_SIZES = [25, 50, 75, 100, 0] as const; // 0 = todos
const PAGE_SIZE_KEY = "contactos.pageSize";
/** Texto por el que se ordena cada contacto ("" = no tiene ese dato: va al final). */
function sortText(c: ContactSummary, sort: SortId): string {
  switch (sort) {
    case "given": return [c.givenName, c.familyName].filter(Boolean).join(" ").trim();
    case "family": return c.familyName.trim() ? `${c.familyName} ${c.givenName}`.trim() : "";
    case "company": return c.organization.trim();
    case "nickname": return c.nickname.trim();
    default: return c.displayName.trim();
  }
}

const collator = new Intl.Collator("es", { sensitivity: "base", numeric: true });

/** Letra del índice: A-Z y Ñ (sin tildes); lo demás, «#». */
function letterOf(text: string): string {
  const first = text.trim().charAt(0).toUpperCase();
  if (first === "Ñ") return "Ñ";
  const base = first.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return /^[A-Z]$/.test(base) ? base : "#";
}


/** Pantalla estrecha (móvil): sin páginas ni casilla de seleccionar todo hasta marcar algo. */
function useNarrow() {
  const q = "(max-width: 639px)";
  const [n, setN] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setN(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return n;
}

function loadPageSize(): number {
  try {
    const v = Number(localStorage.getItem(PAGE_SIZE_KEY));
    return (PAGE_SIZES as readonly number[]).includes(v) && localStorage.getItem(PAGE_SIZE_KEY) !== null ? v : 50;
  } catch {
    return 50;
  }
}

function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  const btn = "btn-ghost min-w-9 px-2 py-1.5 disabled:opacity-30";
  // Números visibles: primera, última y las cercanas a la actual
  const nums = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return (
    <nav className="flex items-center justify-center gap-0.5 text-sm" aria-label="Paginación">
      <button className={btn} disabled={page === 1} onClick={() => onPage(page - 1)} aria-label="Anterior">‹</button>
      {nums.map((n, i) => (
        <span key={n} className="flex items-center">
          {i > 0 && n - nums[i - 1]! > 1 && <span className="px-1 text-slate-400">…</span>}
          <button
            className={`${btn} ${n === page ? "bg-indigo-700 text-white hover:bg-indigo-700" : ""}`}
            onClick={() => onPage(n)}
            aria-current={n === page ? "page" : undefined}
          >
            {n}
          </button>
        </span>
      ))}
      <button className={btn} disabled={page === pages} onClick={() => onPage(page + 1)} aria-label="Siguiente">›</button>
    </nav>
  );
}

const LONG_PRESS_MS = 1000;


/**
 * Foto del contacto en la app: mantenerla pulsada empieza la selección (la foto pasa a ser un cuadro marcado);
 * con la selección en marcha, tocar el cuadro marca o desmarca. Tocar el resto de la fila abre la ficha.
 */
function SelectableAvatar({ selecting, checked, label, onToggle, children }: {
  selecting: boolean; checked: boolean; label: string; onToggle: () => void; children: React.ReactNode;
}) {
  const timer = useRef<number>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const cancel = () => { window.clearTimeout(timer.current); start.current = null; };
  useEffect(() => cancel, []);
  return (
    <span
      role="checkbox"
      aria-checked={checked}
      aria-label={`Seleccionar ${label}`}
      className="relative block shrink-0 select-none [-webkit-touch-callout:none]"
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        fired.current = false;
        if (selecting) return;
        start.current = { x: e.clientX, y: e.clientY };
        timer.current = window.setTimeout(() => {
          fired.current = true;
          start.current = null;
          void haptic();
          onToggle();
        }, LONG_PRESS_MS);
      }}
      onPointerMove={(e) => {
        // Si se desplaza la lista, no es una pulsación larga
        if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) cancel();
      }}
      onPointerUp={() => { if (start.current) cancel(); }}
      onPointerCancel={cancel}
      onPointerLeave={cancel}
      onClick={(e) => {
        if (fired.current) { e.preventDefault(); e.stopPropagation(); fired.current = false; return; }
        if (!selecting) return; // toque normal: abre la ficha
        e.preventDefault();
        e.stopPropagation();
        void haptic();
        onToggle();
      }}
    >
      {selecting ? (
        <span
          className={`flex h-10 w-10 items-center justify-center rounded-xl border-2 transition-colors ${checked ? "border-indigo-700 bg-indigo-700 text-white" : "border-slate-400 bg-white"}`}
        >
          {checked && (
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          )}
        </span>
      ) : children}
    </span>
  );
}

/** ☆/★ al final de cada fila: marca o desmarca el favorito al momento, sin abrir la ficha. */
function ListFavoriteButton({ contact }: { contact: ContactSummary }) {
  const qc = useQueryClient();
  const showAlert = useAlert();
  const on = !!contact.favorite;
  // Cambia el favorito en todas las listas guardadas (actualización optimista)
  function setLocal(v: boolean) {
    qc.setQueriesData<unknown>({ queryKey: ["contacts"] }, (old: unknown) =>
      Array.isArray(old) ? (old as ContactSummary[]).map((x) => (x.id === contact.id ? { ...x, favorite: v } : x)) : old,
    );
  }
  const save = useMutation({
    mutationFn: (v: boolean) => api.put<{ favorite: boolean }>(`/contacts/${contact.id}/favorite`, { favorite: v }),
    onMutate: (v) => setLocal(v),
    onError: (e, v) => { setLocal(!v); showAlert("No se ha podido guardar", (e as Error).message); },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["contacts"] });
      qc.invalidateQueries({ queryKey: ["contact", contact.id] });
    },
  });
  return (
    <button
      type="button"
      className={`list-fav shrink-0 self-stretch px-3 transition ${on ? "text-amber-500" : "text-slate-300 hover:text-amber-500"}`}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); void haptic(); save.mutate(!on); }}
      aria-pressed={on}
      aria-label={on ? `Quitar a ${contact.displayName} de favoritos` : `Añadir a ${contact.displayName} a favoritos`}
      title={on ? "Favorito (toca para quitarlo)" : "Añadir a favoritos"}
    >
      <StarIcon filled={on} className="h-5 w-5" />
    </button>
  );
}

export function ContactListPage({ pane = false }: { pane?: boolean } = {}) {
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  // En dos paneles, pasar de una ficha a otra no añade «atrás»: uno solo vuelve a la lista
  const swapDetail = useLocation().pathname.startsWith("/contacts/") && pane;
  const tag = params.get("tag") ?? "";
  // ★ junto al buscador: solo favoritos (se combina con la búsqueda y la etiqueta)
  const favOnly = params.get("fav") === "1";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [sort, setSortPrefState] = useSortPref();
  // El orden puede cambiarse desde la cabecera de la app: vuelve a la primera página
  const firstSort = useRef(true);
  useEffect(() => { if (firstSort.current) { firstSort.current = false; return; } update({ page: 1 }); }, [sort]); // eslint-disable-line react-hooks/exhaustive-deps
  const [q, setQ] = useState(params.get("q") ?? "");
  const deferred = useDeferredValue(q);
  const [pageSizePref, setPageSize] = useState(loadPageSize);
  // En el móvil no hay páginas: salen todos
  const narrow = useNarrow() || pane;
  // En la app (móvil) el orden va en la cabecera: la fila de herramientas solo sale al marcar algo
  const sortInHeader = isApp && narrow && !pane;
  const pageSize = narrow ? 0 : pageSizePref;
  const { data: tags } = useTags();
  const withPath = useTagPath();
  const { data: countData } = useQuery({ queryKey: ["contacts", "count"], queryFn: () => api.get<{ total: number }>("/contacts/count"), staleTime: 30_000 });
  const allCount = countData?.total ?? null;
  const dupCount = useDuplicateCount();
  const topRef = useRef<HTMLDivElement>(null);
  const swipe = useContactSwipe();
  const swipeProps = useListSwipe("contactos");
  const qc = useQueryClient();
  // Selección: id → ¿es mío? (se mantiene al cambiar de página o de filtro)
  const [selected, setSelected] = useState<Map<string, boolean>>(new Map());
  const [selMenu, setSelMenu] = useState(false);
  const [toast, setToast] = useState("");
  const toastTimer = useRef<number>(undefined);
  const showToast = (t: string) => {
    setToast(t);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 5000);
  };

  const qs = new URLSearchParams();
  if (deferred) qs.set("q", deferred);
  if (tag) qs.set("tag", tag);
  const { data: normalData, isLoading, error } = useQuery({
    queryKey: ["contacts", deferred, tag],
    queryFn: () => api.get<ContactSummary[]>(`/contacts${qs.size ? `?${qs}` : ""}`),
    placeholderData: (prev) => prev,
  });
  // Contactos privados (beta.8): solo con el espacio abierto y del nivel que esta sesión puede ver; mezclados con los normales
  const vaultLevel = useVaultLevel();
  const { data: vaultRows } = useVaultItems();
  const data = useMemo<ListContact[] | undefined>(() => {
    if (!normalData) return normalData;
    if (!vaultLevel || tag) return normalData; // con una etiqueta elegida no entran (la etiqueta es del contacto normal)
    const needle = norm(deferred.trim());
    const priv = (vaultRows ?? [])
      .filter((r) => r.item.kind === "contacto")
      .map(privateSummary)
      .filter((c): c is ListContact => !!c)
      .filter((c) => !needle || norm([c.displayName, c.organization, c.nickname, c.phone ?? "", c.email ?? ""].join(" ")).includes(needle));
    return priv.length ? [...normalData, ...priv] : normalData;
  }, [normalData, vaultRows, vaultLevel, deferred, tag]);

  /** Actualiza la URL (así al volver de una ficha sigues en la misma página). */
  function update(changes: { tag?: string; page?: number; q?: string; fav?: boolean }) {
    const next = new URLSearchParams(params);
    const set = (k: string, v: string | number | undefined, empty: string | number) =>
      v === undefined ? null : v === empty || v === "" ? next.delete(k) : next.set(k, String(v));
    set("tag", changes.tag, "");
    set("page", changes.page, 1);
    set("q", changes.q, "");
    if (changes.fav !== undefined) { if (changes.fav) next.set("fav", "1"); else next.delete("fav"); }
    setParams(next, { replace: true });
  }

  // Al buscar se vuelve a la primera página
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    update({ q: deferred, page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deferred]);

  const setTag = (id: string) => update({ tag: id, page: 1 });
  const changePageSize = (n: number) => {
    setPageSize(n);
    try {
      localStorage.setItem(PAGE_SIZE_KEY, String(n));
    } catch {
      /* sin almacenamiento: se usa solo en esta sesión */
    }
    update({ page: 1 });
  };
  const changeSort = (v: SortId) => setSortPrefState(v);
  const goPage = (p: number) => {
    update({ page: p });
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const activeTag = tags?.find((t) => t.id === tag);
  const showSearch = !isApp || pane || params.get("buscar") === "1" || !!q;
  const closeSearch = () => {
    setQ("");
    const next = new URLSearchParams(params);
    next.delete("buscar");
    next.delete("q");
    setParams(next, { replace: true });
  };
  // Orden «sin geolocalizar primero»: con dirección sin localizar, a medias, sin dirección y localizados (dentro, por nombre).
  // El resto: por el campo elegido; los que no lo tienen, al final (ordenados por nombre a mostrar).
  const sorted = useMemo(() => {
    if (!data) return data;
    const base = favOnly ? data.filter((c) => c.favorite && !c.priv) : data;
    if (sort === "geo") return [...base].sort((a, b) => geoStatuses.indexOf(a.geo) - geoStatuses.indexOf(b.geo) || collator.compare(a.displayName, b.displayName));
    return [...base]
      .map((c) => ({ c, k: sortText(c, sort) }))
      .sort((a, b) => (a.k ? 0 : 1) - (b.k ? 0 : 1) || collator.compare(a.k || a.c.displayName, b.k || b.c.displayName))
      .map((x) => x.c);
  }, [data, sort, favOnly]);
  // Letra de cada contacto según el orden (los que no tienen el campo van a «#»)
  const letters = useMemo(() => {
    const m = new Map<string, string>();
    if (sorted && sort !== "geo") sorted.forEach((c) => m.set(c.id, sortText(c, sort) ? letterOf(sortText(c, sort)) : "#"));
    return m;
  }, [sorted, sort]);
  // Índice de iniciales a la derecha (solo en la app del móvil)
  const present = useMemo(() => new Set(letters.values()), [letters]);
  const ALPHA = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "Ñ", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z", "#"];
  const jumpLetter = (l: string) => {
    // La primera letra presente desde la tocada (o la anterior si no hay ninguna después)
    const i = ALPHA.indexOf(l);
    const target = ALPHA.slice(i).find((x) => present.has(x)) ?? [...ALPHA.slice(0, i)].reverse().find((x) => present.has(x));
    if (target) document.getElementById(`letra-${target}`)?.scrollIntoView({ block: "start" });
  };
  const showIndex = sortInHeader && !deferred && selected.size === 0 && sort !== "geo" && present.size > 1;
  const total = sorted?.length ?? 0;
  const pages = pageSize ? Math.max(1, Math.ceil(total / pageSize)) : 1;
  const current = Math.min(page, pages);
  const visible = sorted ? (pageSize ? sorted.slice((current - 1) * pageSize, current * pageSize) : sorted) : [];
  const from = total ? (pageSize ? (current - 1) * pageSize + 1 : 1) : 0;
  const to = pageSize ? Math.min(current * pageSize, total) : total;

  const filtered = !!(deferred || tag || favOnly);
  // El buscador queda siempre a la vista (fijo bajo la cabecera), también al desplazar
  const pageAllSelected = visible.length > 0 && visible.every((c) => (c as ListContact).priv || selected.has(c.id));
  const addToSelection = (list: ContactSummary[]) =>
    setSelected((prev) => {
      const next = new Map(prev);
      list.filter((c) => !(c as ListContact).priv).forEach((c) => next.set(c.id, c.isMine));
      return next;
    });
  const toggleOne = (c: ContactSummary) =>
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(c.id)) next.delete(c.id);
      else next.set(c.id, c.isMine);
      return next;
    });
  const togglePage = () => {
    if (pageAllSelected) {
      setSelected((prev) => {
        const next = new Map(prev);
        visible.forEach((c) => next.delete(c.id));
        return next;
      });
    } else addToSelection(visible);
  };
  async function selectWholeAgenda() {
    const all = await qc.fetchQuery({
      queryKey: ["contacts", "", ""],
      queryFn: () => api.get<ContactSummary[]>("/contacts"),
    });
    addToSelection(all);
    setSelMenu(false);
  }
  // Contactos con recordatorios pendientes (⏰ en la fila; con fondo rojo si alguno está vencido)
  const { data: reminders } = useReminders();
  const reminderState = useMemo(() => {
    const m = new Map<string, "pending" | "overdue">();
    const now = Date.now();
    for (const r of reminders ?? []) {
      if (!r.contactId) continue;
      if (new Date(r.dueAt).getTime() <= now) m.set(r.contactId, "overdue");
      else if (!m.has(r.contactId)) m.set(r.contactId, "pending");
    }
    return m;
  }, [reminders]);
  const notMine = [...selected.values()].filter((mine) => !mine).length;
  const bulk = useBulkActions({
    ids: [...selected.keys()], notMine, onClear: () => setSelected(new Map()), onMessage: showToast, filterTag: activeTag,
    onCombine: () => {
      const [a, b] = [...selected.keys()];
      nav(`/duplicates/merge?a=${a}&b=${b}&p=${a}&from=list`);
    },
  });

  return (
    <div className="space-y-4" ref={topRef}>
      {/* Buscador, etiquetas y barra de la lista: siempre visibles al desplazar */}
      <div className={`list-sticky banda-fija sticky z-[5] -mx-4 space-y-2 bg-slate-50 px-4 ${isApp ? "-mt-3 pt-0.5" : "-mt-4 pt-4"}`} style={{ top: "var(--header-h, 68px)" }}>
      <div className={`flex gap-2 ${showSearch ? "" : "hidden"}`}>
        <input id="buscador" className="input" placeholder="Buscar por nombre, email, teléfono…" value={q} onChange={(e) => setQ(e.target.value)} type="search" />
        <button
          type="button"
          className={`fav-toggle ${favOnly ? "is-on" : ""}`}
          onClick={() => { void haptic(); update({ fav: !favOnly, page: 1 }); }}
          aria-pressed={favOnly}
          aria-label={favOnly ? "Mostrar todos" : "Mostrar solo favoritos"}
          title={favOnly ? "Mostrando solo favoritos: toca para ver todos" : "Mostrar solo favoritos"}
        >
          <StarIcon filled={favOnly} />
        </button>
        {isApp && !pane && <button type="button" className="glass glass-btn" onClick={closeSearch} aria-label="Cerrar el buscador">✕</button>}
        {!isApp && <Link to="/contacts/new" className="btn-primary shrink-0">+ Nuevo</Link>}
      </div>

      {/* Filtro por etiquetas: las principales y, debajo, las subetiquetas de la elegida */}
      {tags && tags.length > 0 && (() => {
        const tree = tagTree(tags);
        const byId = new Map(tags.map((t) => [t.id, t]));
        // Cadena desde la raíz hasta la etiqueta activa
        const chain: string[] = [];
        for (let cur = tag ? byId.get(tag) : undefined; cur; cur = cur.parentId ? byId.get(cur.parentId) : undefined) chain.unshift(cur.id);
        const levels: { parent: string | null; items: typeof tree }[] = [{ parent: null, items: tree.filter((n) => n.depth === 0) }];
        for (const id of chain) {
          const kids = tree.filter((n) => n.tag.parentId === id);
          if (kids.length) levels.push({ parent: id, items: kids });
        }
        return (
          <div className="space-y-1">
            {levels.map((lv, i) => (
              <ScrollRow key={lv.parent ?? "root"} dep={tags.length} className="m3-subtabs tag-strip" role="tablist" label="Etiquetas">
                {i === 0 ? (
                  <>
                  {!showSearch && <TagChip strip tag={{ id: "", name: "★ Favoritos", color: "amber" }} active={favOnly} onClick={() => { void haptic(); update({ fav: !favOnly, page: 1 }); }} />}
                  <TagChip strip tag={{ id: "", name: allCount != null ? `Todos · ${allCount}` : "Todos", color: "slate" }} active={!tag} onClick={() => setTag("")} />
                  </>
                ) : (
                  <span className="tag-strip-label">↳ {byId.get(lv.parent!)?.name}</span>
                )}
                {lv.items.map((n) => (
                  <TagChip
                    strip
                    key={n.tag.id}
                    tag={{ ...n.tag, name: `${n.tag.name} · ${n.tag.totalCount}${n.childCount ? " ▸" : ""}` }}
                    active={chain.includes(n.tag.id)}
                    onClick={() => setTag(n.tag.id === tag ? (n.tag.parentId ?? "") : n.tag.id)}
                  />
                ))}
              </ScrollRow>
            ))}
          </div>
        );
      })()}

      {total > 0 && (!sortInHeader || selected.size > 0) && (
        <div className="pb-1.5 pt-1">
          <div className="flex min-h-11 items-center gap-2">
            {/* Selección: casilla + desplegable (agrupados, como en Gmail); en el móvil, solo con algo marcado */}
            <div className={`relative shrink-0 items-center rounded-lg border border-slate-300 bg-white ${narrow && selected.size === 0 ? "hidden" : "flex"}`}>
              <label className="flex cursor-pointer items-center py-2 pl-2.5 pr-1.5" title="Seleccionar los de esta página">
                <input
                  type="checkbox"
                  className="h-4 w-4 cursor-pointer"
                  checked={pageAllSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = !pageAllSelected && visible.some((c) => selected.has(c.id));
                  }}
                  onChange={togglePage}
                  aria-label="Seleccionar los de esta página"
                />
              </label>
              <button
                className="flex items-center self-stretch border-l border-slate-200 px-2 text-slate-600 hover:bg-slate-50"
                onClick={() => setSelMenu(!selMenu)}
                aria-label="Opciones de selección"
                aria-expanded={selMenu}
              >
                <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M5.2 7.2a.75.75 0 0 1 1.06 0L10 10.94l3.74-3.74a.75.75 0 1 1 1.06 1.06l-4.27 4.27a.75.75 0 0 1-1.06 0L5.2 8.26a.75.75 0 0 1 0-1.06Z" /></svg>
              </button>
              {selMenu && <div className="fixed inset-0 z-10" onClick={() => setSelMenu(false)} />}
              {selMenu && (
                <div ref={keepInView} className="absolute left-0 top-full z-20 mt-1 w-64 overflow-hidden rounded-xl menu-glass py-1 text-sm">
                  <button className="block w-full px-4 py-2.5 text-left hover:bg-slate-50" onClick={() => { addToSelection(visible); setSelMenu(false); }}>
                    Los de esta página ({visible.length})
                  </button>
                  {(filtered || pages > 1) && (
                    <button className="block w-full px-4 py-2.5 text-left hover:bg-slate-50" onClick={() => { addToSelection(data ?? []); setSelMenu(false); }}>
                      {filtered ? "Todos los del filtro" : "Todos los de la lista"} ({total})
                    </button>
                  )}
                  <button className="block w-full px-4 py-2.5 text-left hover:bg-slate-50" onClick={selectWholeAgenda}>
                    Toda la agenda
                  </button>
                  <button className="block w-full border-t border-slate-100 px-4 py-2.5 text-left text-slate-500 hover:bg-slate-50" onClick={() => { setSelected(new Map()); setSelMenu(false); }}>
                    Ninguno
                  </button>
                </div>
              )}
            </div>

            {selected.size > 0 ? (
              <>
                <span className="text-sm font-semibold text-indigo-900">
                  {selected.size}
                  <span className="hidden font-normal sm:inline"> {selected.size === 1 ? "seleccionado" : "seleccionados"}</span>
                </span>
                <div className="ml-auto">{bulk.buttons}</div>
                <button className="btn-ghost shrink-0 px-2 text-base leading-none text-slate-500" onClick={() => setSelected(new Map())} aria-label="Quitar la selección" title="Quitar la selección">✕</button>
              </>
            ) : (
              <>
                <span className="flex-1" />
                <label className="flex shrink-0 items-center gap-1.5 text-xs text-slate-500">
                  <span>Ordenar por</span>
                  <Select className="input w-auto max-w-[10rem] py-1 text-xs" value={sort} onChange={(e) => changeSort(e.target.value as SortId)} aria-label="Ordenar por">
                    {sortOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </Select>
                </label>
                <label className={`hidden shrink-0 items-center gap-1.5 text-xs text-slate-500 ${narrow ? "" : "sm:flex"}`}>
                  <span>Mostrar</span>
                  <Select className="input w-auto py-1 text-xs" value={pageSize} onChange={(e) => changePageSize(Number(e.target.value))}>
                    {PAGE_SIZES.map((n) => <option key={n} value={n}>{n || "Todos"}</option>)}
                  </Select>
                </label>
              </>
            )}
          </div>
          {selected.size > 0 && bulk.panelView}
          {selected.size === 0 && sort === "geo" && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-1 text-[11px] text-slate-500">
              {geoStatuses.map((g) => (
                <span key={g} className="flex items-center gap-1"><GeoIcon status={g} /> {geoStatusLabels[g]}</span>
              ))}
            </div>
          )}
        </div>
      )}

      </div>

      {dupCount > 0 && !isApp && (
        <Link to="/duplicates" className="max-sm:hidden flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 hover:bg-amber-100">
          <span>👥</span>
          <span className="flex-1">
            Hay <strong>{dupCount}</strong> {dupCount === 1 ? "grupo" : "grupos"} de posibles duplicados
          </span>
          <span className="font-medium">Revisar y combinar ›</span>
        </Link>
      )}

      {isLoading && <p className="text-slate-500">Cargando…</p>}
      {error && <p className="text-red-600">{(error as Error).message}</p>}
      {sorted && sorted.length === 0 && (
        <div className="card text-center text-slate-500">
          {favOnly && !q && !tag ? "Aún no tienes favoritos. Márcalos con la ☆ de su ficha." : q || tag || favOnly ? "Sin resultados." : (
            <>Aún no tienes contactos. Crea el primero con «+ Nuevo» o <Link to="/import" className="text-indigo-700 underline">importa un .vcf</Link>.</>
          )}
        </div>
      )}

      {showIndex && <LetterIndex present={present} onJump={jumpLetter} />}
      <ul className={`divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white empty:hidden `}>
        {visible.map((c, i) => {
          const pv = (c as ListContact).priv;
          const to = pv ? `/privado/${pv.rowId}` : `/contacts/${c.id}`;
          const l = letters.get(c.id);
          const header = l && (i === 0 || letters.get(visible[i - 1]!.id) !== l);
          return (
          <Fragment key={c.id}>
          {header && (
            <li id={`letra-${l}`} style={{ scrollMarginTop: "calc(var(--header-h, 0px) + 118px)" }} className="bg-slate-50 px-4 py-1 text-xs font-bold text-indigo-800">
              {l === "#" && sort !== "display" ? `# · sin ${sortOptions.find((o) => o.id === sort)!.label.toLowerCase()} o con otros signos` : l}
            </li>
          )}
          <li>
            <SwipeRow
              {...(() => {
                const p = swipeProps(
                  { label: "Escribir", icon: "chat", color: "#4338ca", run: () => swipe.write(c) },
                  { label: "Llamar", icon: "phone", color: "#047857", run: () => swipe.call(c) },
                );
                return { ...p, enabled: p.enabled && selected.size === 0 && !pv };
              })()}
              onStart={() => { if (!pv) swipe.prefetch(c.id); }}
            >
            <div className={`crow flex items-center ${selected.has(c.id) ? "is-sel" : ""}`}>
            {!isApp && !pv && (
              <label className="flex cursor-pointer items-center self-stretch pl-4 pr-1" aria-label={`Seleccionar ${c.displayName}`}>
                <input type="checkbox" className="h-4 w-4 cursor-pointer" checked={selected.has(c.id)} onChange={() => toggleOne(c)} />
              </label>
            )}
            <Link to={to} replace={swapDetail} className={`flex min-w-0 flex-1 items-center gap-3 py-3 pr-1 ${isApp || pv ? "pl-4" : "pl-2"}`}>
              {isApp && !pv ? (
                <SelectableAvatar
                  selecting={selected.size > 0}
                  checked={selected.has(c.id)}
                  label={c.displayName}
                  onToggle={() => toggleOne(c)}
                >
                  <Avatar id={c.id} name={c.displayName} hasPhoto={c.hasPhoto} version={c.updatedAt} />
                </SelectableAvatar>
              ) : (
                <Avatar id={c.id} name={c.displayName} hasPhoto={c.hasPhoto} version={c.updatedAt} />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate font-medium">{c.displayName}</span>
                  {pv && <span className={pv.level === 2 ? "text-red-600" : "text-blue-600"} title={pv.level === 2 ? "Más privado" : "Privado"}><LockIcon className="h-3.5 w-3.5" /></span>}
                  <ReminderMark count={reminderState.has(c.id) ? 1 : 0} overdue={reminderState.get(c.id) === "overdue"} />
                </div>
                {(sort === "family" || sort === "given" || sort === "nickname") && sortText(c, sort) && sortText(c, sort) !== c.displayName && (
                  <div className="truncate text-xs text-indigo-700/80">{sort === "nickname" ? `«${c.nickname}»` : sort === "family" ? `${c.familyName}, ${c.givenName}`.replace(/, $/, "") : sortText(c, sort)}</div>
                )}
                <div className="truncate text-sm text-slate-500">
                  {(tag ? [c.phone, c.email] : [c.organization]).filter(Boolean).join(" · ")}
                </div>
                {c.tags.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {c.tags.map((t) => <TagChip key={t.id} tag={withPath(t)} small />)}
                  </div>
                )}
              </div>
            </Link>
            {!isApp && !pane && !pv && <ListWebLinks webs={c.webs} />}
            <Link to={to} replace={swapDetail} tabIndex={-1} aria-hidden="true" className="flex items-center gap-3 self-stretch pl-2 pr-1">
              {!pv && c.hasHistory && <span className="shrink-0 text-indigo-500"><HistoryIcon className="h-5 w-5" title="Tiene cambios en el historial" /></span>}
              {!pv && <GeoIcon status={c.geo} />}
            </Link>
            {!pv && <ListFavoriteButton contact={c} />}
            </div>
            </SwipeRow>
          </li>
          </Fragment>
          );
        })}
      </ul>



      {pageSize > 0 && total > pageSize && <p className="text-center text-xs text-slate-500">{from}–{to} de {total}{activeTag ? ` con «${activeTag.name}»` : ""}</p>}
      <Pager page={current} pages={pages} onPage={goPage} />

      {swipe.node}
      {toast && (
        <div className="above-dock fixed inset-x-0 bottom-6 z-30 flex justify-center px-4">
          <div className="rounded-full bg-slate-900/90 px-4 py-2 text-center text-sm text-white shadow-lg" role="status">{toast}</div>
        </div>
      )}
    </div>
  );
}

/** Fila de etiquetas que se desplaza de lado; con flechas de cristal si hay más a un lado. */
function ScrollRow({ className, dep, children, role, label }: { className: string; dep?: unknown; children: React.ReactNode; role?: string; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { more, slide } = useScrollMore(ref, dep);
  return (
    <div className="relative">
      <div ref={ref} className={`${className} no-bar`} role={role} aria-label={label}>{children}</div>
      {more.left && <button type="button" className="subtabs-more is-left is-mid" onClick={() => slide(-1)} aria-label="Ver etiquetas anteriores"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg></button>}
      {more.right && <button type="button" className="subtabs-more is-right is-mid" onClick={() => slide(1)} aria-label="Ver más etiquetas"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></button>}
    </div>
  );
}
