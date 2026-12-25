import { VaultLockButton } from "./Vault";
import { Emo } from "./Icon";
import { ErrorBoundary } from "./ErrorBoundary";
import { useTrackHistory } from "../lib/nav";
import { ForcedPasswordChange } from "./UsersSettings";
import { keepInView } from "../lib/keepInView";
/**
 * Marco de la app de Android con Material 3 (Material You): barra superior con el título grande de la
 * sección, banda de navegación inferior fija y translúcida (los destinos al alcance del pulgar; tu foto
 * abre la hoja con el resto), aviso de duplicados encima de la banda y botón flotante.
 * La web sigue usando Layout; las páginas son las mismas.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from "react-router";
import { APP_NAME, APP_VERSION, classifyShare } from "@agendario/shared";
import { useDuplicateCount } from "./Layout";
import { useLogout, useMe } from "../lib/auth";
import { DiskAlertBanner } from "./StorageSettings";
import { TestModeBanner } from "./TestMode";
import { Dock, DupAccessory } from "./Dock";
import { useStuckBands } from "../lib/glass";
import { getServer, isAndroid, isApp, isIOS } from "../lib/platform";
import { onIncoming } from "../lib/iosSystem";
import { useQueryClient } from "@tanstack/react-query";
import { NativeBars } from "./NativeBars";
import { haptic } from "../lib/native";
import { ModeSelector, useColorThemeFromPrefs, useThemeIcon } from "./Personalize";
import { UserAvatar } from "./UserAvatar";
import { AboutModal } from "./About";
import { ChangelogModal } from "./Changelog";
import { ContactListPage } from "../pages/ContactList";
import { OfflineBanner } from "./OfflineBanner";
import { sortOptions, useSortPref } from "../lib/sort";
import { giftSortOptions, useGiftSort } from "../lib/giftSort";

// ---------- Iconos (24 px, trazo, estilo Material Symbols) ----------
const I = ({ d, filled, className = "h-6 w-6" }: { d: ReactNode; filled?: boolean; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={filled ? 0 : 1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);
export const icons = {
  contacts: (f?: boolean) => (
    <I filled={f} d={f ? <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-4 0-7 2-7 4.5V21h14v-2.5C19 16 16 14 12 14Z" /> : <><circle cx="12" cy="8" r="3.6" /><path d="M5 20.5v-1.8C5 16.1 8.1 14.5 12 14.5s7 1.6 7 4.2v1.8" /></>} />
  ),
  event: (f?: boolean) => (
    <I filled={f} d={f ? <path d="M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2H7Zm-2 8h14v10H5V10Zm9 3v4h4v-4h-4Z" /> : <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /><rect x="13.5" y="13.5" width="3.5" height="3.5" rx="0.6" /></>} />
  ),
  merge: (f?: boolean) => (
    <I filled={f} d={<><circle cx="8.5" cy="9" r="3.2" fill={f ? "currentColor" : "none"} /><circle cx="15.5" cy="9" r="3.2" fill={f ? "currentColor" : "none"} opacity={f ? 0.6 : 1} /><path d="M3.5 19.5c0-2.6 2.2-4.5 5-4.5s5 1.9 5 4.5M10.5 19.5c0-2.6 2.2-4.5 5-4.5s5 1.9 5 4.5" stroke="currentColor" strokeWidth={1.9} fill="none" /></>} />
  ),
  more: (f?: boolean) => <I filled={f} d={<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth={2} />} />,
  gift: (f?: boolean) => (
    <I filled={f} d={f ? <path d="M20 7h-2.2A3 3 0 0 0 12 3.8 3 3 0 0 0 6.2 7H4a1 1 0 0 0-1 1v3a1 1 0 0 0 1 1h7V7h2v5h7a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1Zm-11-.1a1 1 0 1 1 1-1V7H9a1 1 0 0 1 0-.1Zm6 .1h-1V5.9a1 1 0 1 1 1 1.1ZM4 13v6a2 2 0 0 0 2 2h5v-8Zm9 8h5a2 2 0 0 0 2-2v-6h-7Z" /> : <><rect x="3.5" y="7.5" width="17" height="4.5" rx="1" /><path d="M5 12v7.5a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V12M12 7.5V21M12 7.5S10.5 3.5 8.2 4.3C6 5 7.3 7.5 9 7.5M12 7.5s1.5-4 3.8-3.2C18 5 16.7 7.5 15 7.5" /></>} />
  ),
  alarm: (f?: boolean) => (
    <I filled={f} d={f ? <path d="M12 4a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Zm1 4v4.6l3.2 1.9-1 1.7-4.2-2.5V8h2ZM3.3 6.6 6.8 3.6l1.3 1.5-3.5 3ZM20.7 6.6l-1.3 1.5-3.5-3 1.3-1.5Z" /> : <><circle cx="12" cy="12.8" r="7.7" /><path d="M12 8.6v4.4l2.8 1.7M3.8 6.6l3.4-2.9M20.2 6.6l-3.4-2.9" /></>} />
  ),
  back: () => <I d={<path d="M19 12H5M11 18l-6-6 6-6" />} />,
  add: () => <I d={<path d="M12 5v14M5 12h14" strokeWidth={2.2} />} />,
};

const tabs = [
  { to: "/", end: true, label: "Contactos", icon: icons.contacts },
  { to: "/gifts", label: "Regalos", icon: icons.gift },
  { to: "/upcoming", label: "Fechas", icon: icons.event },
  { to: "/reminders", label: "Avisos", icon: icons.alarm },
] as const;

const titles: [RegExp, string][] = [
  [/^\/$/, "Contactos"],
  [/^\/gifts\/lists\/new/, "Nueva lista"],
  [/^\/gifts\/lists\//, "Lista de deseos"],
  [/^\/gifts\/remote/, "Lista de otra persona"],
  [/^\/gifts/, "Regalos"],
  [/^\/share-gift/, "Añadir idea de regalo"],
  [/^\/share-place/, "Guardar dirección"],
  [/^\/share-profile/, "Guardar enlace"],
  [/^\/upcoming/, "Fechas"],
  [/^\/reminders/, "Avisos"],
  [/^\/menu/, "Menú"],
  [/^\/notes/, "Últimas notas"],
  [/^\/projects\//, "Proyecto"],
  [/^\/projects/, "Proyectos"],
  [/^\/duplicates\/merge/, "Combinar"],
  [/^\/duplicates/, "Duplicados"],
  [/^\/contacts\/new/, "Nuevo contacto"],
  [/^\/contacts\/[^/]+\/edit/, "Editar contacto"],
  [/^\/contacts\/[^/]+\/history/, "Historial"],
  [/^\/contacts\//, "Contacto"],
  [/^\/settings/, "Ajustes"],
  [/^\/tags/, "Etiquetas"],
  [/^\/trash/, "Papelera"],
  [/^\/import/, "Importar"],
  [/^\/call-log/, "Registro de llamadas"],
];

/** Páginas del menú de usuario: la barra muestra «← Agendario › Sección» en una sola línea. */
const menuPages: [RegExp, string, string][] = [
  [/^\/settings/, "⚙️", "Ajustes"],
  [/^\/notes/, "📝", "Últimas notas"],
  [/^\/projects/, "🗂️", "Proyectos"],
  [/^\/call-log/, "📞", "Registro de llamadas"],
  [/^\/tags/, "🏷️", "Etiquetas"],
  [/^\/trash/, "🗑️", "Papelera"],
];

