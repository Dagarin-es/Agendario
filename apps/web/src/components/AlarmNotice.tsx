import { useEffect, useState } from "react";
import { getCallLog } from "../lib/native";
import { Emo } from "./Icon";

/**
 * Solo en la app: si Android no deja programar alarmas a la hora exacta, los avisos pueden
 * llegar tarde (con el móvil en reposo, hasta horas). Se explica y se ofrece el ajuste.
 */
export function AlarmNotice() {
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const p = getCallLog();
    if (!p?.alarmStatus) return; // web o APK anterior
    let alive = true;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      p.alarmStatus!().then((s) => { if (alive) setBlocked(s.exact === false); }).catch(() => undefined);
    };
    check();
    // Al volver de los ajustes de Android se comprueba otra vez
    document.addEventListener("visibilitychange", check);
    return () => { alive = false; document.removeEventListener("visibilitychange", check); };
  }, []);
  if (!blocked) return null;
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      <p><Emo e="⚠️" /> Tu móvil no deja que Agendario avise a la hora exacta: los avisos y las citas pueden llegar tarde.</p>
      <button type="button" className="glass glass-btn gb mt-2" onClick={() => void getCallLog()?.openAlarmSettings?.()}>Permitir alarmas exactas</button>
    </div>
  );
}
