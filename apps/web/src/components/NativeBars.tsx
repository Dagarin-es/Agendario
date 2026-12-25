/** Barras nativas del iPad y el iPhone: traduce la sección actual a pestañas y botones del sistema (sustituye a Dock y a la cabecera). */
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { apiUrl } from "../lib/api";
import { APP_NAME, APP_VERSION } from "@agendario/shared";
import { useLogout, useMe } from "../lib/auth";
import { numbered } from "../lib/nativeDialogs";
import { getServer, iosDevice } from "../lib/platform";
import { getTheme, onThemeChange, setTheme, type ThemeMode } from "../lib/theme";
import { initials } from "../lib/format";
import { useGiftsToBuy, usePendingGifts } from "../lib/gifts";
import { giftSortOptions, useGiftSort, type GiftSort } from "../lib/giftSort";
import { haptic } from "../lib/native";
import { useBarItemsOfPage, useNativeBars, type BarItem } from "../lib/nativeBars";
import { useGoTab } from "../lib/nav";
import { sortOptions, useSortPref, type SortId } from "../lib/sort";
import { lockVault, useVaultLevel } from "../lib/vault";
import { useOpenSearch } from "./Dock";
import { useOverdueCount } from "./Reminders";

const sections = [
  { id: "/", title: "Contactos", symbol: "person.crop.circle.fill" },
  { id: "/gifts", title: "Regalos", symbol: "gift.fill" },
  { id: "/upcoming", title: "Fechas", symbol: "calendar" },
  { id: "/reminders", title: "Avisos", symbol: "bell.fill" },
];

/** Las pestañas van abajo en el iPhone (también tumbado) y en una ventana estrecha del iPad. */
const tabsBelow = () => iosDevice === "iPhone" || window.innerWidth < 600;

export function NativeBars({ title, tabTitle, back, contactsActive, sort, giftSort, add }: {
  title: string; tabTitle: string; back: boolean; contactsActive: boolean; sort: boolean; giftSort: boolean; add: boolean;
}) {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const goTab = useGoTab();
  const openSearch = useOpenSearch();
  const { data: me } = useMe();
  const vault = useVaultLevel();
  const [order, setOrder] = useSortPref();
  const [giftOrder, setGiftOrder] = useGiftSort();
  const logout = useLogout();
  const [mode, setMode] = useState<ThemeMode>(getTheme());
  useEffect(() => onThemeChange(setMode), []);
  const page = useBarItemsOfPage();
  const gifts = useGiftsToBuy().count + (usePendingGifts().data?.length ?? 0);
  const overdue = useOverdueCount();
  const count: Record<string, number> = { "/upcoming": gifts, "/reminders": overdue };
  // Con las pestañas abajo (iPhone o ventana estrecha) el título de la sección cabe arriba; con ellas arriba, sobra
  const [narrow, setNarrow] = useState(tabsBelow);
  useEffect(() => {
    const on = () => setNarrow(tabsBelow());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);

  // Al bajar por la ficha, el nombre del contacto ocupa el sitio del título
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    const read = () => setCovered(document.documentElement.classList.contains("ficha-moving"));
    read();
    const watch = new MutationObserver(read);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => watch.disconnect();
  }, []);

  // El menú de tu foto: lo mismo que la hoja de la web (AppShell › MenuSheet)
  const go = (title: string, symbol: string, to: string) => ({ title, symbol, onSelect: () => void nav(to) });
  const account = numbered([
    { title: [me?.name, getServer().replace(/^https?:\/\//, "")].filter(Boolean).join(" · "), row: true, items: ([["Claro", "sun.max", "light"], ["Oscuro", "moon", "dark"], ["Auto", "circle.lefthalf.filled", "auto"]] as const).map(([title, symbol, m]) => ({ title, symbol, checked: mode === m, onSelect: () => setTheme(m) })) },
    { items: [go("Proyectos", "folder", "/projects"), go("Últimas notas", "note.text", "/notes"), go("Etiquetas", "tag", "/tags"), go("Papelera", "trash", "/trash"), go("Ajustes", "gearshape", "/settings")] },
    { items: [
      { title: "Cambiar de servidor", symbol: "arrow.triangle.2.circlepath", onSelect: () => window.dispatchEvent(new Event("agendario-change-server")) },
      { title: `Acerca de ${APP_NAME}`, subtitle: `Versión ${APP_VERSION}`, symbol: "info.circle", onSelect: () => window.dispatchEvent(new Event("agendario-about")) },
    ] },
    { items: [{ title: "Salir", symbol: "rectangle.portrait.and.arrow.right", danger: true, onSelect: () => void logout() }] },
  ]);
  const left: BarItem[] = back
    ? [{ id: "atras", label: "Atrás", symbol: "chevron.backward", onSelect: () => void nav(-1) }]
    : [{ id: "cuenta", label: "Tu cuenta y más opciones", initials: initials(me?.name ?? "") || "?", ...(me?.avatar ? { image: apiUrl(`/auth/avatar?size=thumb&v=${me.avatar}`) } : {}), menu: account.sections, onSelect: account.run }];
  const right: BarItem[] = [
    ...(vault ? [{ id: "bloquear", label: "Bloquear", symbol: "lock.open.fill", onSelect: lockVault }] : []),
    ...page,
    ...(sort ? [{ id: "orden", label: "Ordenar por", symbol: "line.3.horizontal.decrease", menu: [{ items: sortOptions.map((o) => ({ id: o.id, title: o.label, checked: o.id === order })) }], onSelect: (o?: string) => { if (o) setOrder(o as SortId); } }] : []),
    ...(giftSort ? [{ id: "orden-regalos", label: "Ordenar por", symbol: "line.3.horizontal.decrease", menu: [{ items: giftSortOptions.map((o) => ({ id: o.id, title: o.label, checked: o.id === giftOrder })) }], onSelect: (o?: string) => { if (o) setGiftOrder(o as GiftSort); } }] : []),
    ...(add ? [{ id: "nuevo", label: "Nuevo contacto", symbol: "plus", prominent: true, onSelect: () => { void haptic(); void nav("/contacts/new"); } }] : []),
  ];
  const selected = contactsActive ? "/" : sections.find((s) => (s.id === "/" ? pathname === "/" : pathname.startsWith(s.id)))?.id;

  useNativeBars(true, {
    title: covered ? "" : title || (narrow ? tabTitle : ""),
    ...(selected ? { selected } : {}),
    tabs: [...sections.map((s) => ({ ...s, ...(count[s.id] ? { badge: String(count[s.id]) } : {}) })), { id: "buscar", title: "Buscar", symbol: "magnifyingglass" }],
    left, right,
    onTab: (id) => {
      if (id === "buscar") return openSearch();
      void haptic();
      // Tocar la pestaña en la que ya estás sube al principio, como en las apps de Apple
      if (id === pathname) return void window.scrollTo({ top: 0, behavior: "smooth" });
      goTab(id);
    },
  });
  return null;
}
