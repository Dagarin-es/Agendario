/** Barras nativas del iPad: traduce la sección actual a pestañas y botones del sistema (sustituye a Dock y a la cabecera). */
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { apiUrl } from "../lib/api";
import { useMe } from "../lib/auth";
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

export function NativeBars({ title, tabTitle, back, contactsActive, sort, giftSort, add, onMenu }: {
  title: string; tabTitle: string; back: boolean; contactsActive: boolean; sort: boolean; giftSort: boolean; add: boolean; onMenu: () => void;
}) {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const goTab = useGoTab();
  const openSearch = useOpenSearch();
  const { data: me } = useMe();
  const vault = useVaultLevel();
  const [order, setOrder] = useSortPref();
  const [giftOrder, setGiftOrder] = useGiftSort();
  const page = useBarItemsOfPage();
  const gifts = useGiftsToBuy().count + (usePendingGifts().data?.length ?? 0);
  const overdue = useOverdueCount();
  const count: Record<string, number> = { "/upcoming": gifts, "/reminders": overdue };
  // Con las pestañas abajo (iPhone o ventana estrecha) el título de la sección cabe arriba; con ellas arriba, sobra
  const [narrow, setNarrow] = useState(() => window.innerWidth < 600);
  useEffect(() => {
    const on = () => setNarrow(window.innerWidth < 600);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);

  const left: BarItem[] = back
    ? [{ id: "atras", label: "Atrás", symbol: "chevron.backward", onSelect: () => void nav(-1) }]
    : [{ id: "cuenta", label: "Tu cuenta y más opciones", initials: initials(me?.name ?? "") || "?", ...(me?.avatar ? { image: apiUrl(`/auth/avatar?size=thumb&v=${me.avatar}`) } : {}), onSelect: onMenu }];
  const right: BarItem[] = [
    ...(vault ? [{ id: "bloquear", label: "Bloquear", symbol: "lock.open.fill", onSelect: lockVault }] : []),
    ...page,
    ...(sort ? [{ id: "orden", label: "Ordenar por", symbol: "line.3.horizontal.decrease", menu: sortOptions.map((o) => ({ id: o.id, title: o.label, checked: o.id === order })), onSelect: (o?: string) => { if (o) setOrder(o as SortId); } }] : []),
    ...(giftSort ? [{ id: "orden-regalos", label: "Ordenar por", symbol: "line.3.horizontal.decrease", menu: giftSortOptions.map((o) => ({ id: o.id, title: o.label, checked: o.id === giftOrder })), onSelect: (o?: string) => { if (o) setGiftOrder(o as GiftSort); } }] : []),
    ...(add ? [{ id: "nuevo", label: "Nuevo contacto", symbol: "plus", prominent: true, onSelect: () => { void haptic(); void nav("/contacts/new"); } }] : []),
  ];
  const selected = contactsActive ? "/" : sections.find((s) => (s.id === "/" ? pathname === "/" : pathname.startsWith(s.id)))?.id;

  useNativeBars(true, {
    title: title || (narrow ? tabTitle : ""),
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
