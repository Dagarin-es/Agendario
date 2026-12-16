import { useEffect, useState } from "react";
import { nativeApi, SIM_EVENT, type SimChoice } from "../lib/native";
import { Modal } from "./Dialogs";

/**
 * Llamar con más de una SIM o eSIM activa (3.2.1): antes de marcar se pregunta con cuál. La última usada con ese
 * número sale marcada, pero nunca se usa sola: hay que pulsar una. Si esa SIM ya no existe, no sale nada marcado.
 * Lo que se recuerda vive solo en el móvil (preferencias de la app), no en el servidor.
 */
export function SimChoiceHost() {
  const [choice, setChoice] = useState<SimChoice | null>(null);
  useEffect(() => {
    const on = (e: Event) => setChoice((e as CustomEvent<SimChoice>).detail);
    window.addEventListener(SIM_EVENT, on);
    return () => window.removeEventListener(SIM_EVENT, on);
  }, []);
  if (!choice) return null;
  const hasLast = choice.sims.some((s) => s.subId === choice.last);
  const pick = (subId: number) => {
    const n = choice.number;
    setChoice(null);
    void nativeApi.callWithSim?.(n, subId).catch(() => undefined);
  };
  return (
    <Modal high size="sm" title="¿Con qué SIM llamas?" onClose={() => setChoice(null)}
      footer={<button type="button" className="glass glass-btn gb" onClick={() => setChoice(null)}>Cancelar</button>}>
      <div className="space-y-2 p-4">
        <p className="text-sm text-slate-600">Vas a llamar al <span className="font-semibold text-slate-900">{choice.number}</span>.</p>
        <ul className="space-y-2" role="listbox" aria-label="SIM disponibles">
          {choice.sims.map((s) => {
            const last = hasLast && s.subId === choice.last;
            const main = s.name || s.carrier || `SIM ${s.slot}`;
            const sub = [`SIM ${s.slot}${s.esim ? " · eSIM" : ""}`, s.carrier && s.carrier !== s.name ? s.carrier : ""].filter(Boolean).join(" · ");
            return (
              <li key={s.subId}>
                <button
                  type="button"
                  role="option"
                  aria-selected={last}
                  autoFocus={last}
                  onClick={() => pick(s.subId)}
                  className={`glass glass-btn gb flex w-full !items-center !justify-between gap-3 !px-4 !py-3 !text-left ${last ? "ring-2 ring-indigo-500" : ""}`}
                >
                  <span className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-[15px] font-semibold">{main}</span>
                    <span className="block truncate text-xs opacity-70">{sub}</span>
                  </span>
                  {last && <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-800">✓ Última usada</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </Modal>
  );
}
