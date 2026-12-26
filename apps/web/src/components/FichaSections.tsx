import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { fichaSections, type FichaLayout, type FichaSection } from "@agendario/shared";
import { haptic } from "../lib/native";
import { openMenu as openNativeMenu } from "../lib/nativeDialogs";
import { isApp, isIOS } from "../lib/platform";

/** La ficha de siempre: trabajadores a todo lo ancho y, debajo, dos columnas. */
const DEFAULT: FichaLayout = [
  { id: "employees", full: true, col: 0 },
  { id: "gifts", full: false, col: 0 },
  { id: "relationships", full: false, col: 0 },
  { id: "reminders", full: false, col: 1 },
  { id: "dates", full: false, col: 1 },
  { id: "events", full: false, col: 1 },
];

const complete = (saved?: FichaLayout): FichaLayout => {
  const seen = new Set<FichaSection>();
  const list = (saved ?? []).filter((x) => fichaSections.includes(x.id) && !seen.has(x.id) && seen.add(x.id));
  return [...list, ...DEFAULT.filter((x) => !seen.has(x.id))];
};

/** En iOS, mantener el dedo seleccionaba texto y desplazaba la página: hay que anular el toque a mano (como en DragHandle). */
const stopTouch = (e: TouchEvent) => e.preventDefault();
const gripRef = (el: HTMLButtonElement | null) => {
  if (!isIOS || !el) return;
  el.addEventListener("touchstart", stopTouch, { passive: false });
  return () => el.removeEventListener("touchstart", stopTouch);
};

/** Dónde se soltaría la sección que se arrastra. */
type Drop = { id: FichaSection; after: boolean } | { group: number; col: number };

/**
 * 3.4 · Secciones de la ficha reordenables con un asa, guardadas por contacto.
 * Botón derecho sobre el asa (o mantenerla pulsada sin moverla): ancho y «restablecer».
 */
