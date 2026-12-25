import { useEffect, useState } from "react";
import { iosNotices, type IosNotices } from "../lib/iosSystem";
import { haptic } from "../lib/native";
import { iosDevice, iosSwitch } from "../lib/platform";
import { Section } from "./Section";

/** Ajustes › Avisos en el iPad y el iPhone (se guarda en este dispositivo). */
export function IosNoticeSettings() {
  const [st, setSt] = useState<IosNotices | null>(null);
  useEffect(() => {
    const read = () => void iosNotices.status().then(setSt).catch(() => undefined);
    read();
    // Al volver de los Ajustes del sistema puede haber cambiado el permiso
    const on = () => { if (!document.hidden) read(); };
    document.addEventListener("visibilitychange", on);
    window.addEventListener("agendario-notificaciones", read); // al cambiar las de regalos
    return () => { document.removeEventListener("visibilitychange", on); window.removeEventListener("agendario-notificaciones", read); };
  }, []);
  if (!st) return null;
  const change = (o: { activos?: boolean; sinCalendario?: boolean }) => {
    void haptic();
    setSt({ ...st, ...o });
    void iosNotices.set(o).then(setSt).catch(() => undefined);
  };
  return (
    <Section icon="🔔" title="Notificaciones" desc={`Este ${iosDevice} avisa a su hora de tus avisos y citas, aunque Agendario esté cerrado o sin conexión.`}>
      <label className="text-[15px] font-medium text-slate-900">
        <span>Avisos y citas</span>
        <input type="checkbox" {...iosSwitch} checked={st.activos} onChange={(e) => change({ activos: e.target.checked })} />
      </label>
      {st.activos && (
        <label className="text-[15px] font-medium text-slate-900">
          <span className="min-w-0">
            <span className="block">No repetir las del calendario</span>
            <span className="block text-sm font-normal text-slate-500">Las citas que ya están en un calendario no avisan aquí: avisa el calendario.</span>
          </span>
          <input type="checkbox" {...iosSwitch} checked={st.sinCalendario} onChange={(e) => change({ sinCalendario: e.target.checked })} />
        </label>
      )}
      {st.permiso === "no" && (
        <div className="space-y-2">
          <p className="text-sm text-red-700">El {iosDevice} tiene bloqueadas las notificaciones de Agendario, así que ahora no avisa.</p>
          <button type="button" className="btn-primary" onClick={() => void iosNotices.openSettings()}>Abrir los Ajustes del {iosDevice}</button>
        </div>
      )}
      {st.permiso === "pendiente" && <button type="button" className="btn-primary" onClick={() => void iosNotices.ask().then(setSt).catch(() => undefined)}>Permitir notificaciones</button>}
      {st.permiso === "si" && (
        <p className="text-sm text-slate-500">
          {st.programados === 0 ? "Ahora no hay ninguna programada." : st.programados === 1 ? "Hay 1 programada." : `Hay ${st.programados} programadas.`} Lo que crees en otro dispositivo se añade al abrir Agendario aquí.
        </p>
      )}
    </Section>
  );
}
