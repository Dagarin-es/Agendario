import { useEffect, useState } from "react";
import { nativeApi, PERM_EVENT } from "../lib/native";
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
  const change = (enabled: boolean) => {
    void nativeApi.setDirectCall?.(enabled).then((s) => {
      setSt(s);
      // Sin el permiso, se explica para qué sirve antes de que salga la ventana de Android
      if (s.enabled && !s.granted) window.dispatchEvent(new CustomEvent(PERM_EVENT, { detail: { id: "callPhone" } }));
    }).catch(() => undefined);
  };
  return (
    <Section icon="📞" title="Llamadas" desc="Qué pasa al pulsar «Llamar» en un contacto.">
      <label className="flex items-center justify-between gap-3">
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold text-slate-900">Llamar directamente</span>
          <span className="block text-sm text-slate-500">Marca el número sin pasar por el marcador. Apágalo si prefieres ver el número antes de llamar.</span>
        </span>
        <input type="checkbox" role="switch" className="m3-switch shrink-0" checked={st.enabled} onChange={(e) => change(e.target.checked)} />
      </label>
      <p className="text-sm text-slate-500">Si tu móvil tiene más de una SIM o eSIM activa, antes de llamar te preguntará con cuál. Te marca la última que usaste con ese número, pero siempre tienes que pulsar una. Se recuerda solo en este móvil.</p>
      {st.enabled && !st.granted && (
        <p className="text-sm text-amber-700">Falta el permiso «Llamadas telefónicas». Puedes darlo desde Ajustes › Cuenta › Permisos de la app o al encender esto. Mientras tanto se abre el marcador.</p>
      )}
    </Section>
  );
}
