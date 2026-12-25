import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactElement, type ReactNode } from "react";
import { api } from "../lib/api";
import { Modal } from "./Dialogs";
import { Section } from "./Section";
import { CreateDialog } from "./Vault";
import { Emo } from "./Icon";
import { MailSettings } from "./MailSettings";
import { SyncSettings } from "./SyncSettings";
import { GmailSettings } from "./GmailSettings";
import { TodoistSettings } from "./TodoistSettings";
import { useThemeIcon } from "./Personalize";
import { isAndroid } from "../lib/platform";
import { AskAllButton, PermissionRows, PERMS, usePermStatus } from "./Permissions";

export const WIZARD_EVENT = "agendario-wizard";
export const openWizard = () => window.dispatchEvent(new Event(WIZARD_EVENT));

type Wz = { pending: boolean; privateSpace: boolean; mail: boolean; todoist: boolean; gmail: boolean; sync: boolean };

/** Asistente de configuración inicial: sale solo en una cuenta nueva y se puede repetir desde Ajustes → Cuenta. */
export function WizardHost() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["wizard"], queryFn: () => api.get<Wz>("/wizard"), staleTime: 60_000 });
  const [open, setOpen] = useState(false);
  const [autoShown, setAutoShown] = useState(false);
  useEffect(() => { if (data?.pending && !autoShown) { setAutoShown(true); setOpen(true); } }, [data?.pending, autoShown]);
  useEffect(() => {
    const on = () => { qc.invalidateQueries({ queryKey: ["wizard"] }); setOpen(true); };
    window.addEventListener(WIZARD_EVENT, on);
    return () => window.removeEventListener(WIZARD_EVENT, on);
  }, [qc]);
  if (!open) return null;
  return <WizardDialog data={data} onClose={() => { void api.post("/wizard/done").catch(() => {}); qc.setQueryData(["wizard"], (o: Wz | undefined) => o && { ...o, pending: false }); setOpen(false); }} />;
}

// 3.2.1 · en la app de Android hay un paso más, «Permisos», justo después del inicio
const STEPS = (isAndroid ? ["Inicio", "Permisos", "Privado", "Correo", "Cuentas", "Todoist", "Listo"] : ["Inicio", "Privado", "Correo", "Cuentas", "Todoist", "Listo"]) as readonly string[];
type Sec = (p: { icon: ReactNode; title: string; desc?: string; children: ReactNode }) => ReactElement;

/** Recuadro de cada ajuste dentro del asistente: sin la explicación larga de Ajustes (el asistente pone la suya). */
const WSection: Sec = ({ icon, title, children }) => (
  <section className="space-y-3 rounded-2xl bg-white/70 p-4 text-left ring-1 ring-slate-200/80">
    <h3 className="flex items-center gap-2 text-sm font-semibold text-indigo-950"><span aria-hidden="true" className="inline-flex shrink-0 items-center">{typeof icon === "string" ? <Emo e={icon} /> : icon}</span> {title}</h3>
    {children}
  </section>
);

/** Cabecera centrada de cada paso: icono, frase y explicación. */
function Head({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-1 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-indigo-100 text-[28px] text-indigo-700" aria-hidden="true">{icon}</span>
      <h2 className="text-xl font-bold leading-snug tracking-tight text-indigo-950">{title}</h2>
      {children && <div className="max-w-md space-y-2 text-sm leading-relaxed text-slate-600">{children}</div>}
    </div>
  );
}

function PrivateStep({ done }: { done: boolean }) {
  const [creating, setCreating] = useState(false);
  return (
    <WSection icon="🔒" title="Espacio privado">
      {done ? (
        <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900">✓ Tu espacio privado ya está creado.</p>
      ) : (
        <button className="btn-primary w-full" onClick={() => setCreating(true)}>Crear espacio privado</button>
      )}
      {creating && <CreateDialog onClose={() => setCreating(false)} />}
    </WSection>
  );
}

