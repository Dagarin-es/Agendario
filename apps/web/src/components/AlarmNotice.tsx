import { useEffect, useState } from "react";
import { getCallLog } from "../lib/native";
import { isLite } from "../lib/platform";
import { avisosNativos, hayAvisosNativos, programarAvisos } from "../lib/liteAvisos";
import { Emo } from "./Icon";

/** ¿Puede la app avisar a la hora exacta? `null` si no se sabe (web o APK anterior). */
async function alarmasExactas(): Promise<boolean | null> {
  if (isLite) return hayAvisosNativos() ? (await avisosNativos.estado()).exactas : null;
  const p = getCallLog();
  return p?.alarmStatus ? (await p.alarmStatus()).exact : null;
}

/**
 * Solo en la app: si Android no deja programar alarmas a la hora exacta, los avisos pueden
 * llegar tarde (con el móvil en reposo, hasta horas). Se explica y se ofrece el ajuste.
 */
export function AlarmNotice() {
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    let alive = true;
    let estaba = false;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      alarmasExactas().then((exactas) => {
        if (!alive) return;
        // Recién permitido: los avisos ya puestos se programan otra vez, ahora a su hora
        if (isLite && estaba && exactas) programarAvisos(0);
        estaba = exactas === false;
        setBlocked(estaba);
      }).catch(() => undefined);
    };
    check();
    // Al volver de los ajustes de Android se comprueba otra vez
    document.addEventListener("visibilitychange", check);
    return () => { alive = false; document.removeEventListener("visibilitychange", check); };
  }, []);
  if (!blocked) return null;
  const abrir = () => void (isLite ? avisosNativos.ajustesAlarmas() : getCallLog()?.openAlarmSettings?.());
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      <p><Emo e="⚠️" /> Falta un permiso para que los avisos y las citas suenen a su hora; sin él pueden llegar tarde.</p>
      <button type="button" className="glass glass-btn gb mt-2" onClick={abrir}>Permitir alarmas exactas</button>
    </div>
  );
}
