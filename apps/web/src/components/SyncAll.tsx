import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import type { SyncAllResult } from "@agendario/shared";
import { api } from "../lib/api";
import { syncNativeReminders } from "../lib/native";
import { useAlert } from "./Dialogs";

const CHANNEL: Record<SyncAllResult["channel"], string> = { contacts: "Contactos", gmail: "Gmail", calendar: "Calendario", todoist: "Todoist" };

/**
 * 2.7.0 · «Sincronizar todo ahora»: lanza a la vez todas las vías configuradas
 * (Fastmail/CardDAV, Gmail, calendarios y Todoist) y enseña el resultado de cada una.
 */
export function SyncAll({ Section }: { Section: (p: { title: string; icon: ReactNode; desc?: string; children: ReactNode }) => ReactNode }) {
  const qc = useQueryClient();
  const showAlert = useAlert();
  const [result, setResult] = useState<SyncAllResult[] | null>(null);
  const [at, setAt] = useState<Date | null>(null);
  const run = useMutation({
    mutationFn: () => api.post<SyncAllResult[]>("/sync/all"),
    onSuccess: (r) => {
      setResult(r);
      setAt(new Date());
      for (const k of ["sync", "gmail", "calendar-accounts", "appointments", "reminders", "contacts", "tags", "todoist"]) qc.invalidateQueries({ queryKey: [k] });
      void syncNativeReminders();
    },
    onError: (e) => void showAlert("No se ha podido sincronizar", (e as Error).message),
  });
  const failed = result?.filter((x) => !x.ok).length ?? 0;
  return (
    <Section icon="⚡" title="Sincronizar todo ahora" desc="Lanza de una vez todas las vías que tienes configuradas: contactos con Fastmail o CardDAV, Gmail, calendarios y Todoist.">
      <button type="button" className="btn-primary" disabled={run.isPending} onClick={() => run.mutate()}>{run.isPending ? "Sincronizando…" : "Sincronizar todo ahora"}</button>
      {result && (
        <div className="mt-3 space-y-2" role="status">
          {result.length === 0 ? (
            <p className="text-sm text-slate-500">No tienes ninguna vía de sincronización configurada.</p>
          ) : (
            <>
              <p className={`text-sm font-medium ${failed ? "text-amber-800" : "text-emerald-700"}`}>
                {failed ? `Terminado a las ${at?.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}: ${failed} ${failed === 1 ? "vía ha fallado" : "vías han fallado"}.` : `Todo al día (${at?.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}).`}
              </p>
              <ul className="divide-y divide-slate-100 text-sm">
                {result.map((x, i) => (
                  <li key={i} className="flex items-start gap-2 py-1.5">
                    <span aria-hidden="true">{x.ok ? "✅" : "⚠️"}</span>
                    <span className="min-w-0 flex-1"><span className="font-medium">{CHANNEL[x.channel]} · {x.name}</span>{x.detail && <span className={x.ok ? "text-slate-500" : "text-red-700"}> — {x.detail}</span>}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      <p className="mt-3 text-xs text-slate-500">Agendario envía y recoge lo suyo al momento. Lo que tarda después en llegar al móvil (los contactos en WhatsApp, por ejemplo) depende de la sincronización propia de Google o de DAVx5, que Agendario no puede forzar.</p>
    </Section>
  );
}
