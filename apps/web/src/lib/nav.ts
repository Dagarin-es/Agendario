import { useCallback, useEffect } from "react";
import { useLocation, useNavigate } from "react-router";

/**
 * Qué pantalla hay en cada entrada del historial. Sirve para que «atrás» no se llene de repetidas:
 * si la pantalla a la que hay que volver es la de antes, se vuelve de verdad en vez de sustituir
 * la actual (que dejaba dos copias y obligaba a pulsar atrás varias veces).
 */
const KEY = "agendario-pila";
const stack: string[] = (() => {
  try { return JSON.parse(sessionStorage.getItem(KEY) ?? "[]") as string[]; } catch { return []; }
})();

const index = () => (window.history.state as { idx?: number } | null)?.idx ?? 0;
const pathOf = (url: string) => url.split("?")[0]!;
const same = (entry: string | undefined, target: string) =>
  !!entry && (target.includes("?") ? entry === target : pathOf(entry) === target);

/** Se pone una vez en el marco de la app (web y APK). */
export function useTrackHistory() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    const i = index();
    stack[i] = pathname + search;
    try { sessionStorage.setItem(KEY, JSON.stringify(stack.slice(0, i + 20))); } catch { /* sin almacenamiento */ }
  }, [pathname, search]);
}

/** Salir de una pantalla (guardar, borrar…) hacia `target`. Devuelve true si ha sido un «atrás». */
export function useLeaveTo() {
  const nav = useNavigate();
  return useCallback((target: string, state?: unknown) => {
    const i = index();
    if (i > 0 && same(stack[i - 1], target)) { void nav(-1); return true; }
    void nav(target, { replace: true, state });
    return false;
  }, [nav]);
}

/**
 * Pestañas de la barra inferior: desde Contactos se apila (atrás vuelve a Contactos);
 * entre las demás se sustituye, y «Contactos» vuelve a la lista que ya estaba debajo.
 */
export function useGoTab() {
  const nav = useNavigate();
  const { pathname } = useLocation();
  return useCallback((target: string) => {
    if (pathname === target) return;
    if (pathname === "/") return void nav(target);
    if (target === "/") {
      const i = index();
      for (let k = i - 1; k >= 0; k--) if (stack[k] && pathOf(stack[k]!) === "/") return void nav(k - i);
    }
    void nav(target, { replace: true });
  }, [nav, pathname]);
}
