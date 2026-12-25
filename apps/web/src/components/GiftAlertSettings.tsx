import { useState } from "react";
import { giftAlerts, saveGiftAlerts, type GiftAlerts } from "../lib/giftAlerts";
import { haptic } from "../lib/native";
import { iosSwitch, isIOS } from "../lib/platform";
import { Section } from "./Section";

function Switch({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold text-slate-900">{label}</span>
        <span className="block text-sm text-slate-500">{hint}</span>
      </span>
      <input type="checkbox" {...(isIOS ? iosSwitch : { role: "switch", className: "m3-switch shrink-0" })} checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

/** Ajustes › Avisos (solo en la app; se guarda en este dispositivo). */
export function GiftAlertSettings() {
  const [cfg, setCfg] = useState<GiftAlerts>(giftAlerts);
  const change = (c: GiftAlerts) => { void haptic(); setCfg(c); saveGiftAlerts(c); };
  return (
    <Section icon="🎁" title="Notificaciones de regalos" desc="Llegan a las 9:00, una por persona y con su foto. Solo de las fechas que siguen sin regalo.">
      <Switch label="Regalos por comprar" hint="Con tiempo, antes de la fecha." checked={cfg.regalos} onChange={(v) => change({ ...cfg, regalos: v })} />
      {cfg.regalos && (
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Cuándo avisar">
          {[30, 15, 7].map((d) => {
            const on = cfg.plazos.includes(d);
            return (
              <button key={d} type="button" aria-pressed={on} className={`glass glass-btn gb justify-center whitespace-nowrap !px-2 ${on ? "gb-primary" : ""}`}
                onClick={() => change({ ...cfg, plazos: on ? cfg.plazos.filter((x) => x !== d) : [...cfg.plazos, d] })}>
                {on ? "✓ " : ""}{d} días
              </button>
            );
          })}
        </div>
      )}
      {cfg.regalos && cfg.plazos.length === 0 && <p className="text-sm text-amber-700">Sin ningún plazo marcado no avisará.</p>}
      <div className="border-t border-slate-100 pt-4">
        <Switch label="Semana del cumpleaños" hint="Cada día mientras falte el regalo. La propia notificación trae «No avisar más»." checked={cfg.semana} onChange={(v) => change({ ...cfg, semana: v })} />
      </div>
      <div className="border-t border-slate-100 pt-4">
        <Switch label="Felicitar el mismo día" hint="A las 9:00, «Hoy es el cumpleaños de…» con botones para escribir, llamar o mandar un correo. No envía nada solo." checked={cfg.felicitar} onChange={(v) => change({ ...cfg, felicitar: v })} />
      </div>
    </Section>
  );
}
