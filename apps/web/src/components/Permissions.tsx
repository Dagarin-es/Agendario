import { useCallback, useEffect, useState, type ReactNode } from "react";
import { getPermisos, PERM_EVENT, type PermId, type PermStatus } from "../lib/native";
import { isApp, isLite } from "../lib/platform";
import { Modal } from "./Dialogs";
import { Emo } from "./Icon";
import { Section } from "./Section";

/**
 * Permisos de la app (3.2.1): qué pide Agendario, para qué y qué pasa si no se da. Antes de cada ventana de
 * Android sale la nuestra, que lo explica. Se usa en el asistente de la primera instalación, en Ajustes y
 * cuando una función (llamar directo) necesita un permiso que aún no se ha dado.
 */
export interface PermDef {
  id: PermId;
  icon: string;
  title: string;
  /** Para qué se pide */
  why: string;
  /** Qué pasa si no se da */
  ifNot: string;
  /** «runtime» = diálogo de Android; «settings» = abre una pantalla de ajustes del móvil */
  kind: "runtime" | "settings";
}

const TODOS: PermDef[] = [
  { id: "notifications", icon: "🔔", title: "Notificaciones", kind: "runtime",
    why: "Para avisarte de los avisos que programas, las citas, los cumpleaños y los regalos pendientes.",
    ifNot: "No te llegará ningún aviso al móvil: solo los verás al abrir Agendario." },
  { id: "exactAlarms", icon: "⏰", title: "Alarmas exactas", kind: "settings",
    why: "Para que los avisos y las citas suenen justo a su hora.",
    ifNot: "Android puede retrasarlos varios minutos, o mucho más con el móvil en reposo." },
  { id: "callLog", icon: "📞", title: "Registro de llamadas y estado del teléfono", kind: "runtime",
    why: "Para apuntar tus llamadas en la ficha de cada contacto, reconocer quién llama, avisarte al colgar para anotar algo y saber qué SIM tienes. El registro se activa después en Ajustes.",
    ifNot: "No se guardarán las llamadas ni se reconocerá quién llama, y no podrás elegir SIM al llamar. Lo demás funciona igual." },
  { id: "overlay", icon: "🪟", title: "Mostrar sobre otras apps", kind: "settings",
    why: "Para enseñarte la tarjeta con tus notas del contacto cuando suena o marcas, y la burbuja para anotar durante la llamada.",
    ifNot: "No saldrán la tarjeta ni la burbuja durante las llamadas; las notas se siguen apuntando desde Agendario." },
  { id: "callPhone", icon: "☎️", title: "Llamar directamente", kind: "runtime",
    why: "Para marcar el número al pulsar «Llamar» o al deslizar un contacto, sin pasar por el marcador.",
    ifNot: "Se abrirá el marcador con el número puesto y tendrás que pulsar tú el botón de llamar." },
  { id: "location", icon: "📍", title: "Ubicación", kind: "runtime",
    why: "Para centrar el mapa donde estás cuando buscas o pones una dirección.",
    ifNot: "El mapa no te situará solo; podrás buscar la dirección escribiéndola." },
  { id: "battery", icon: "🔋", title: "Sin restricciones de batería", kind: "settings",
    why: "Para que Android no duerma Agendario y los avisos y el registro de llamadas no se retrasen.",
    ifNot: "Con el móvil en reposo, los avisos y las llamadas pueden tardar en llegar." },
];

/** Lite solo pide estos (sin registro de llamadas ni nada encima de otras apps). */
export const PERMS: PermDef[] = !isLite ? TODOS : TODOS
  .filter((p) => ["notifications", "exactAlarms", "callPhone", "location"].includes(p.id))
  .map((p) => (p.id === "callPhone" ? { ...p, why: "Para marcar el número al pulsar «Llamar», sin pasar por el marcador. Android pide a la vez el estado del teléfono: solo sirve para preguntarte con qué SIM llamar si tienes dos." } : p));

const DENIED_KEY = "agendario-perm-denegado";
const readDenied = (): PermId[] => { try { return JSON.parse(localStorage.getItem(DENIED_KEY) ?? "[]") as PermId[]; } catch { return []; } };
const writeDenied = (l: PermId[]) => { try { localStorage.setItem(DENIED_KEY, JSON.stringify(l)); } catch { /* sin almacenamiento */ } };