function useMedia(q: string) {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const f = () => setM(mq.matches);
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, [q]);
  return m;
}

/** Teclado abierto: la ventana encoge bastante respecto a su altura máxima (Android redimensiona la WebView). */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let max = window.innerHeight;
    let width = window.innerWidth;
    const on = () => {
      if (window.innerWidth !== width) { width = window.innerWidth; max = window.innerHeight; } // giro o plegado
      max = Math.max(max, window.innerHeight);
      const focused = document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement;
      setOpen(focused && window.innerHeight < max - 140);
    };
    window.addEventListener("resize", on);
    window.visualViewport?.addEventListener("resize", on);
    document.addEventListener("focusout", () => setTimeout(on, 120));
    return () => { window.removeEventListener("resize", on); window.visualViewport?.removeEventListener("resize", on); };
  }, []);
  return open;
}

export function AppShell() {
  const location = useLocation();
  const nav = useNavigate();
  useTrackHistory();
  const { data: me } = useMe();
  const dupCount = useDuplicateCount();
  const [about, setAbout] = useState(false);
  const [news, setNews] = useState(false);
  useColorThemeFromPrefs();
  const icon = useThemeIcon();
  const headerRef = useRef<HTMLElement>(null);
  const [params, setParams] = useSearchParams();
  const menuOpen = params.get("menu") === "1";
  const openMenu = () => { void haptic(); const n = new URLSearchParams(params); n.set("menu", "1"); setParams(n); };
  const isTab = tabs.some((t) => location.pathname === t.to);
  const tabTitle = tabs.find((t) => location.pathname === t.to)?.label;
  const title = titles.find(([re]) => re.test(location.pathname))?.[1] ?? APP_NAME;
  const menuPage = menuPages.find(([re]) => re.test(location.pathname));
  // Pantalla ancha (Galaxy Fold abierto, tablet): barra lateral y lista + ficha en dos paneles
  const wide = useMedia("(min-width: 600px)");
  const kb = useKeyboardOpen();
  useEffect(() => { document.documentElement.classList.toggle("kb-open", kb); }, [kb]);
  // Lista y ficha a la vez solo si la ficha tiene sitio (con menos, queda aplastada)
  const roomy = useMedia("(min-width: 720px)");
  const twoPane = roomy && (location.pathname === "/" || /^\/contacts\/(?!new$)[^/]+$/.test(location.pathname));

  // «Acerca de» se abre desde la pestaña del menú (que es una página)
  useEffect(() => {
    const on = () => setAbout(true);
    window.addEventListener("agendario-about", on);
    return () => window.removeEventListener("agendario-about", on);
  }, []);
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty("--header-h", `${el.getBoundingClientRect().height}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el, { box: "border-box" }) /* también si solo cambia su margen interior (al girar el iPhone) */;
    return () => ro.disconnect();
  }, []);
  // La barra superior cambia de tono al desplazarse (como en Material 3)
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => { const v = window.scrollY > 40; setScrolled(v); document.documentElement.classList.toggle("hdr-scrolled", v); };
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  // «Compartir» desde otra app → Añadir idea de regalo
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ text?: string; title?: string }>).detail;
      // Google Maps → dirección; perfil de una red social → web del contacto; lo demás → idea de regalo
      const kind = classifyShare(d.text, d.title);
      const ruta = kind === "maps" ? "share-place" : kind === "social" ? "share-profile" : "share-gift";
      nav(`/${ruta}?${new URLSearchParams({ text: d.text ?? "", title: d.title ?? "" })}`);
    };
    // «Compartir» una imagen desde la galería → foto o portada de un contacto
    const img = () => nav("/share-image");
    window.addEventListener("agendario-share-image", img);
    window.addEventListener("agendario-share", on);
    const open = (e: Event) => nav((e as CustomEvent<string>).detail);
    window.addEventListener("agendario-open", open);
    // iOS: puede llegar antes de que esto esté en pantalla (la app se abre desde un aviso o un widget)
    const offIncoming = isIOS ? onIncoming((x) => ("path" in x ? void nav(x.path) : on(new CustomEvent(x.event, { detail: x.detail })))) : undefined;
    return () => { offIncoming?.(); window.removeEventListener("agendario-share", on); window.removeEventListener("agendario-open", open); window.removeEventListener("agendario-share-image", img); };
  }, [nav]);

  // «Hecho» o «Posponer» desde la notificación (iOS): la lista de avisos, al día
  const queries = useQueryClient();
  useEffect(() => {
    const on = () => void queries.invalidateQueries({ queryKey: ["reminders"] });
    window.addEventListener("agendario-avisos-cambio", on);
    return () => window.removeEventListener("agendario-avisos-cambio", on);
  }, [queries]);

  useStuckBands(location.pathname + location.search);
  // «Duplicados» no es una sección: si los hay, sale un accesorio sobre la píldora
  const showDupBand = dupCount > 0 && !kb && !location.pathname.startsWith("/duplicates") && !me?.mustChangePassword;
  useEffect(() => { document.documentElement.classList.toggle("has-dup-band", showDupBand && !wide); }, [showDupBand, wide]);
  const onContacts = location.pathname === "/";

  // Botones de la derecha de la cabecera (para centrar el título de las pestañas en el móvil)
  const showSort = (onContacts || (twoPane && location.pathname.startsWith("/contacts/"))) && !wide;
  const showGiftSort = location.pathname === "/gifts" && !params.get("vista") && !wide;
  const showAdd = onContacts || twoPane;
  const showSpacer = isTab && !wide && !onContacts && location.pathname !== "/gifts";
  // En Fechas › Citas la página pone aquí «Hoy» y «Nueva cita»
  const citas = location.pathname === "/upcoming" && params.get("vista") === "citas";
  const rightCount = Number(showSort) + Number(showGiftSort) + Number(showAdd) + (citas ? 2 : Number(showSpacer));
  return (
    <div className={`m3 flex min-h-dvh flex-col ${wide && !isIOS ? "pl-[calc(88px+var(--sal,0px))]" : ""}`}>
      {/* Cabecera sin barra: tu foto (menú) o «atrás» y, a la derecha, los botones de cristal de cada sección */}
      <header ref={headerRef} data-vault-tap className={`lg-header sticky top-0 z-20 px-3.5 ${isIOS ? "ios-header" : "pt-[var(--sat)]"}`}>
      {isIOS ? (
        /* iPad: los botones y las pestañas son nativos; aquí solo queda su hueco y los avisos */
        <>
          <NativeBars title={isTab || twoPane ? "" : menuPage?.[2] ?? title} tabTitle={tabTitle ?? ""} back={!isTab && !twoPane} contactsActive={location.pathname.startsWith("/contacts/")} sort={showSort} giftSort={showGiftSort} add={showAdd} />
          <OfflineBanner />
          <h1 className="sr-only">{title}</h1>
        </>
      ) : (
      <div className="flex h-16 items-center gap-2">
        {isTab || twoPane ? (
          <button type="button" className="glass glass-btn" onClick={openMenu} aria-label="Tu cuenta y más opciones" aria-haspopup="dialog">
            <UserAvatar me={me} size={32} />
          </button>
        ) : (
          <button type="button" className="glass glass-btn" onClick={() => nav(-1)} aria-label="Atrás">{icons.back()}</button>
        )}
        <OfflineBanner />
        {menuPage ? (
          <span className="flex min-w-0 flex-1 items-center gap-2 text-[19px] font-semibold tracking-tight text-slate-900">
            <button className="-mx-1 shrink-0 rounded-full px-1 active:bg-indigo-100" onClick={openMenu} aria-label="Volver al menú">{APP_NAME}</button>
            <span className="crumb-arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>
            </span>
            <span className="min-w-0 truncate"><span aria-hidden="true"><Emo e={menuPage[1]} /></span> {menuPage[2]}</span>
          </span>
        ) : isTab && !twoPane ? (
          /* Pestañas (móvil): el título va siempre aquí, centrado y en grande. Los huecos de la izquierda igualan los botones de la derecha para que quede centrado de verdad */
          <>
            {Array.from({ length: Math.max(0, rightCount - 1) }, (_, i) => <span key={i} className="w-11 shrink-0" aria-hidden="true" />)}
            <span data-vault-tap className="lg-header-title is-fixed min-w-0 flex-1 truncate text-center text-[34px] font-bold leading-[1.15] tracking-[-0.02em] text-slate-900">{tabTitle}</span>
            {rightCount === 0 && <span className="w-11 shrink-0" aria-hidden="true" />}
          </>
        ) : (
          <span data-vault-tap className="min-w-0 flex-1 truncate text-center text-[17px] font-semibold text-slate-900">{twoPane ? APP_NAME : /^\/contacts\/(?!new$)[^/]+$/.test(location.pathname) ? "" : title}</span>
        )}
        <VaultLockButton />
        <div id="header-actions" className="flex shrink-0 gap-2 empty:hidden" />
        {showSort && <SortMenu />}
        {showGiftSort && <GiftSortMenu />}
        {showAdd && (
          <Link to="/contacts/new" onClick={() => void haptic()} className="glass glass-btn" aria-label="Nuevo contacto">{icons.add()}</Link>
        )}
        {showSpacer && !citas && <span className="w-11 shrink-0" aria-hidden="true" />}
        <h1 className="sr-only">{title}</h1>
      </div>
      )}
      <DiskAlertBanner />
      <TestModeBanner />
      </header>

      {me?.mustChangePassword ? (
        <main className="flex-1 px-4 py-4">
          <ForcedPasswordChange me={me} />
        </main>
      ) : twoPane ? (
        <main className={`grid flex-1 grid-cols-[minmax(280px,360px)_minmax(0,1fr)] ${isIOS ? "ios-panes" : ""}`}>
          <div className="h-[calc(100dvh-var(--header-h,56px))] overflow-y-auto border-r border-slate-200/70 px-3 pb-6" style={isIOS ? undefined : { ["--header-h" as string]: "0px" }}>
            <ContactListPage pane />
          </div>
          <div className="two-pane-detail h-[calc(100dvh-var(--header-h,56px))] overflow-y-auto px-4 pb-6 pt-1">
            {location.pathname === "/" ? (
              <div className={`flex h-full flex-col items-center justify-center gap-3 text-center text-slate-400 ${isIOS ? "ios-empty" : ""}`}>
                <img src={icon} alt="" className="h-16 w-16 opacity-60" />
                <p>Elige un contacto para ver su ficha</p>
              </div>
            ) : (
              <ErrorBoundary resetKey={location.pathname}><Outlet /></ErrorBoundary>
            )}
          </div>
        </main>
      ) : (
        <main className={`flex-1 px-4 pt-1 ${isIOS ? `ios-main ${showDupBand ? "ios-dup" : ""}` : wide ? "pb-8" : showDupBand ? "pb-[calc(156px+var(--sab))]" : "pb-[calc(100px+var(--sab))]"}`}>
          <ErrorBoundary resetKey={location.pathname}><Outlet /></ErrorBoundary>
        </main>
      )}

      {!isIOS && <Dock rail={wide} hidden={kb} contactsActive={twoPane && location.pathname.startsWith("/contacts/")} />}
      {showDupBand && <DupAccessory count={dupCount} onClick={() => { void haptic(); nav("/duplicates"); }} className={wide && !isIOS ? "!bottom-3 !left-[calc(100px+var(--sal,0px))]" : ""} />}
      {menuOpen && <MenuSheet onClose={() => nav(-1)} />}

      {about && <AboutModal onClose={() => setAbout(false)} onNews={() => { setAbout(false); setNews(true); }} />}
      {news && <ChangelogModal onClose={() => setNews(false)} />}
    </div>
  );
}

/** «Ordenar por» en la cabecera (pestaña Contactos en el móvil). */
function SortMenu() {
  const [sort, setSort] = useSortPref();
  return <HeaderSortMenu options={sortOptions} value={sort} onChange={setSort} />;
}

/** «Ordenar por» en la cabecera (pestaña Regalos · Regalar, en el móvil). */
function GiftSortMenu() {
  const [sort, setSort] = useGiftSort();
  return <HeaderSortMenu options={giftSortOptions} value={sort} onChange={setSort} />;
}

function HeaderSortMenu<T extends string>({ options, value: sort, onChange: setSort }: { options: readonly { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const [open, setOpen] = useState(false);
  const label = options.find((o) => o.id === sort)?.label ?? "";
  return (
    <div className="relative">
      <button type="button" className="glass glass-btn" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} aria-label={`Ordenar por ${label}`} title={`Ordenar por ${label}`}>
        <svg viewBox="0 0 24 24" className="h-5.5 w-5.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4" /></svg>
      </button>
      {open && <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />}
      {open && (
        <div ref={keepInView} role="menu" className="glass is-dense absolute right-0 top-full z-40 mt-2 w-60 overflow-hidden rounded-3xl py-1">
          {options.map((o) => (
            <button key={o.id} role="menuitemradio" aria-checked={sort === o.id} className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm ${sort === o.id ? "font-semibold text-indigo-800" : "text-slate-700"} active:bg-indigo-100`} onClick={() => { setSort(o.id); setOpen(false); }}>
              {o.label} {sort === o.id && <span aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Hoja de cristal del menú (se abre desde tu foto; «atrás» la cierra). */
function MenuSheet({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const logout = useLogout();
  const { data: me } = useMe();
  const item = "flex min-h-[52px] w-full items-center gap-4 rounded-full px-4 text-left text-base active:bg-indigo-100";
  return (
    <>
      <div className="lg-scrim" onClick={onClose} />
      <div className="lg-sheet glass is-dense space-y-1" role="dialog" aria-modal="true" aria-label="Menú">
      <Link replace to="/settings" className="mb-3 flex items-center gap-3 rounded-3xl px-3 py-2 active:bg-indigo-100">
        <UserAvatar me={me} size={56} />
        <span className="min-w-0">
          <span className="block text-lg font-medium">{me?.name}</span>
          <span className="block truncate text-sm text-slate-500">{me?.email} · {getServer().replace(/^https?:\/\//, "")}</span>
        </span>
      </Link>
      <div className="mb-2 px-2"><ModeSelector /></div>
      <Link replace to="/projects" className={item}><Emo e="🗂️" /> Proyectos</Link>
      <Link replace to="/notes" className={item}><Emo e="📝" /> Últimas notas</Link>
      {isAndroid && <Link replace to="/call-log" className={item}><Emo e="📞" /> Registro de llamadas</Link>}
      <Link replace to="/tags" className={item}><Emo e="🏷️" /> Etiquetas</Link>
      <Link replace to="/trash" className={item}><Emo e="🗑️" /> Papelera</Link>
      <Link replace to="/settings" className={item}><Emo e="⚙️" /> Ajustes</Link>
      <div className="my-1 h-px bg-slate-200" />
      {isApp && <button className={item} onClick={() => window.dispatchEvent(new Event("agendario-change-server"))}><Emo e="🔁" /> Cambiar de servidor</button>}
      <button className={item} onClick={() => { onClose(); window.dispatchEvent(new Event("agendario-about")); }}><Emo e="📒" /> <span className="min-w-0 flex-1">Acerca de {APP_NAME}</span><span className="shrink-0 text-sm font-normal text-slate-500">· {APP_VERSION}</span></button>
      <button className={`${item} text-red-700`} onClick={() => void logout()}><Emo e="🚪" /> Salir</button>
      </div>
    </>
  );
}
