import { useState } from "react";
import { appointmentReminderLabel, appointmentReminderOptions } from "@agendario/shared";
import { Select } from "./Select";

const UNITS = [
  { value: 1, label: "minutos" },
  { value: 60, label: "horas" },
  { value: 1440, label: "días" },
] as const;
const MAX = 30 * 1440; // 30 días
const listed = (m: number) => (appointmentReminderOptions as readonly number[]).includes(m);
/** La unidad más grande en la que el número sale entero. */
const unitOf = (m: number) => (m > 0 && m % 1440 === 0 ? 1440 : m > 0 && m % 60 === 0 ? 60 : 1);

/** «Avisarme» de una cita: las opciones de siempre o una antelación a medida. */
export function ReminderField({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const [custom, setCustom] = useState(false);
  const [unit, setUnit] = useState<number>(() => unitOf(value ?? 30));
  const [amount, setAmount] = useState<string>(() => String((value ?? 30) / unitOf(value ?? 30)));
  const apply = (a: string, u: number) => {
    setAmount(a);
    setUnit(u);
    const n = Math.round(Number(a));
    if (a !== "" && Number.isFinite(n) && n >= 0) onChange(Math.min(n * u, MAX));
  };
  return (
    <div className="block">
      <label className="block">
        <span className="label">Avisarme</span>
        <Select
          className="input"
          value={custom ? "custom" : value === null ? "" : String(value)}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "custom") {
              const base = value ?? 30;
              setUnit(unitOf(base));
              setAmount(String(base / unitOf(base)));
              setCustom(true);
              if (value === null) onChange(base);
              return;
            }
            setCustom(false);
            onChange(v === "" ? null : Number(v));
          }}
        >
          <option value="">Sin aviso</option>
          {appointmentReminderOptions.map((m) => <option key={m} value={m}>{appointmentReminderLabel(m)}</option>)}
          {!custom && value !== null && !listed(value) && <option value={value}>{appointmentReminderLabel(value)}</option>}
          <option value="custom">Personalizado…</option>
        </Select>
      </label>
      {custom && (
        <div className="mt-2 flex items-center gap-2">
          <input
            className="input !w-20" type="number" inputMode="numeric" min={0} max={MAX / unit} value={amount} aria-label="Cuánto antes"
            onChange={(e) => apply(e.target.value, unit)}
            onBlur={() => setAmount(String((value ?? 0) / unit))}
          />
          <Select className="input !w-auto" value={unit} aria-label="Unidad" onChange={(e) => apply(amount, Number(e.target.value))}>
            {UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
          </Select>
          <span className="text-sm text-slate-500">antes</span>
        </div>
      )}
      {custom && <p className="mt-1 text-xs text-slate-500">Como mucho, 30 días antes.</p>}
    </div>
  );
}