/** Estado de cada permiso; se vuelve a leer al volver de los ajustes de Android. `null` en la web o con una APK anterior. */
export function usePermStatus() {
  const [st, setSt] = useState<PermStatus | null>(null);
  const [denied, setDenied] = useState<PermId[]>(readDenied);
  const refresh = useCallback(async () => {
    const p = getPermisos();
    if (!p) return null;
    try {
      const s = await p.getStatus();
      setSt(s);
      // Lo concedido ya no cuenta como negado
      const d = readDenied().filter((id) => !s[id]);
      writeDenied(d);
      setDenied(d);
      return s;
    } catch {
      return null;
    }
  }, []);
  useEffect(() => {
    if (!isApp) return;
    void refresh();
    const back = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [refresh]);
  const markDenied = (id: PermId) => { const d = [...new Set([...readDenied(), id])]; writeDenied(d); setDenied(d); };
  return { st, denied, refresh, markDenied };
}

/** Espera a que se vuelva a la app tras abrir una pantalla de ajustes de Android (o 2,5 s si no llegó a abrirse). */
function waitReturn(): Promise<void> {
  return new Promise((resolve) => {
    let left = document.visibilityState === "hidden";
    const done = () => { document.removeEventListener("visibilitychange", on); clearTimeout(t1); clearTimeout(t2); resolve(); };
    const on = () => { if (document.visibilityState === "hidden") left = true; else if (left) done(); };
    const t1 = setTimeout(() => { if (!left) done(); }, 2500);
    const t2 = setTimeout(done, 120_000);
    document.addEventListener("visibilitychange", on);
  });
}

/**
 * Pide un permiso y devuelve si quedó concedido. Si ya se había negado (Android no vuelve a preguntar),
 * abre los ajustes de Agendario en el móvil.
 */
export async function askPermission(def: PermDef, wasDenied: boolean): Promise<PermStatus | null> {
  const p = getPermisos();
  if (!p) return null;
  try {
    if (wasDenied && def.kind === "runtime") {
      await p.openAppSettings();
      await waitReturn();
      return await p.getStatus();
    }
    const s = await p.request({ id: def.id });
    if (def.kind === "settings") { await waitReturn(); return await p.getStatus(); }
    return s;
  } catch {
    return null;
  }
}

/** La ventana propia que sale antes de la de Android: para qué sirve el permiso y qué pasa si no se da. */
export function ExplainDialog({ def, denied, onResult, onClose }: {
  def: PermDef;
  denied: boolean;
  /** Se llama con el estado tras pedirlo, o con null si se ha elegido «Ahora no» */
  onResult: (s: PermStatus | null) => void;
  onClose?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); const s = await askPermission(def, denied); setBusy(false); onResult(s); };
  const label = denied && def.kind === "runtime" ? "Abrir ajustes del móvil" : def.kind === "settings" ? "Abrir los ajustes" : "Dar permiso";
  return (
    <Modal
      high
      size="sm"
      title={<span className="flex items-center gap-2"><Emo e={def.icon} /> {def.title}</span>}
      onClose={() => { if (!busy) { onResult(null); onClose?.(); } }}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <button type="button" className="glass glass-btn gb" disabled={busy} onClick={() => onResult(null)}>Ahora no</button>
          <button type="button" className="glass glass-btn gb gb-primary" disabled={busy} onClick={() => void go()}>{label}</button>
        </div>
      }
    >
      <div className="space-y-3 p-4 text-sm leading-relaxed text-slate-700">
        <p><span className="font-semibold text-slate-900">Para qué: </span>{def.why}</p>
        <p><span className="font-semibold text-slate-900">Si no lo das: </span>{def.ifNot}</p>
        {denied && def.kind === "runtime" && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-900">Android ya no vuelve a preguntar. Abre los ajustes del móvil y, en Permisos, concédelo ahí.</p>
        )}
        {def.kind === "settings" && <p className="text-slate-500">Se abrirá una pantalla de ajustes de Android; al volver, Agendario lo comprueba.</p>}
      </div>
    </Modal>
  );
}

