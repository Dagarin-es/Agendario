/** Lite: pantalla de «haciendo la copia», con barra de progreso. Se puede cancelar sin que se pare mientras se decide. */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { copiarEnDrive, tocaCopia, type Ajustes } from "../lib/liteDrive";
import { showToast } from "../lib/toast";

export function CopiaEnMarcha({ mensaje, onFin }: { mensaje: string; onFin: () => void }) {
  const [avance, setAvance] = useState(0);
  const [pregunta, setPregunta] = useState(false);
  const [error, setError] = useState("");
  const parar = useRef(new AbortController());
  const empezada = useRef(false);
  const fin = useRef(onFin);
  fin.current = onFin;

  useEffect(() => {
    if (empezada.current) return; // en desarrollo React monta dos veces
    empezada.current = true;
    copiarEnDrive(setAvance, parar.current.signal)
      .then(() => {
        showToast("Copia guardada en Google Drive", { ms: 3000 });
        fin.current();
      })
      .catch((e) => {
        if ((e as Error).name === "AbortError") return;
        const err = e as Error & { code?: string };
        setError(err.code === "SIN_PERMISO" ? "Google me pide permiso otra vez: entra en Ajustes › Copias y pulsa «Volver a conectar»." : err.message);
      });
  }, []);

  const cancelar = () => {
    parar.current.abort();
    onFin();
  };
  const tanto = Math.round(avance * 100);

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-50 p-6" role="alertdialog" aria-label="Copia de seguridad">
      <div className="card w-full max-w-sm space-y-4 text-center">
        {error ? (
          <>
            <p className="font-semibold text-slate-900">No he podido hacer la copia</p>
            <p className="text-sm text-slate-600">{error}</p>
            <button type="button" className="btn-primary w-full" onClick={onFin}>Entrar</button>
          </>
        ) : (
          <>
            <p className="text-slate-900">{mensaje}</p>
            <div className="h-3 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={tanto} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-indigo-600 transition-all duration-500" style={{ width: `${Math.max(3, tanto)}%` }} />
            </div>
            <p className="text-sm text-slate-500">{tanto} %</p>
            {pregunta ? (
              <>
                <p className="font-semibold text-slate-900">¿Estás seguro de querer cancelar?</p>
                <div className="flex justify-center gap-2">
                  <button type="button" className="glass glass-btn gb gb-primary" onClick={() => setPregunta(false)}>No, seguir</button>
                  <button type="button" className="glass glass-btn gb gb-danger" onClick={cancelar}>Sí, cancelar</button>
                </div>
              </>
            ) : (
              <button type="button" className="btn-ghost" onClick={() => setPregunta(true)}>Cancelar</button>
            )}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

function mensajeDe(a: Ajustes) {
  if (!a.ultima) return "Todavía no he hecho ninguna copia en Google Drive. Dame un momento para hacerla.";
  const dias = Math.max(1, Math.floor((Date.now() - new Date(a.ultima).getTime()) / 86_400_000));
  const tiempo = dias >= 60 ? `${Math.floor(dias / 30)} meses` : dias >= 14 ? `${Math.floor(dias / 7)} semanas` : dias === 1 ? "un día" : `${dias} días`;
  return `Llevo ${tiempo} sin hacer copia. Dame un momento para hacerla.`;
}

/** Al abrir la app (o al volver a ella): si toca copia, se hace antes de entrar. */
export function LiteAutoCopia() {
  const [mensaje, setMensaje] = useState("");
  const hecho = useRef(0); // para no insistir el mismo día si se cancela o falla

  useEffect(() => {
    const mirar = async () => {
      if (document.visibilityState !== "visible" || Date.now() - hecho.current < 12 * 3600_000) return;
      const a = await tocaCopia().catch(() => null);
      if (!a) return;
      hecho.current = Date.now();
      if (!navigator.onLine) return showToast("Sin internet: haré la copia la próxima vez", { ms: 3500 });
      setMensaje(mensajeDe(a));
    };
    const t = setTimeout(() => void mirar(), 600);
    const volver = () => void mirar();
    document.addEventListener("visibilitychange", volver);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", volver);
    };
  }, []);

  return mensaje ? <CopiaEnMarcha mensaje={mensaje} onFin={() => setMensaje("")} /> : null;
}
