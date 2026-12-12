import { ErrorBoundary } from "./ErrorBoundary";
import { Emo } from "./Icon";
import { useTrackHistory } from "../lib/nav";
import { useOverdueCount } from "./Reminders";
import { ForcedPasswordChange } from "./UsersSettings";
import { keepInView } from "../lib/keepInView";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { Dock, DupAccessory, useOpenSearch } from "./Dock";
import { useStuckBands } from "../lib/glass";
import { APP_NAME, APP_VERSION, type DuplicateGroup } from "@agendario/shared";
import { api } from "../lib/api";
import { useLogout, useMe } from "../lib/auth";
import { DiskAlertBanner } from "./StorageSettings";
import { BetaBadge } from "./BetaBadge";
import { useGiftsToBuy, usePendingGifts } from "../lib/gifts";
import { ModeSelector, useColorThemeFromPrefs, useThemeIcon } from "./Personalize";
import { UserAvatar } from "./UserAvatar";
import { AboutModal } from "./About";
import { ChangelogModal } from "./Changelog";
import { OfflineBanner } from "./OfflineBanner";
import { RegalarioIcon } from "./RegalarioIcon";

/** Cada sección con su tono: Contactos índigo, Fechas ámbar, Duplicados lila. */
const tones = {
  indigo: "text-indigo-800",
  amber: "text-amber-900",
  violet: "text-violet-800",
  rose: "text-rose-800",
  red: "text-red-800",
} as const;
/** Control segmentado: la sección activa es una pastilla elevada con su tono. */
const link = (tone: keyof typeof tones) => ({ isActive }: { isActive: boolean }) =>
  `relative whitespace-nowrap rounded-full px-3 py-2 text-sm lg:px-3.5 ${isActive ? `is-on font-bold ${tones[tone]}` : "font-medium text-slate-700 hover:bg-indigo-500/10"}`;
const titles: [RegExp, string][] = [
  [/^\/$/, "Contactos"], [/^\/gifts/, "Regalos"], [/^\/upcoming/, "Fechas"], [/^\/reminders/, "Avisos"],
  [/^\/duplicates/, "Duplicados"], [/^\/settings/, "Ajustes"], [/^\/notes/, "Últimas notas"], [/^\/projects/, "Proyectos"], [/^\/tags/, "Etiquetas"], [/^\/trash/, "Papelera"],
];

/** Número de grupos de posibles duplicados (para el aviso del menú). */
export function useDuplicateCount() {
  const { data } = useQuery({
    queryKey: ["duplicates"],
    queryFn: () => api.get<DuplicateGroup[]>("/duplicates"),
    staleTime: 60_000,
  });
  return data?.length ?? 0;
}

function MoreMenu() {
  const [open, setOpen] = useState(false);
  const [about, setAbout] = useState(false);
  const [news, setNews] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const { data: me } = useMe();
  const logout = useLogout();

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const item = "flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-slate-800 hover:bg-indigo-500/10";
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        className="glass glass-btn pl-1 pr-1.5 lg:pr-3"
        onClick={() => setOpen(!open)}
        aria-label="Menú"
        aria-expanded={open}
      >
        <UserAvatar me={me} size={34} />
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
        <span className="hidden text-sm lg:inline">Menú</span>
      </button>
      {open && (
        <div ref={keepInView} className="glass is-dense absolute left-0 top-full z-20 mt-2 max-h-[calc(100dvh-90px)] w-72 overflow-y-auto rounded-3xl py-1">
          <Link to="/settings" className="flex items-center gap-3 px-4 py-3 hover:bg-indigo-500/10">
            <UserAvatar me={me} size={40} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-slate-800">{me?.name}</span>
              <span className="block truncate text-xs text-slate-500">{me?.email}</span>
            </span>
          </Link>
          <div className="px-3 pb-2"><ModeSelector compact /></div>
          <div className="my-1 border-t border-slate-100" />
          <Link to="/projects" className={item}><Emo e="🗂️" /> Proyectos</Link>
          <Link to="/notes" className={item}><Emo e="📝" /> Últimas notas</Link>
          <Link to="/tags" className={item}><Emo e="🏷️" /> Etiquetas</Link>
          <Link to="/trash" className={item}><Emo e="🗑️" /> Papelera</Link>
          <Link to="/settings" className={item}><Emo e="⚙️" /> Ajustes</Link>
          <div className="my-1 border-t border-slate-100" />
          <button className={item} onClick={() => { setOpen(false); setAbout(true); }}><Emo e="📒" /> <span className="min-w-0 flex-1">Acerca de Agendario</span><span className="shrink-0 text-xs text-slate-500">· {APP_VERSION}</span></button>
          <button className={`${item} text-red-700`} onClick={logout}><Emo e="🚪" /> Salir</button>
          <p className="px-4 pb-1.5 pt-1 text-xs text-slate-500 sm:hidden">{APP_NAME} v{APP_VERSION}</p>
        </div>
      )}
      {about && <AboutModal onClose={() => setAbout(false)} onNews={() => { setAbout(false); setNews(true); }} />}
      {news && <ChangelogModal onClose={() => setNews(false)} />}
    </div>
  );
}