/** Lista de permisos con su estado y botón para pedir cada uno (con su ventana explicativa). */
export function PermissionRows({ onAsked }: { onAsked?: () => void }) {
  const { st, denied, refresh, markDenied } = usePermStatus();
  const [ask, setAsk] = useState<PermDef | null>(null);
  if (!st) return null;
  const handle = async (def: PermDef, s: PermStatus | null) => {
    setAsk(null);
    // Pedido y no concedido (diálogo de Android): la próxima vez se manda a los ajustes del móvil
    if (s && !s[def.id] && def.kind === "runtime") markDenied(def.id);
    await refresh();
    onAsked?.();
  };
  return (
    <>
      <ul className="space-y-2">
        {PERMS.map((d) => {
          const ok = st[d.id];
          return (
            <li key={d.id} className="flex items-start gap-3 rounded-xl bg-white/70 px-3 py-2.5 ring-1 ring-slate-200/80">
              <span className="mt-0.5 text-xl" aria-hidden="true"><Emo e={d.icon} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-slate-900">{d.title}</p>
                <p className="text-[13px] text-slate-500">{d.why}</p>
                {!ok && <p className="mt-1 text-[13px] text-amber-800">Si no lo das: {d.ifNot}</p>}
              </div>
              {ok ? (
                <span className="shrink-0 self-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">✓ Concedido</span>
              ) : (
                <button type="button" className="glass glass-btn gb shrink-0 self-center" onClick={() => setAsk(d)}>{denied.includes(d.id) && d.kind === "runtime" ? "Ajustes" : "Dar permiso"}</button>
              )}
            </li>
          );
        })}
      </ul>
      {ask && <ExplainDialog def={ask} denied={denied.includes(ask.id)} onResult={(s) => void handle(ask, s)} />}
    </>
  );
}

/** Botón que pide, uno por uno y cada uno con su ventana explicativa, los permisos que aún faltan. */
export function AskAllButton({ children }: { children: ReactNode }) {
  const { st, denied, refresh, markDenied } = usePermStatus();
  const [queue, setQueue] = useState<PermDef[]>([]);
  const current = queue[0];
  if (!st) return null;
  const pending = PERMS.filter((d) => !st[d.id]);
  const start = () => setQueue(pending);
  const next = async (def: PermDef, s: PermStatus | null) => {
    if (s && !s[def.id] && def.kind === "runtime") markDenied(def.id);
    setQueue((q) => q.slice(1));
    await refresh();
  };
  return (
    <>
      {pending.length > 0 && <button type="button" className="btn-primary w-full" onClick={start}>{children}</button>}
      {current && <ExplainDialog def={current} denied={denied.includes(current.id)} onResult={(s) => void next(current, s)} />}
    </>
  );
}

/** Ajustes › Cuenta (solo app): el estado de cada permiso y cómo darlo. */
export function PermissionSettings() {
  if (!isApp || !getPermisos()) return null;
  return (
    <Section icon="🛡️" title="Permisos de la app" desc="Lo que Agendario usa del móvil, para qué y qué pasa si no lo das. Puedes darlos o revisarlos aquí cuando quieras.">
      <PermissionRows />
    </Section>
  );
}

/** Si una función necesita un permiso que falta (p. ej. llamar directo), la app nativa lo avisa y aquí se explica antes de pedirlo. */
export function PermissionHost() {
  const [def, setDef] = useState<PermDef | null>(null);
  const [wasDenied, setWasDenied] = useState(false);
  useEffect(() => {
    const on = (e: Event) => {
      const id = (e as CustomEvent<{ id: PermId }>).detail?.id;
      const d = PERMS.find((p) => p.id === id);
      if (d) { setWasDenied(readDenied().includes(d.id)); setDef(d); }
    };
    window.addEventListener(PERM_EVENT, on);
    return () => window.removeEventListener(PERM_EVENT, on);
  }, []);
  if (!def) return null;
  return (
    <ExplainDialog
      def={def}
      denied={wasDenied}
      onResult={(s) => {
        if (s && !s[def.id] && def.kind === "runtime") writeDenied([...new Set([...readDenied(), def.id])]);
        setDef(null);
      }}
    />
  );
}
