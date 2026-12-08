/** Barra inferior de cristal (app y web en el móvil): las cuatro secciones en una píldora y «Buscar» aparte. */
import { NavLink, useLocation, useNavigate } from "react-router";
import type { ReactNode } from "react";
import { useGiftsToBuy, usePendingGifts } from "../lib/gifts";
import { useOverdueCount } from "./Reminders";
import { useGoTab } from "../lib/nav";
import { haptic } from "../lib/native";
import { isLite } from "../lib/platform";

const S = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{children}</svg>;
const allSections = [
  { to: "/", end: true, label: "Contactos", icon: <S><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-6.5 8-6.5s8 2.1 8 6.5z" /></S> },
  { to: "/gifts", label: "Regalos", icon: <S><path d="M3 8h8v4H3zM13 8h8v4h-8zM4.5 13.5H11V21H4.5zM13 13.5h6.5V21H13zM11 7C8 7 6.5 5.8 7.2 4.2 8 2.4 10.6 3.3 11 7zm2 0c3 0 4.5-1.2 3.8-2.8C16 2.4 13.4 3.3 13 7z" /></S> },
  { to: "/upcoming", label: "Fechas", icon: <S><path d="M7 2h2v2h6V2h2v2h2a2 2 0 012 2v13a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2h2zM5 10v9h14v-9z" /><path d="M12.5 13H17v4.5h-4.5z" /></S> },
  { to: "/reminders", label: "Avisos", icon: <S><path d="M12 2.5a6.5 6.5 0 016.5 6.5v4l2 3.5v1h-17v-1l2-3.5V9A6.5 6.5 0 0112 2.5zM9.5 19h5a2.5 2.5 0 01-5 0z" /></S> },
];

// Lite (primera prueba): solo Contactos; Regalos, Fechas y Avisos llegan después
const sections = isLite ? allSections.slice(0, 1) : allSections;

/** Ir a Contactos y dejar el cursor en el buscador. */
export function useOpenSearch() {
  const nav = useNavigate();
  const { pathname, search } = useLocation();
  return () => {
    void haptic();
    const params = new URLSearchParams(pathname === "/" ? search : "");
    params.set("buscar", "1");
    params.delete("menu");
    // Si el buscador ya está en la página (oculto), se muestra y se enfoca dentro del propio toque: así sale el teclado.
    const now = document.getElementById("buscador") as HTMLInputElement | null;
    if (now) { now.parentElement?.classList.remove("hidden"); now.focus(); window.scrollTo({ top: 0 }); }
    void nav({ pathname: "/", search: `?${params}` }, { replace: pathname === "/" });
    if (now) return;
    // Viniendo de otra sección, se espera a que la lista se pinte.
    let tries = 0;
    const focus = () => {
      const el = document.getElementById("buscador") as HTMLInputElement | null;
      el?.focus();
      if (el && document.activeElement === el) window.scrollTo({ top: 0 });
      else if (tries++ < 40) window.setTimeout(focus, 30);
    };
    focus();
  };
}

export function Dock({ hidden = false, rail = false, contactsActive = false }: { hidden?: boolean; rail?: boolean; contactsActive?: boolean }) {
  const goTab = useGoTab();
  const openSearch = useOpenSearch();
  const gifts = useGiftsToBuy();
  const pending = usePendingGifts().data?.length ?? 0;
  const overdue = useOverdueCount();
  const badge = (to: string) => (to === "/upcoming" ? gifts.count + pending || null : to === "/reminders" ? overdue || null : null);
  return (
    <div className={rail ? "lg-rail" : `lg-dock ${hidden ? "is-hidden" : ""}`}>
      <nav className="lg-pill glass" aria-label="Navegación principal">
        {sections.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} aria-label={t.label} onClick={(e) => { e.preventDefault(); void haptic(); goTab(t.to); }} className={`lg-item ${t.to === "/" && contactsActive ? "is-on" : ""}`}>
            {t.icon}
            <span className="lg-label">{t.label}</span>
            {badge(t.to) && <span className={`lg-badge ${t.to === "/upcoming" && !gifts.red ? "bg-amber-600" : "bg-red-600"}`}>{badge(t.to)}</span>}
          </NavLink>
        ))}
      </nav>
      <button type="button" className="lg-search glass glass-btn" onClick={openSearch} aria-label="Buscar">
        <svg viewBox="0 0 24 24" className="h-6.5 w-6.5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
      </button>
    </div>
  );
}

export function DupAccessory({ count, onClick, className = "" }: { count: number; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={`lg-accessory glass ${className}`}>
      <svg viewBox="0 0 24 24" className="h-5.5 w-5.5 shrink-0 text-amber-700" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><circle cx="9" cy="12" r="6" /><circle cx="15" cy="12" r="6" /></svg>
      <span className="min-w-0 flex-1 truncate text-left"><strong>{count} {count === 1 ? "duplicado" : "duplicados"}</strong> {count === 1 ? "detectado" : "detectados"}</span>
      <strong className="shrink-0 text-indigo-800">Revisar</strong>
    </button>
  );
}
