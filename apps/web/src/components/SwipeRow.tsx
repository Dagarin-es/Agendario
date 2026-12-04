import { useRef, useState, type ReactNode } from "react";
import { haptic } from "../lib/native";
import { Icon } from "./Icon";
import type { SwipeAction } from "../lib/swipePrefs";

const EDGE = 24; // zona de los bordes de la pantalla (gestos del sistema, índice de letras)
const LOCK = 10; // px antes de decidir si es horizontal o vertical

/**
 * Fila que se desliza con el dedo: la fila sigue al dedo sobre un fondo de color con su icono.
 * Pasado ~35 % del ancho (o con un gesto rápido) se dispara la acción del lado; si no, vuelve a su sitio.
 * Solo con el dedo (no con el ratón) y sin tocar los bordes de la pantalla.
 */
export function SwipeRow({ enabled, left, right, onStart, children, className = "" }: {
  enabled: boolean;
  /** Acción al deslizar hacia la izquierda (fondo a la derecha) */
  left?: SwipeAction;
  /** Acción al deslizar hacia la derecha (fondo a la izquierda) */
  right?: SwipeAction;
  /** Al empezar a deslizar (para ir leyendo el contacto) */
  onStart?: () => void;
  children: ReactNode;
  className?: string;
}) {
  const [dx, setDx] = useState(0);
  const [anim, setAnim] = useState(false);
  const st = useRef<{ id: number; x: number; y: number; t: number; locked: boolean; width: number; crossed: boolean } | null>(null);
  const swiped = useRef(false);
  if (!enabled) return <div className={className}>{children}</div>;

  const reset = () => { st.current = null; setAnim(true); setDx(0); };
  const act = dx < 0 ? left : right;
  const progress = Math.min(1, Math.abs(dx) / ((st.current?.width ?? 320) * 0.35));
  return (
    <div className={`relative overflow-hidden ${className}`}>
      {dx !== 0 && act && (
        <div
          className="absolute inset-y-0 flex items-center justify-end gap-2 px-5 text-sm font-semibold text-white"
          // Solo ocupa el hueco que deja la fila: así la fila conserva el fondo del recuadro donde está
          style={{ background: act.color, left: dx < 0 ? undefined : 0, right: dx < 0 ? 0 : undefined, width: Math.abs(dx), overflow: "hidden", whiteSpace: "nowrap", opacity: 0.35 + 0.65 * progress, flexDirection: dx < 0 ? "row" : "row-reverse" }}
          aria-hidden="true"
        >
          <span>{act.label}</span>
          <span style={{ transform: `scale(${0.8 + 0.4 * progress})` }}><Icon name={act.icon} size={26} /></span>
        </div>
      )}
      <div
        className="relative"
        style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: anim ? "transform .2s ease-out" : "none", touchAction: "pan-y" }}
        onTransitionEnd={() => setAnim(false)}
        onClickCapture={(e) => { if (swiped.current) { e.preventDefault(); e.stopPropagation(); swiped.current = false; } }}
        onPointerDown={(e) => {
          if (e.pointerType !== "touch" || !e.isPrimary) return;
          const w = e.currentTarget.getBoundingClientRect().width;
          if (e.clientX < EDGE || e.clientX > window.innerWidth - EDGE) return;
          swiped.current = false;
          st.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), locked: false, width: w, crossed: false };
          setAnim(false);
        }}
        onPointerMove={(e) => {
          const s = st.current;
          if (!s || e.pointerId !== s.id) return;
          const mx = e.clientX - s.x, my = e.clientY - s.y;
          if (!s.locked) {
            if (Math.abs(my) > LOCK && Math.abs(my) > Math.abs(mx)) { st.current = null; return; } // es desplazar la lista
            if (Math.abs(mx) < LOCK) return;
            if (!(mx < 0 ? left : right)) return; // sin acción de ese lado
            s.locked = true;
            try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* el navegador ya lo tiene */ }
            onStart?.();
          }
          const allowed = mx < 0 ? !!left : !!right;
          const v = allowed ? mx : 0;
          const crossed = Math.abs(v) > s.width * 0.35;
          if (crossed && !s.crossed) void haptic();
          s.crossed = crossed;
          setDx(Math.max(-s.width * 0.6, Math.min(s.width * 0.6, v)));
        }}
        onPointerUp={(e) => {
          const s = st.current;
          if (!s || e.pointerId !== s.id) return;
          if (!s.locked) { st.current = null; return; }
          const mx = e.clientX - s.x;
          const speed = Math.abs(mx) / Math.max(1, performance.now() - s.t);
          const go = Math.abs(mx) > s.width * 0.35 || (speed > 0.6 && Math.abs(mx) > 60);
          const a = mx < 0 ? left : right;
          swiped.current = true;
          reset();
          if (go && a) { void haptic(); a.run(); }
        }}
        onPointerCancel={() => { if (st.current?.locked) reset(); else st.current = null; }}
      >
        {children}
      </div>
    </div>
  );
}