export function FichaSections({ layout, canEdit, parts, onSave }: { layout?: FichaLayout; canEdit: boolean; parts: Partial<Record<FichaSection, ReactNode>>; onSave: (v: FichaLayout | undefined) => void }) {
  const items = complete(layout);
  const [drag, setDrag] = useState<{ id: FichaSection; dx: number; dy: number; drop: Drop | null } | null>(null);
  const [menu, setMenu] = useState<{ id: FichaSection; x: number; y: number } | null>(null);
  const press = useRef<{ id: FichaSection; x: number; y: number; scroll: number; moved: boolean; timer: number; touch: boolean } | null>(null);

  // Grupos: cada sección a todo lo ancho va sola; las de media pantalla seguidas se reparten en dos columnas
  const groups: ({ full: FichaLayout[number] } | { cols: FichaLayout })[] = [];
  for (const it of items) {
    if (!parts[it.id]) continue;
    if (it.full) { groups.push({ full: it }); continue; }
    const last = groups.at(-1);
    if (last && "cols" in last) last.cols.push(it);
    else groups.push({ cols: [it] });
  }

  const scrollTop = () => (document.querySelector(".two-pane-detail")?.scrollTop ?? 0) + window.scrollY;
  const openMenu = (id: FichaSection, x: number, y: number, grip: Element) => {
    clearTimeout(press.current?.timer);
    press.current = null;
    setDrag(null);
    if (isIOS) void haptic();
    // En el iPad, el menú de Apple; en lo demás, el de siempre
    openNativeMenu(grip, [{ items: [{ title: "Restablecer orden original", symbol: "arrow.counterclockwise", onSelect: () => onSave(undefined) }] }], () => setMenu({ id, x, y }));
  };

  const dropAt = (x: number, y: number, id: FichaSection): Drop | null => {
    const el = document.elementFromPoint(x, y);
    const sec = el?.closest<HTMLElement>("[data-fsec]");
    if (sec && sec.dataset.fsec !== id) {
      const r = sec.getBoundingClientRect();
      return { id: sec.dataset.fsec as FichaSection, after: y > r.top + r.height / 2 };
    }
    const col = el?.closest<HTMLElement>("[data-fcol]");
    return col ? { group: Number(col.dataset.fgroup), col: Number(col.dataset.fcol) } : null;
  };

  const move = (id: FichaSection, drop: Drop) => {
    const me = { ...items.find((x) => x.id === id)! };
    const rest = items.filter((x) => x.id !== id);
    let at: number;
    if ("id" in drop) {
      const t = rest.find((x) => x.id === drop.id)!;
      if (!t.full) me.col = t.col;
      at = rest.indexOf(t) + (drop.after ? 1 : 0);
    } else {
      const g = groups[drop.group];
      if (!g || !("cols" in g)) return;
      const last = g.cols.filter((x) => x.id !== id).at(-1);
      if (!last) return;
      me.col = drop.col;
      at = rest.findIndex((x) => x.id === last.id) + 1;
    }
    rest.splice(at, 0, me);
    onSave(rest);
  };

  const gripProps = (id: FichaSection) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button > 0) return;
      const grip = e.currentTarget;
      grip.setPointerCapture(e.pointerId);
      const { clientX: x, clientY: y } = e;
      press.current = { id, x, y, scroll: scrollTop(), moved: false, touch: e.pointerType === "touch", timer: window.setTimeout(() => openMenu(id, x, y, grip), isIOS ? 800 : 1500) };
    },
    onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
      const p = press.current;
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (!p.moved && Math.hypot(dx, dy) < 8) return;
      p.moved = true;
      clearTimeout(p.timer);
      // Cerca del borde de la pantalla, la página se desplaza sola
      const pane = e.currentTarget.closest(".two-pane-detail") ?? window;
      if (e.clientY > window.innerHeight - 110) pane.scrollBy(0, 14);
      else if (e.clientY < 110) pane.scrollBy(0, -14);
      setDrag({ id, dx, dy: dy + scrollTop() - p.scroll, drop: dropAt(e.clientX, e.clientY, id) });
    },
    onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
      const p = press.current;
      press.current = null;
      setDrag(null);
      if (!p) return;
      clearTimeout(p.timer);
      const drop = p.moved ? dropAt(e.clientX, e.clientY, id) : null;
      if (drop) move(id, drop);
    },
    onPointerCancel: () => { clearTimeout(press.current?.timer); press.current = null; setDrag(null); },
    onContextMenu: (e: MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      if (press.current?.touch) return; // con el dedo manda el temporizador
      openMenu(id, e.clientX, e.clientY, e.currentTarget);
    },
  });

  const section = (it: FichaLayout[number]) => {
    const dragging = drag?.id === it.id;
    const over = drag?.drop && "id" in drag.drop && drag.drop.id === it.id ? (drag.drop.after ? "fsec-after" : "fsec-before") : "";
    return (
      <div key={it.id} data-fsec={it.id} className={`fsec ${over} ${dragging ? "fsec-drag" : ""}`} style={dragging ? { transform: `translate(${drag.dx}px, ${drag.dy}px)` } : undefined}>
        {canEdit && (
          <button ref={gripRef} type="button" className="fsec-grip" title="Arrastra para mover la sección (botón derecho: opciones)" aria-label="Mover la sección" {...gripProps(it.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); openMenu(it.id, r.left, r.bottom, e.currentTarget); } }}>
            <svg viewBox="0 0 24 10" width="22" height="9" fill="currentColor" aria-hidden="true">{[4, 12, 20].map((x) => [2.5, 7.5].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.7" />))}</svg>
          </button>
        )}
        {parts[it.id]}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {groups.map((g, i) =>
        "full" in g ? (
          section(g.full)
        ) : (
          <div key={`g${i}`} className="grid gap-4 md:grid-cols-2 md:items-stretch">
            {[0, 1].map((col) => (
              <div key={col} data-fcol={col} data-fgroup={i} className={`flex min-w-0 flex-col gap-4 ${drag?.drop && "group" in drag.drop && drag.drop.group === i && drag.drop.col === col ? "fsec-col-over" : ""}`}>
                {g.cols.filter((x) => x.col === col).map(section)}
              </div>
            ))}
          </div>
        ),
      )}
      {menu && <SectionMenu menu={menu} full={!!items.find((x) => x.id === menu.id)?.full} onClose={() => setMenu(null)} onWidth={(full) => { onSave(items.map((x) => (x.id === menu.id ? { ...x, full } : x))); setMenu(null); }} onReset={() => { onSave(undefined); setMenu(null); }} />}
    </div>
  );
}

function SectionMenu({ menu, full, onClose, onWidth, onReset }: { menu: { x: number; y: number }; full: boolean; onClose: () => void; onWidth: (full: boolean) => void; onReset: () => void }) {
  // Las anchuras solo tienen sentido donde hay sitio para dos columnas (la web en pantalla ancha)
  const widths = !isApp && window.matchMedia("(min-width: 768px)").matches;
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const item = "flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-slate-100";
  const left = Math.max(8, Math.min(menu.x - 20, window.innerWidth - 248));
  const top = Math.max(8, Math.min(menu.y + 8, window.innerHeight - (widths ? 150 : 70)));
  // El velo tarda un momento en admitir el toque: al soltar el dedo tras la pulsación larga no debe cerrarse solo
  const born = useRef(Date.now());
  return createPortal(
    <>
      <div className="fixed inset-0 z-40" onClick={() => Date.now() - born.current > 400 && onClose()} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
      <div role="menu" className="menu-glass fixed z-50 w-60 rounded-xl p-1.5" style={{ left, top }}>
        {widths && (
          <>
            <button type="button" role="menuitemradio" aria-checked={!full} className={item} onClick={() => onWidth(false)}><span className="w-4">{!full && "✓"}</span> Media pantalla</button>
            <button type="button" role="menuitemradio" aria-checked={full} className={item} onClick={() => onWidth(true)}><span className="w-4">{full && "✓"}</span> Ancho completo</button>
          </>
        )}
        <button type="button" role="menuitem" className={item} onClick={onReset}><span className="w-4">↺</span> Restablecer orden original</button>
      </div>
    </>,
    document.body,
  );
}