export function Layout() {
  const dupCount = useDuplicateCount();
  useColorThemeFromPrefs();
  const icon = useThemeIcon();
  const inGifts = useLocation().pathname.startsWith("/gifts");
  useTrackHistory();
  const location = useLocation();
  // Altura real de la cabecera: las barras fijas de cada página se pegan justo debajo
  const headerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty("--header-h", `${el.getBoundingClientRect().height}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const pendingGifts = usePendingGifts().data?.length ?? 0;
  const overdue = useOverdueCount();
  const { data: me } = useMe();
  const gifts = useGiftsToBuy();
  useStuckBands(location.pathname + location.search);
  useEffect(() => {
    const on = () => document.documentElement.classList.toggle("hdr-scrolled", window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [location.pathname]);
  const nav = useNavigate();
  const openSearch = useOpenSearch();
  const title = titles.find(([re]) => re.test(location.pathname))?.[1] ?? "";
  const showDupBand = dupCount > 0 && !location.pathname.startsWith("/duplicates") && !me?.mustChangePassword;
  useEffect(() => { document.documentElement.classList.toggle("has-dup-band", showDupBand); }, [showDupBand]);
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col">
      {/* Barra flotante de cristal. El cristal va en una capa propia para que el menú también desenfoque la página */}
      <div ref={headerRef} className="lg-webhead sticky top-0 z-10 px-2.5 pb-1.5 pt-2">
      <header className="relative isolate flex h-15 items-center gap-2 rounded-full px-2">
        <span className="glass absolute inset-0 -z-10 rounded-full" aria-hidden="true" />
        <MoreMenu />
        <Link to="/" className="flex shrink-0 items-center gap-2" title={inGifts ? `Regalario · by ${APP_NAME}` : APP_NAME}>
          {inGifts ? <RegalarioIcon className="h-9 w-9" /> : <img src={icon} alt="" className="h-9 w-9" />}
          {inGifts ? (
            <span className="hidden flex-col items-start leading-[1.05] lg:flex">
              <span className="text-[17px] font-bold tracking-tight text-indigo-950">Regalario</span>
              <span className="text-[11px] font-semibold text-slate-500">by {APP_NAME}</span>
            </span>
          ) : (
            <span className="hidden flex-col items-start leading-none lg:flex">
              <span className="text-[17px] font-semibold tracking-tight text-indigo-900">{APP_NAME}</span>
              <BetaBadge size="xs" />
            </span>
          )}
        </Link>
        <OfflineBanner />
        <span className="min-w-0 flex-1 truncate text-center text-[17px] font-semibold text-slate-900 sm:hidden">{title}</span>
        <span className="w-11 shrink-0 sm:hidden" aria-hidden="true" />
        {/* Buscador siempre a mano: al entrar en él se va a Contactos con el cursor en su buscador. Se oculta si no cabe. */}
        <div className="@container hidden min-w-0 flex-[1_1_0] sm:block">
          <label className="relative mx-auto hidden w-full max-w-xs @[9rem]:block">
            <span className="sr-only">Buscar contacto</span>
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
            <input type="search" className="input !h-9 w-full !rounded-full !py-0 pl-9 text-sm" placeholder="Buscar contacto…" autoComplete="off" onFocus={() => openSearch()} />
          </label>
        </div>
        <nav className="lg-webnav ml-auto hidden min-w-0 gap-0.5 overflow-x-auto rounded-full p-1 sm:flex">
          <NavLink to="/" end className={link("indigo")}>Contactos</NavLink>
          <NavLink to="/gifts" className={link("rose")}>Regalos</NavLink>
          <NavLink to="/upcoming" className={link("amber")} title={[gifts.title, pendingGifts ? `${pendingGifts} comprado(s) sin marcar como regalado` : ""].filter(Boolean).join(" · ") || undefined}>
            Fechas
            {gifts.count > 0 && (
              <span className={`ml-1 rounded-full px-1.5 py-px text-[10px] font-semibold text-white ${gifts.red ? "bg-red-600" : "bg-amber-500"}`}>🎁{gifts.count}</span>
            )}
            {pendingGifts > 0 && <span className="ml-1 rounded-full bg-rose-500 px-1.5 py-px text-[10px] font-semibold text-white">🛍️{pendingGifts}</span>}
          </NavLink>
          <NavLink to="/reminders" className={link("red")} title="Avisos">
            Avisos
            {overdue > 0 && <span className="ml-1 rounded-full bg-red-600 px-1.5 py-px text-[10px] font-semibold text-white" title={`${overdue} aviso(s) para ya`}>{overdue}</span>}
          </NavLink>
          {/* Solo cuando hay duplicados (o se está en esa pantalla) */}
          {(dupCount > 0 || location.pathname.startsWith("/duplicates")) && (
            <NavLink to="/duplicates" className={link("violet")} title="Buscar y combinar duplicados">
              Duplicados
              {dupCount > 0 && (
                <span className="ml-1 rounded-full bg-amber-500 px-1.5 py-px text-[10px] font-semibold text-white">{dupCount}</span>
              )}
            </NavLink>
          )}
        </nav>
      </header>
      <DiskAlertBanner />
      </div>
      <main className={`flex-1 p-4 pt-2.5 sm:pb-10 ${showDupBand ? "pb-40" : "pb-28"}`}>
        {me?.mustChangePassword ? <ForcedPasswordChange me={me} /> : <ErrorBoundary resetKey={location.pathname}><Outlet /></ErrorBoundary>}
      </main>
      {/* Versión: siempre visible, abajo a la derecha */}
      <div className="pointer-events-none fixed bottom-2 right-2.5 z-0 max-sm:hidden select-none rounded-md bg-white/85 px-2 py-0.5 text-xs font-medium text-slate-500 ring-1 ring-slate-200">
        {APP_NAME} v{APP_VERSION}
      </div>
      {/* En el móvil, las secciones van abajo como en la app */}
      <div className="sm:hidden">
        <Dock />
        {showDupBand && <DupAccessory count={dupCount} onClick={() => void nav("/duplicates")} />}
      </div>
    </div>
  );
}
