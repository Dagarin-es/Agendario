import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { isIOS } from "../lib/platform";

/**
 * Reordenar arrastrando un asa, con ratón o con el dedo (eventos de puntero: funciona igual en la web y en la APK).
 * La tarjeta que se arrastra sigue al puntero y la que hay debajo se marca; al soltar se llama a onMove(desde, hasta).
 * Con el teclado: el asa enfocada admite flecha arriba/abajo.
 */
export function useSortable(count: number, onMove: (from: number, to: number) => void) {
  const root = useRef<HTMLElement | null>(null);
  const [st, setSt] = useState<{ from: number; over: number; dx: number; dy: number } | null>(null);
  const start = useRef({ x: 0, y: 0 });

  const items = () => (root.current ? [...root.current.querySelectorAll<HTMLElement>(":scope > [data-sort-item]")] : []);
  const target = (x: number, y: number, from: number, dx: number, dy: number) => {
    const els = items();
    let best = from;
    let bestD = Infinity;
    els.forEach((el, i) => {
      const rr = el.getBoundingClientRect();
      // la tarjeta arrastrada se ha movido con el puntero: se usa su sitio original para no tapar a las demás
      const ox = i === from ? dx : 0, oy = i === from ? dy : 0;
      const r = { left: rr.left - ox, right: rr.right - ox, top: rr.top - oy, bottom: rr.bottom - oy, width: rr.width, height: rr.height };
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) { best = i; bestD = -1; return; }
      if (bestD < 0) return;
      const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  };

  const handleProps = (i: number) => ({
    role: "button" as const,
    tabIndex: 0,
    "aria-label": "Mover: arrastra, o usa flecha arriba y abajo",
    title: "Arrastra para cambiar el orden",
    style: { touchAction: "none", cursor: st ? "grabbing" : "grab" } as CSSProperties,
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== undefined && e.button > 0) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      start.current = { x: e.clientX, y: e.clientY };
      setSt({ from: i, over: i, dx: 0, dy: 0 });
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (!st) return;
      const dx = e.clientX - start.current.x, dy = e.clientY - start.current.y;
      setSt({ from: st.from, over: target(e.clientX, e.clientY, st.from, st.dx, st.dy), dx, dy });
    },
    onPointerUp: () => {
      if (st && st.over !== st.from) onMove(st.from, st.over);
      setSt(null);
    },
    onPointerCancel: () => setSt(null),
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.key === "ArrowUp" && i > 0) { e.preventDefault(); onMove(i, i - 1); }
      if (e.key === "ArrowDown" && i < count - 1) { e.preventDefault(); onMove(i, i + 1); }
    },
  });

  const itemProps = (i: number) => {
    const dragging = st?.from === i;
    const isOver = !!st && st.over === i && st.from !== i;
    return {
      "data-sort-item": "",
      style: dragging
        ? ({ transform: `translate(${st!.dx}px, ${st!.dy}px)`, zIndex: 30, position: "relative", boxShadow: "0 12px 28px rgb(15 23 42 / .25)", opacity: 0.96, pointerEvents: "none", transition: "none" } as CSSProperties)
        : undefined,
      className: isOver ? "sort-over" : "",
    };
  };

  return { rootRef: (el: HTMLElement | null) => { root.current = el; }, handleProps, itemProps, dragging: !!st };
}

/** Asa ⠿ para arrastrar (el componente que la use le pasa handleProps). */
export function DragHandle(props: React.HTMLAttributes<HTMLSpanElement>) {
  const el = useRef<HTMLSpanElement>(null);
  // En iOS, mantener el dedo en el asa seleccionaba el texto de al lado. Solo lo evita anular el toque, y React
  // escucha «touchstart» en modo pasivo (no deja anularlo): por eso se escucha aquí a mano. Arrastrar va por eventos de puntero.
  useEffect(() => {
    const e = el.current;
    if (!isIOS || !e) return;
    const stop = (ev: TouchEvent) => ev.preventDefault();
    e.addEventListener("touchstart", stop, { passive: false });
    return () => e.removeEventListener("touchstart", stop);
  }, []);
  return (
    <span ref={el} {...props} className={`inline-flex h-10 w-9 shrink-0 select-none items-center justify-center rounded-lg normal-case leading-none tracking-normal text-slate-400 hover:bg-slate-100 hover:text-slate-700 active:bg-slate-100 ${props.className ?? ""}`} aria-hidden={undefined}>
      <svg viewBox="0 0 16 24" className="h-6 w-4" fill="currentColor" aria-hidden="true">{[5, 12, 19].map((y) => [4, 12].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.9" />))}</svg>
    </span>
  );
}
