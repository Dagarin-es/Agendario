import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api, flushOfflineQueue, refreshOfflineSnapshot } from "../lib/api";
import { dismissFailed, getFailed, getOfflineState, getQueue, initOfflineState, onOfflineState, type FailedChange, type QueuedChange } from "../lib/offline";
import { Modal } from "./Dialogs";

function ago(iso: string | null) {
  if (!iso) return "nunca";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return `hace ${Math.max(1, m)} min`;
  const h = Math.round(m / 60);
  return h < 48 ? `hace ${h} h` : `hace ${Math.round(h / 24)} días`;
}

/**
 * Modo sin conexión: guarda una copia de las fichas, avisa con una píldora en la cabecera (a la izquierda, junto a la foto del usuario)
 * cuando el servidor no responde, explica lo que pasa y cuántos cambios hay sin enviar al pulsarla, y envía los pendientes al volver la conexión.
 * Va dentro de la cabecera (AppShell y Layout), siempre montado: la sincronización vive aquí.
 */
export function OfflineBanner() {
  const qc = useQueryClient();
  const [s, setS] = useState(getOfflineState());
  const [open, setOpen] = useState(false);
  const [queue, setQueue] = useState<QueuedChange[]>([]);
  const [failed, setFailed] = useState<FailedChange[]>([]);
  const [trying, setTrying] = useState(false);
  useEffect(() => onOfflineState(setS), []);

  const sync = async () => {
    const sent = await flushOfflineQueue();
    if (sent) await qc.invalidateQueries();
    await refreshOfflineSnapshot().catch(() => undefined);
  };

  useEffect(() => {
    let alive = true;
    void initOfflineState().then(() => { if (alive) void sync(); });
    const back = () => void api.get("/health").then(sync).catch(() => undefined);
    const vis = () => document.visibilityState === "visible" && back();
    window.addEventListener("online", back);
    document.addEventListener("visibilitychange", vis);
    // Sin conexión: se prueba cada 20 s si el servidor ha vuelto
    const t = setInterval(() => getOfflineState().offline && back(), 20_000);
    return () => { alive = false; clearInterval(t); window.removeEventListener("online", back); document.removeEventListener("visibilitychange", vis); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qc]);

  // Con la ventana abierta, la lista se actualiza sola
  useEffect(() => {
    if (!open) return;
    void getQueue().then(setQueue);
    void getFailed().then(setFailed);
  }, [open, s.pending, s.failed, s.offline]);

  async function retry() {
    setTrying(true);
    try { await api.get("/health"); await sync(); } catch { /* sigue sin conexión */ } finally { setTrying(false); }
  }

  if (!s.offline && !s.pending && !s.failed) return null;
  const kind = s.offline ? "offline" : s.pending ? "sending" : "failed";
  const text = kind === "offline" ? "Sin\nconexión" : kind === "sending" ? "Enviando\ncambios" : "Cambios\nfallidos";
  const warn = !s.offline && !s.pending && s.failed > 0;

  return (
    <>
      {!open && <button
        type="button"
        role="status"
        onClick={() => setOpen(true)}
        className={`offline-chip is-${kind}`}
        title="Toca para ver qué pasa"
      >
        {text}
      </button>}

      {open && (
        <Modal
          title={s.offline ? "Sin conexión" : warn ? "Cambios que no se pudieron enviar" : "Enviando cambios"}
          onClose={() => setOpen(false)}
          footer={
            <>
              {s.offline && <button type="button" className="glass glass-btn gb" disabled={trying} onClick={() => void retry()}>{trying ? "Probando…" : "Reintentar ahora"}</button>}
              <button type="button" className="glass glass-btn gb gb-primary" onClick={() => setOpen(false)}>Entendido</button>
            </>
          }
        >
          <div className="space-y-3 px-4 py-3 text-sm text-slate-700">
            {(s.offline || s.pending > 0) && (
              <p className={`rounded-xl px-3 py-2 text-center text-base font-semibold ${s.pending > 0 ? "bg-red-50 text-red-800" : "bg-slate-100 text-slate-700"}`}>
                {s.pending === 0 ? "No hay cambios sin enviar" : s.pending === 1 ? "1 cambio sin enviar al servidor" : `${s.pending} cambios sin enviar al servidor`}
              </p>
            )}
            {s.offline && (
              <>
                <p>La app no ha podido conectar con tu servidor. Mientras tanto ves la <b>copia guardada en este dispositivo</b> (de {ago(s.snapshotAt)}) y puedes seguir trabajando con ella.</p>
                <p>
                  Sin conexión puedes <b>editar los contactos que ya tienes</b>, marcar favoritos, poner o quitar etiquetas (las que ya existen), apuntar llamadas y notas, y guardar ideas de regalo, gustos y regalos recibidos. Lo demás (crear contactos nuevos, citas, listas de deseos, ajustes…) necesita conexión.
                </p>
                <p>Los cambios se guardan aquí y <b>se envían solos</b> cuando el servidor vuelva a responder (se prueba cada 20 segundos).</p>
                <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-900">
                  <b>Ojo:</b> si alguien cambia lo mismo en el servidor mientras tanto, puede haber conflictos al sincronizar. El servidor puede rechazar algún cambio; si pasa, te lo diremos y lo verás aquí, con el motivo.
                </p>
              </>
            )}
            {!s.offline && s.pending > 0 && <p>Estás conectado otra vez. Se están enviando los cambios que hiciste sin conexión.</p>}
            {queue.length > 0 && (
              <div>
                <p className="mb-1 font-semibold">Pendientes de enviar ({queue.length})</p>
                <ul className="space-y-1">
                  {queue.map((c) => <li key={c.id} className="rounded-lg bg-slate-50 px-3 py-1.5">{c.label} <span className="text-xs text-slate-500">· {ago(c.at)}</span></li>)}
                </ul>
              </div>
            )}
            {failed.length > 0 && (
              <div>
                <p className="mb-1 font-semibold text-red-700">No se pudieron enviar ({failed.length})</p>
                <p className="mb-1.5 text-xs text-slate-500">El servidor no los aceptó al volver la conexión. Revisa si hay que repetirlos a mano.</p>
                <ul className="space-y-1">
                  {failed.map((c) => (
                    <li key={c.id} className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-1.5 text-red-900">
                      <span className="min-w-0 flex-1">{c.label} <span className="text-xs">· {ago(c.at)}</span><br /><span className="text-xs">{c.reason}</span></span>
                      <button type="button" className="shrink-0 text-xs underline" onClick={() => void dismissFailed(c.id)}>Quitar</button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
