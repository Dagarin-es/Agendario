import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";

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
  const target = (x: number, y: number, from: number) => {
    const els = items();
    let best = from;
    let bestD = Infinity;
    els.forEach((el, i) => {
      const r = el.getBoundingClientRect();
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
      setSt({ from: st.from, over: target(e.clientX, e.clientY, st.from), dx: e.clientX - start.current.x, dy: e.clientY - start.current.y });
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
  return (
    <span {...props} className={`select-none rounded px-1 text-base leading-none text-slate-400 hover:bg-slate-100 hover:text-slate-700 ${props.className ?? ""}`} aria-hidden={undefined}>⠿</span>
  );
}
