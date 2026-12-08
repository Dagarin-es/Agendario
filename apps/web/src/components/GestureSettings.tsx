import { isLite } from "../lib/platform";
import { useState } from "react";
import { setSwipeMode, swipeLists, useSwipeMode, type SwipeList, type SwipeMode } from "../lib/swipePrefs";
import { haptic } from "../lib/native";
import { Section } from "./Section";

const modes: [SwipeMode, string][] = [["on", "Activado"], ["swap", "Al revés"], ["off", "Apagado"]];
const off = { label: "Nada", color: "#475569" };

/** Los dos lados de una lista según lo elegido: lo que pasa al deslizar a la derecha y a la izquierda. */
function sidesOf(id: SwipeList, mode: SwipeMode) {
  const l = swipeLists.find((x) => x.id === id)!;
  if (mode === "off") return { toRight: off, toLeft: off };
  return mode === "swap" ? { toRight: l.left, toLeft: l.right } : { toRight: l.right, toLeft: l.left };
}

function Row({ id, name, selected, onPick }: { id: SwipeList; name: string; selected: boolean; onPick: () => void }) {
  const { toRight, toLeft } = sidesOf(id, useSwipeMode(id));
  const pill = "block rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white";
  return (
    <button type="button" aria-pressed={selected} onClick={onPick} className={`flex min-h-[62px] w-full items-center gap-2 border-b border-slate-100 px-3 py-2 text-left last:border-b-0 ${selected ? "bg-indigo-100" : ""}`}>
      <span className="min-w-0 flex-1 text-[15px] font-semibold text-slate-900">{name}</span>
      <span className="flex w-32 shrink-0 flex-col gap-1">
        <span className={pill} style={{ background: toRight.color }}>→ {toRight.label}</span>
        <span className={pill} style={{ background: toLeft.color }}>← {toLeft.label}</span>
      </span>
    </button>
  );
}

/** Ajustes › Gestos (solo en la app; se guarda en este dispositivo). */
export function GestureSettings() {
  const [sel, setSel] = useState<SwipeList>("contactos");
  const mode = useSwipeMode(sel);
  const { toRight, toLeft } = sidesOf(sel, mode);
  const name = swipeLists.find((x) => x.id === sel)!.name;
  const side = (arrow: string, s: { label: string; color: string }, where: string) => (
    <div className="flex-1 rounded-2xl px-2 py-3 text-center" style={{ background: s.color }}>
      <div className="text-2xl leading-none" aria-hidden="true">{arrow}</div>
      <div className="mt-1 text-sm font-bold">{s.label}</div>
      <div className="text-[11px] opacity-90">{where}</div>
    </div>
  );
  return (
    <Section icon="👆" title="Gestos" desc="Lo que pasa al deslizar una fila con el dedo. Toca una lista para cambiarla; se guarda en este dispositivo.">
      <div className="space-y-2.5 rounded-3xl p-3.5" style={{ background: "#1e1b4b", color: "#fff", border: "1px solid #4338ca" }} aria-live="polite">
        <p className="text-sm font-semibold">{name}</p>
        <div className="flex gap-2">
          {side("→", toRight, "a la derecha")}
          {side("←", toLeft, "a la izquierda")}
        </div>
        <div className="flex gap-1 rounded-full p-1" style={{ background: "#312e81" }} role="radiogroup" aria-label={`Gestos de ${name}`}>
          {modes.map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => { void haptic(); setSwipeMode(sel, k); }}
              className="min-h-10 flex-1 rounded-full text-[13px] font-semibold"
              style={mode === k ? { background: "#fff", color: "#1e1b4b" } : { background: "transparent", color: "#e0e7ff" }}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200">
        {swipeLists.filter((l) => !isLite || l.id !== "llamadas").map((l) => <Row key={l.id} id={l.id} name={l.name} selected={sel === l.id} onPick={() => setSel(l.id)} />)}
      </div>
      <p className="text-xs text-slate-500">Borrar siempre pide confirmación.</p>
    </Section>
  );
}
