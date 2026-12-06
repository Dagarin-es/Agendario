import { useEffect, useState, type RefObject } from "react";

/**
 * Señal de que hay más a los lados de una fila que se desplaza (pestañas, etiquetas):
 * `more.left/right` dicen si se puede seguir en cada sentido y `slide` la mueve. `dep` fuerza a revisar cuando cambia el contenido.
 */
export function useScrollMore(ref: RefObject<HTMLElement | null>, dep?: unknown) {
  const [more, setMore] = useState({ left: false, right: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setMore((m) => {
      const n = { left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 };
      return n.left === m.left && n.right === m.right ? m : n;
    });
    check();
    el.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => { el.removeEventListener("scroll", check); window.removeEventListener("resize", check); };
  }, [ref, dep]);
  const slide = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * 160, behavior: "smooth" });
  return { more, slide };
}
