import { useEffect, useRef, useState, type ReactNode } from "react";
import { copyText } from "../lib/clipboard";
import { haptic, nativeApi } from "../lib/native";
import { isApp } from "../lib/platform";
import { showToast } from "../lib/toast";

const HOLD_MS = 500;
/** Ordenador (ratón): botón de copiar al pasar por encima. Móvil (app o web): mantener pulsado. */
const hasMouse = () => !isApp && window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;

export async function copyValue(text: string, what = "Copiado") {
  let ok = false;
  if (isApp && nativeApi.copyText) ok = await nativeApi.copyText(text).then(() => true, () => false);
  if (!ok) ok = await copyText(text);
  if (ok) showToast(what);
  return ok;
}

/**
 * Envuelve un dato de la ficha para poder copiarlo. Al mantener pulsado no se dispara el enlace
 * (llamar, escribir, abrir) ni sale el menú del sistema; si se desplaza la pantalla, se cancela.
 */
export function Copyable({ value, children, block }: { value: string; children: ReactNode; block?: boolean }) {
  const [mouse] = useState(hasMouse);
  const [holding, setHolding] = useState(false);
  const press = useRef<{ x: number; y: number; timer: number; done: boolean; copied: boolean } | null>(null);
  const swallow = useRef(0);

  const end = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
    setHolding(false);
  };
  useEffect(() => end, []);

  function fire() {
    const p = press.current;
    if (!p || p.done) return;
    p.done = true;
    window.clearTimeout(p.timer);
    swallow.current = Date.now() + 60_000;
    void haptic();
    navigator.vibrate?.(15);
    void copyValue(value).then((ok) => {
      if (press.current === p) p.copied = ok;
    });
  }

  if (!value.trim()) return <>{children}</>;
  const Tag = block ? "div" : "span";
  if (mouse)
    return (
      <Tag className={`copyable group/copy ${block ? "flex items-start" : "inline-flex items-center"} min-w-0 gap-1`}>
        {block ? <div className="min-w-0 flex-1">{children}</div> : children}
        <button
          type="button"
          className="shrink-0 rounded p-1 text-slate-400 opacity-0 transition hover:bg-slate-100 hover:text-indigo-700 focus-visible:opacity-100 group-hover/copy:opacity-100"
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); void copyValue(value); }}
          title="Copiar"
          aria-label={`Copiar ${value.slice(0, 60)}`}
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" /></svg>
        </button>
      </Tag>
    );
  return (
    <Tag
      className={`copyable-touch ${holding ? "is-holding" : ""} ${block ? "block" : "inline-block max-w-full"}`}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse") return;
        end();
        swallow.current = 0;
        press.current = { x: e.clientX, y: e.clientY, done: false, copied: false, timer: window.setTimeout(fire, HOLD_MS) };
        setHolding(true);
      }}
      onPointerMove={(e) => {
        const p = press.current;
        if (p && !p.done && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) end();
      }}
      onPointerUp={() => {
        const p = press.current;
        if (p?.done) {
          swallow.current = Date.now() + 700;
          // Algunos navegadores solo dejan copiar al levantar el dedo
          if (!p.copied) void copyValue(value);
        }
        end();
      }}
      onPointerCancel={() => { if (press.current?.done) swallow.current = Date.now() + 700; end(); }}
      onContextMenu={(e) => {
        // La pulsación larga del sistema: en lugar de su menú, se copia
        if (!press.current && Date.now() > swallow.current) return;
        e.preventDefault();
        fire();
      }}
      onClickCapture={(e) => {
        if (Date.now() < swallow.current) {
          e.preventDefault();
          e.stopPropagation();
          swallow.current = 0;
        }
      }}
      onDragStart={(e) => e.preventDefault()}
    >
      {children}
    </Tag>
  );
}
