import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { Modal } from "./Dialogs";
import { Section } from "./Section";
import { VaultSettings } from "./Vault";
import { MailSettings } from "./MailSettings";
import { SyncSettings } from "./SyncSettings";
import { GmailSettings } from "./GmailSettings";
import { TodoistSettings } from "./TodoistSettings";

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

const STEPS = ["Bienvenida", "Espacio privado", "Correo de avisos", "Fastmail y Gmail", "Todoist", "Listo"] as const;

function WizardDialog({ data, onClose }: { data?: Wz; onClose: () => void }) {
  const [i, setI] = useState(0);
  const last = i === STEPS.length - 1;
  const ok = [null, data?.privateSpace, data?.mail, data?.gmail || data?.sync, data?.todoist, null][i];
  const nextBtn = last ? (
    <button className="btn-primary" onClick={onClose}>Terminar</button>
  ) : (
    <button className="btn-primary" onClick={() => setI(i + 1)}>{i === 0 ? "Empezar" : ok ? "Siguiente" : "Saltar este paso"}</button>
  );
  return (
    <Modal
      title={`Configuración inicial · ${i + 1} de ${STEPS.length}`}
      size="lg"
      onClose={onClose}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <button className="btn-ghost" onClick={i === 0 ? onClose : () => setI(i - 1)}>{i === 0 ? "Ahora no" : "Atrás"}</button>
          {nextBtn}
        </div>
      }
    >
      <div className="space-y-4">
        <ol className="flex flex-wrap gap-1.5 text-xs" aria-label="Pasos">
          {STEPS.map((s, n) => (
            <li key={s} className={`rounded-full px-2.5 py-1 ${n === i ? "bg-indigo-600 text-white" : n < i ? "bg-indigo-100 text-indigo-800" : "bg-slate-100 text-slate-500"}`}>{s}</li>
          ))}
        </ol>
        {i === 0 && (
          <div className="space-y-2 text-sm text-slate-700">
            <p className="text-base font-semibold text-indigo-950">Te ayudo a dejar Agendario listo</p>
            <p>Son unos pocos pasos y todos se pueden saltar. Lo que configures aquí es solo de tu usuario, y lo puedes cambiar después en Ajustes. Puedes repetir este asistente desde Ajustes → Cuenta.</p>
          </div>
        )}
        {i === 1 && (
          <>
            <p className="text-sm text-slate-600">¿Quieres un espacio privado? Lo que marques como privado se oculta y no se sincroniza con nada mientras esté cerrado. Para abrirlo hace falta una clave; si no lo necesitas, salta este paso.</p>
            <VaultSettings Section={Section} />
          </>
        )}
        {i === 2 && (
          <>
            <p className="text-sm text-slate-600">Si usas el espacio privado, conviene recibir un correo cuando alguien pruebe claves. Elige tu servicio de correo.</p>
            <MailSettings Section={Section} />
          </>
        )}
        {i === 3 && (
          <>
            <p className="text-sm text-slate-600">Si quieres llevar tus contactos a Fastmail o a Gmail, conecta aquí la cuenta. Si no, salta este paso.</p>
            <SyncSettings Section={Section} />
            <GmailSettings Section={Section} />
          </>
        )}
        {i === 4 && (
          <>
            <p className="text-sm text-slate-600">Si usas Todoist, tus avisos pueden crear tareas allí y al revés.</p>
            <TodoistSettings Section={Section} />
          </>
        )}
        {i === 5 && (
          <div className="space-y-2 text-sm text-slate-700">
            <p className="text-base font-semibold text-indigo-950">Todo listo</p>
            <ul className="space-y-1">
              <li>{data?.privateSpace ? "✓" : "–"} Espacio privado</li>
              <li>{data?.mail ? "✓" : "–"} Correo de avisos</li>
              <li>{data?.gmail || data?.sync ? "✓" : "–"} Fastmail / Gmail</li>
              <li>{data?.todoist ? "✓" : "–"} Todoist</li>
            </ul>
            <p>Lo que has saltado lo puedes hacer cuando quieras desde Ajustes.</p>
          </div>
        )}
      </div>
    </Modal>
  );
}