function WizardDialog({ data, onClose }: { data?: Wz; onClose: () => void }) {
  const [i, setI] = useState(0);
  const icon = useThemeIcon();
  const last = i === STEPS.length - 1;
  const { st: perms, refresh: refreshPerms } = usePermStatus();
  // Al cambiar de paso se vuelve a leer lo concedido (los pasos de permisos lo cambian)
  useEffect(() => { void refreshPerms(); }, [i, refreshPerms]);
  const allPerms = !!perms && PERMS.every((d) => perms[d.id]);
  const done: Record<string, boolean | undefined> = { Inicio: true, Permisos: allPerms, Privado: data?.privateSpace, Correo: data?.mail, Cuentas: data?.gmail || data?.sync, Todoist: data?.todoist, Listo: true };
  const state = STEPS.map((n) => !!done[n]);
  const cur = STEPS[i];
  const next = (
    <button className="btn-primary px-6" onClick={last ? onClose : () => setI(i + 1)}>{last ? "Terminar" : i === 0 ? "Empezar" : state[i] ? "Siguiente" : "Saltar este paso"}</button>
  );
  return (
    <Modal
      title={
        <span className="flex items-center gap-3">
          <img src={icon} alt="" className="h-9 w-9 shrink-0 rounded-[10px] shadow-sm" />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="text-[16px] font-bold tracking-tight text-indigo-950">Asistente de configuración de Agendario</span>
            <span className="text-xs font-medium text-slate-500">Paso {i + 1} de {STEPS.length} · {STEPS[i]}</span>
          </span>
        </span>
      }
      size="lg"
      onClose={onClose}
      footer={
        <div className="flex w-full items-center justify-between gap-2 px-1 py-0.5">
          <button className="btn-ghost" onClick={i === 0 ? onClose : () => setI(i - 1)}>{i === 0 ? "Ahora no" : "‹ Atrás"}</button>
          {next}
        </div>
      }
    >
      <div className="space-y-6 px-5 pb-6 pt-5 sm:px-10">
        <ol className="flex" aria-label={`Paso ${i + 1} de ${STEPS.length}`}>
          {STEPS.map((s, n) => {
            const cur = n === i;
            const done = n < i && !!state[n];
            const skipped = n < i && !state[n];
            return (
              <li key={s} aria-current={cur ? "step" : undefined} className={`relative flex flex-1 flex-col items-center gap-1 text-[11px] ${cur || done ? "font-medium text-indigo-900" : "text-slate-500"}`}>
                {n > 0 && <span aria-hidden="true" className={`absolute right-1/2 top-[11px] h-0.5 w-full ${n <= i ? "bg-indigo-600" : "bg-slate-300/80"}`} />}
                <span className={`relative z-10 grid h-6 w-6 place-items-center rounded-full border-2 text-[11px] ${done ? "border-indigo-600 bg-indigo-600 text-white" : skipped ? "border-slate-300 bg-slate-200 text-slate-500" : cur ? "border-indigo-600 bg-white text-indigo-700" : "border-slate-300 bg-white text-slate-500"}`}>{done ? "✓" : skipped ? "–" : n + 1}</span>
                {s}
              </li>
            );
          })}
        </ol>
        {cur === "Inicio" && (
          <div className="flex flex-col items-center gap-3 px-2 pb-2 pt-4 text-center">
            <img src={icon} alt="" className="h-24 w-24 rounded-[26px] shadow-lg" />
            <p className="text-xl font-bold tracking-tight text-indigo-950">Te ayudo a dejar Agendario listo</p>
            <p className="max-w-md text-sm leading-relaxed text-slate-600">Son unos pocos pasos y todos se pueden saltar. Lo que configures aquí es solo de tu usuario y lo puedes cambiar después en Ajustes. Puedes repetir este asistente desde Ajustes → Cuenta.</p>
          </div>
        )}
        {cur === "Permisos" && (
          <>
            <Head icon="🛡️" title="Ahora vamos a pedirte algunos permisos">
              <p>Agendario usa funciones de tu móvil: avisarte, llamar, anotar tus llamadas… Para cada una te explicamos antes <b>para qué sirve</b> y <b>qué pasa si no la das</b>, y después sale la ventana de Android.</p>
              <p>No es obligatorio: puedes saltarlo y darlos más tarde en Ajustes › Cuenta › Permisos de la app.</p>
            </Head>
            <AskAllButton>Ir pidiéndolos uno a uno</AskAllButton>
            <PermissionRows />
          </>
        )}
        {cur === "Privado" && (
          <>
            <Head icon="🔒" title="Tu espacio aún más personal">
              <p>Ten tu espacio solo para ti, lejos de miradas indiscretas. Tus contactos son tuyos. Ese es el lema de Agendario.</p>
              <p>Lo que marques como privado se oculta y no se sincroniza con nada mientras el espacio esté cerrado. Para abrirlo hace falta una clave.</p>
            </Head>
            <PrivateStep done={!!data?.privateSpace} />
          </>
        )}
        {cur === "Correo" && (
          <>
            <Head icon="✉️" title="No solo de notificaciones se vive.">
              <p>Agendario tendrá que avisarte a veces de algunas cosas. Si quieres, puedes configurar un correo electrónico y te enviaremos un mail además de la notificación.</p>
            </Head>
            <MailSettings Section={WSection} />
          </>
        )}
        {cur === "Cuentas" && (
          <>
            <Head icon="🔄" title="Tus contactos, donde tú los quieras">
              <p>Si quieres llevarlos a Fastmail o a Gmail, conecta aquí la cuenta. Si no, sigue adelante.</p>
            </Head>
            <SyncSettings Section={WSection} />
            <GmailSettings Section={WSection} />
          </>
        )}
        {cur === "Todoist" && (
          <>
            <Head icon="✅" title="Que no se te pase nada, apúntalo en tu lista de tareas.">
              <p>Cada aviso puede crear una tarea en Todoist, y lo que completes allí se refleja en Agendario. Pronto, más servicios.</p>
            </Head>
            <TodoistSettings Section={WSection} />
          </>
        )}
        {cur === "Listo" && (
          <div className="space-y-4">
            <Head icon="✓" title="Todo listo" />
            <ul className="mx-auto grid max-w-sm gap-2 text-sm">
              {([...(isAndroid ? [["Permisos del móvil", allPerms]] : []), ["Espacio privado", data?.privateSpace], ["Correo de avisos", data?.mail], ["Fastmail y Gmail", data?.gmail || data?.sync], ["Todoist", data?.todoist]] as [string, boolean | undefined][]).map(([n, v]) => (
                <li key={n} className="flex items-center justify-between rounded-xl bg-white/70 px-4 py-2.5 ring-1 ring-slate-200/80">
                  <span className="font-medium text-slate-800">{n}</span>
                  <span className={v ? "font-semibold text-emerald-700" : "text-slate-400"}>{v ? "Configurado" : "Saltado"}</span>
                </li>
              ))}
            </ul>
            <p className="text-center text-sm text-slate-600">Lo que has saltado lo puedes hacer cuando quieras desde Ajustes.</p>
          </div>
        )}
      </div>
    </Modal>
  );
}
