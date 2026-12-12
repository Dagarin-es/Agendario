/** Preferencias y comportamiento de la interfaz de cristal. */
import { useEffect } from "react";

const KEY = "agendario-sin-transparencia";

export function reducedTransparency() {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}
export function applyTransparency(on = reducedTransparency()) {
  document.documentElement.classList.toggle("solid", on);
}
export function setReducedTransparency(on: boolean) {
  try { if (on) localStorage.setItem(KEY, "1"); else localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ }
  applyTransparency(on);
}

/**
 * Marca con `is-stuck` las barras fijas (`.banda-fija`) cuando están pegadas bajo la cabecera y hay contenido
 * pasando por debajo: solo entonces se pinta la lámina de cristal que las une con la cabecera.
 */
export function useStuckBands(resetKey: string) {
  useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      document.querySelectorAll<HTMLElement>(".banda-fija").forEach((el) => {
        const pane = el.closest<HTMLElement>(".overflow-y-auto");
        const scrolled = pane ? pane.scrollTop : window.scrollY;
        const from = pane ? pane.getBoundingClientRect().top : 0;
        const stuck = scrolled > 4 && el.getBoundingClientRect().top - from <= (parseFloat(getComputedStyle(el).top) || 0) + 1;
        el.classList.toggle("is-stuck", stuck);
      });
    };
    const on = () => { if (!frame) frame = requestAnimationFrame(check); };
    // En captura: también el desplazamiento de las columnas (pantallas anchas)
    document.addEventListener("scroll", on, { capture: true, passive: true });
    window.addEventListener("resize", on);
    const later = window.setTimeout(on, 300);
    on();
    return () => {
      document.removeEventListener("scroll", on, { capture: true });
      window.removeEventListener("resize", on);
      window.clearTimeout(later);
      cancelAnimationFrame(frame);
    };
  }, [resetKey]);
}
