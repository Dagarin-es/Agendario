/** Preferencias y comportamiento de la interfaz de cristal. */
import { useEffect, useState } from "react";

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

/** La píldora inferior se encoge al bajar y vuelve a crecer al subir o arriba del todo. */
export function useShrinkOnScroll(resetKey: string) {
  const [small, setSmall] = useState(false);
  useEffect(() => {
    setSmall(false);
    let last = window.scrollY;
    const on = () => {
      const y = window.scrollY;
      if (y < 60) setSmall(false);
      else if (y > last + 6) setSmall(true);
      else if (y < last - 6) setSmall(false);
      else return;
      last = y;
    };
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [resetKey]);
  useEffect(() => { document.documentElement.classList.toggle("dock-small", small); }, [small]);
  return small;
}
