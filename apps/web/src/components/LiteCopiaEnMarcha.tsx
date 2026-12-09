/** Lite: pantalla de «haciendo la copia», con barra de progreso. Se puede cancelar sin que se pare mientras se decide. */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { copiarEnDrive, tocaCopia, type Ajustes } from "../lib/liteDrive";
import { showToast } from "../lib/toast";

/** Muñequita guardando un sobre en una caja fuerte (bucle de 4 s; sin movimiento si el móvil reduce animaciones). */
function CajaFuerte() {
  return (
    <>
      <style>{`
        .cf-sobre{animation:cf-sobre 4s ease-in-out infinite}
        .cf-puerta{transform-box:fill-box;transform-origin:left center;animation:cf-puerta 4s ease-in-out infinite}
        .cf-rueda{transform-box:fill-box;transform-origin:center;animation:cf-rueda 4s ease-in-out infinite}
        .cf-brazo{transform-box:fill-box;transform-origin:top left;animation:cf-brazo 4s ease-in-out infinite}
        .cf-ok{animation:cf-ok 4s ease-in-out infinite}
        @keyframes cf-sobre{0%,8%{transform:translate(0,0);opacity:1}45%{transform:translate(78px,2px);opacity:1}55%,100%{transform:translate(98px,2px);opacity:0}}
        @keyframes cf-brazo{0%,8%{transform:rotate(0)}45%{transform:rotate(-14deg)}60%,100%{transform:rotate(0)}}
        @keyframes cf-puerta{0%,50%{transform:scaleX(.25)}65%,100%{transform:scaleX(1)}}
        @keyframes cf-rueda{0%,65%{transform:rotate(0)}85%,100%{transform:rotate(300deg)}}
        @keyframes cf-ok{0%,78%{opacity:0;transform:scale(.4)}88%,96%{opacity:1;transform:scale(1)}100%{opacity:0}}
        @media (prefers-reduced-motion:reduce){.cf-sobre,.cf-puerta,.cf-rueda,.cf-brazo,.cf-ok{animation:none}.cf-puerta{transform:scaleX(1)}.cf-sobre{opacity:0}}
      `}</style>
      <svg viewBox="0 0 260 150" className="mx-auto h-32 w-auto" role="img" aria-label="Una muñequita guarda tus datos en una caja fuerte">
        {/* suelo */}
        <ellipse cx="130" cy="140" rx="115" ry="6" fill="#e2e8f0" />
        {/* caja fuerte */}
        <rect x="150" y="38" width="86" height="98" rx="9" fill="#475569" />
        <rect x="158" y="46" width="70" height="82" rx="5" fill="#1e293b" />
        <g className="cf-puerta">
          <rect x="158" y="46" width="70" height="82" rx="5" fill="#6366f1" />
          <g className="cf-rueda"><circle cx="196" cy="87" r="15" fill="#e0e7ff" /><circle cx="196" cy="87" r="4" fill="#4f46e5" /><path d="M196 72v8M196 94v8M181 87h8M203 87h8" stroke="#4f46e5" strokeWidth="3" strokeLinecap="round" /></g>
        </g>
        <rect x="158" y="46" width="70" height="82" rx="5" fill="none" stroke="#818cf8" strokeWidth="2" opacity=".0" />
        <rect x="156" y="136" width="10" height="5" rx="2" fill="#334155" /><rect x="220" y="136" width="10" height="5" rx="2" fill="#334155" />
        {/* muñequita */}
        <path d="M44 138v-34a22 22 0 0 1 44 0v34z" fill="#f472b6" />
        <circle cx="66" cy="66" r="19" fill="#fcd9b6" />
        <path d="M46 66c-2-22 14-30 28-26 12 3 16 14 13 26-4-9-9-13-18-14-9 0-17 5-23 14z" fill="#7c2d12" />
        <path d="M47 62c-6 6-6 22 2 30-1-12 0-22 3-30z" fill="#7c2d12" />
        <circle cx="60" cy="68" r="2" fill="#1e293b" /><circle cx="73" cy="68" r="2" fill="#1e293b" />
        <path d="M61 76q5 5 11 0" stroke="#be123c" strokeWidth="2" fill="none" strokeLinecap="round" />
        <g className="cf-brazo"><path d="M80 98l30 6" stroke="#f472b6" strokeWidth="9" strokeLinecap="round" /><circle cx="112" cy="104" r="5" fill="#fcd9b6" /></g>
        <g className="cf-sobre"><rect x="104" y="92" width="24" height="17" rx="3" fill="#fff" stroke="#6366f1" strokeWidth="2" /><path d="M104 94l12 9 12-9" stroke="#6366f1" strokeWidth="2" fill="none" /></g>
        {/* hecho */}
        <g className="cf-ok" style={{ transformBox: "fill-box", transformOrigin: "center" }}><circle cx="196" cy="24" r="12" fill="#16a34a" /><path d="M190 24l5 5 9-10" stroke="#fff" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>
      </svg>
    </>
  );
}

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
            <CajaFuerte />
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
