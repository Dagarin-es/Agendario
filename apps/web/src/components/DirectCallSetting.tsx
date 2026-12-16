import { useEffect, useState } from "react";
import { nativeApi } from "../lib/native";
import { isApp } from "../lib/platform";
import { Section } from "./Section";

/** Ajustes › Contactos (solo en la app, desde la 3.2.0): «Llamar» marca directamente en vez de abrir el marcador con el número. */
export function DirectCallSetting() {
  const [st, setSt] = useState<{ enabled: boolean; granted: boolean } | null>(null);
  useEffect(() => {
    if (!isApp) return;
    void nativeApi.directCallStatus?.().then(setSt).catch(() => undefined);
    // Al volver de la pantalla de permisos se revisa otra vez
    const back = () => { if (document.visibilityState === "visible") void nativeApi.directCallStatus?.().then(setSt).catch(() => undefined); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);
  if (!isApp || !nativeApi.directCallStatus) return null;
  if (!st) return null;
  const change = (enabled: boolean) => { void nativeApi.setDirectCall?.(enabled).then(setSt).catch(() => undefined); };
  return (
    <Section icon="📞" title="Llamadas" desc="Qué pasa al pulsar «Llamar» en un contacto.">
      <label className="flex items-center justify-between gap-3">
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold text-slate-900">Llamar directamente</span>
          <span className="block text-sm text-slate-500">Marca el número sin pasar por el marcador. Apágalo si prefieres ver el número antes de llamar.</span>
        </span>
        <input type="checkbox" role="switch" className="m3-switch shrink-0" checked={st.enabled} onChange={(e) => change(e.target.checked)} />
      </label>
      {st.enabled && !st.granted && (
        <p className="text-sm text-amber-700">Falta el permiso «Llamadas telefónicas». Android lo pide al encender esto o la primera vez que llames; si lo negaste, concédelo en Ajustes del móvil › Aplicaciones › Agendario › Permisos. Mientras tanto se abre el marcador.</p>
      )}
    </Section>
  );
}
