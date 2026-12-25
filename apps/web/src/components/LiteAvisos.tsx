import { useEffect, useState } from "react";
import { avisosNativos, configAvisos, guardarConfigAvisos, hayAvisosNativos, programarAvisos, type ConfigAvisos } from "../lib/liteAvisos";
import { showToast } from "../lib/toast";
import { Emo } from "./Icon";

/** Solo Lite, al final de «Avisos»: permisos del móvil y qué notificaciones de regalos se quieren. */
export function LiteAvisos() {
  const [cfg, setCfg] = useState<ConfigAvisos>(configAvisos);
  const [estado, setEstado] = useState<{ permitido: boolean; exactas: boolean } | null>(null);

  const mirar = () => { if (hayAvisosNativos()) void avisosNativos.estado().then(setEstado).catch(() => undefined); };
  useEffect(() => {
    mirar();
    programarAvisos(0);
    // Al volver de los ajustes de Android se comprueba otra vez
    document.addEventListener("visibilitychange", mirar);
    return () => document.removeEventListener("visibilitychange", mirar);
  }, []);

  const cambiar = (c: ConfigAvisos) => { setCfg(c); guardarConfigAvisos(c); };
  const activar = async () => {
    const r = await avisosNativos.pedirPermiso().catch(() => ({ permitido: false }));
    if (!r.permitido) await avisosNativos.ajustes().catch(() => undefined);
    mirar();
  };
  const probar = async (felicitar = false) => {
    const r = await avisosNativos.probar({ felicitar }).catch(() => ({ hay: false }));
    if (!r.hay) showToast("No hay ningún cumpleaños guardado para la prueba");
  };

  return (
    <>
      {estado && !estado.permitido && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <p><Emo e="⚠️" /> Las notificaciones de Agendario Lite están desactivadas: no te llegará ningún aviso.</p>
          <button type="button" className="glass glass-btn gb mt-2" onClick={() => void activar()}>Activar notificaciones</button>
        </div>
      )}
      <section className="card space-y-3">
        <h2 className="section-title mb-0"><Emo e="🎁" /> Notificaciones de regalos</h2>
        <p className="text-sm text-slate-500">Llegan a las 9:00, una por persona.</p>
        <label className="flex items-center justify-between gap-3 text-sm font-medium">
          Regalos por comprar
          <input type="checkbox" className="h-5 w-5" checked={cfg.regalos} onChange={(e) => cambiar({ ...cfg, regalos: e.target.checked })} />
        </label>
        {cfg.regalos && (
          <div className="flex flex-wrap gap-2">
            {[30, 15, 7].map((d) => {
              const on = cfg.plazos.includes(d);
              return (
                <button key={d} type="button" aria-pressed={on}
                  className={`rounded-full border px-3 py-1.5 text-sm ${on ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200"}`}
                  onClick={() => cambiar({ ...cfg, plazos: on ? cfg.plazos.filter((x) => x !== d) : [...cfg.plazos, d] })}>
                  {d} días antes
                </button>
              );
            })}
          </div>
        )}
        <label className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3 text-sm font-medium">
          Cada día de la semana del cumpleaños, si falta el regalo
          <input type="checkbox" className="h-5 w-5 shrink-0" checked={cfg.semana} onChange={(e) => cambiar({ ...cfg, semana: e.target.checked })} />
        </label>
        <button type="button" className="btn-ghost border border-slate-200 text-sm" onClick={() => void probar()}>Probar una notificación</button>
      </section>
      <section className="card space-y-3">
        <h2 className="section-title mb-0"><Emo e="🎉" /> Felicitar el mismo día</h2>
        <p className="text-sm text-slate-500">A las 9:00 del cumpleaños, del aniversario o de la fecha que marques con «Felicitar», con botones para escribir, llamar o mandar un correo. No envía nada solo.</p>
        <label className="flex items-center justify-between gap-3 text-sm font-medium">
          Avisarme para felicitar
          <input type="checkbox" className="h-5 w-5" checked={cfg.felicitar} onChange={(e) => cambiar({ ...cfg, felicitar: e.target.checked })} />
        </label>
        <button type="button" className="btn-ghost border border-slate-200 text-sm" onClick={() => void probar(true)}>Probar la felicitación</button>
      </section>
    </>
  );
}
