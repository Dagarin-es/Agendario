import { iosSwitch } from "../lib/platform";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { api } from "../lib/api";
import { useMe } from "../lib/auth";
import { useAlert, useConfirm } from "./Dialogs";
import { Emo } from "./Icon";

type Health = { ok: boolean; version: string; testMode?: boolean };

/** ¿El servidor está en modo prueba? (lo dice /health, que no necesita sesión) */
export const useTestMode = () =>
  useQuery({ queryKey: ["server-test-mode"], queryFn: () => api.get<Health>("/health"), staleTime: 60_000, refetchInterval: 5 * 60_000, retry: false, select: (h) => !!h.testMode });

const SINCRONIZA = "Gmail, Fastmail, CardDAV, calendarios ni Todoist";

/** Franja de la cabecera mientras el servidor está en modo prueba. */
export function TestModeBanner() {
  const { data: on } = useTestMode();
  const { data: me } = useMe();
  if (!on) return null;
  return (
    <Link to={me?.isAdmin ? "/settings?tab=servidor" : "/settings"} className="test-banner mt-1 flex w-full items-center gap-2 rounded-2xl px-3 py-1.5 text-xs font-medium" role="status">
      <span aria-hidden="true">🧪</span>
      <span className="min-w-0 flex-1">Servidor en modo prueba: no sincroniza con {SINCRONIZA}.</span>
    </Link>
  );
}

/** Texto para «Acerca de». */
export function TestModeAbout() {
  const { data: on } = useTestMode();
  if (!on) return null;
  return <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200"><Emo e="🧪" /> Este servidor está en <strong>modo prueba</strong>: no sincroniza con {SINCRONIZA}, ni hace copias programadas.</p>;
}

/** Ajustes › Servidor (solo administrador): activar o apagar el modo prueba sin tocar ficheros. */
export function TestModeSettings() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const showAlert = useAlert();
  const { data } = useQuery({ queryKey: ["test-mode-admin"], queryFn: () => api.get<{ testMode: boolean; fromEnv: boolean }>("/test-mode"), retry: false });
  const save = useMutation({
    mutationFn: (v: boolean) => api.put<{ testMode: boolean; fromEnv: boolean }>("/test-mode", { testMode: v }),
    onSuccess: (r) => {
      qc.setQueryData(["test-mode-admin"], r);
      void qc.invalidateQueries({ queryKey: ["server-test-mode"] });
    },
    onError: (e) => void showAlert("No se ha podido cambiar", (e as Error).message),
  });
  if (!data) return null;
  const change = async (v: boolean) => {
    const ok = v
      ? await confirm({ title: "¿Activar el modo prueba?", message: `El servidor dejará de sincronizar con ${SINCRONIZA}, y de hacer copias programadas. Lo que ya hay se queda como está.`, confirmText: "Activar" })
      : await confirm({ title: "¿Apagar el modo prueba?", message: `Se retomarán las sincronizaciones con ${SINCRONIZA} y las copias programadas. Si este servidor tiene datos de prueba, podrían escribir en tus cuentas reales.`, confirmText: "Apagar el modo prueba", danger: true });
    if (ok) save.mutate(v);
  };
  return (
    <section className="card mb-4">
      <h2 className="section-title"><Emo e="🧪" /> Modo prueba del servidor</h2>
      <label className="flex items-start gap-3">
        <input {...iosSwitch} type="checkbox" role="switch" className="m3-switch mt-0.5 shrink-0" checked={data.testMode} disabled={save.isPending} onChange={(e) => void change(e.target.checked)} />
        <span className="text-sm">
          <span className="font-medium">Modo prueba {data.testMode ? "activado" : "apagado"}</span>
          <span className="block text-slate-500">Activado, el servidor no sincroniza con {SINCRONIZA}, ni hace copias programadas. Se ve un aviso en la cabecera. Sirve para probar con datos copiados sin tocar tus cuentas de verdad.</span>
          {data.fromEnv && <span className="mt-1 block text-xs text-slate-400">Este servidor arranca en modo prueba por su configuración (<code>MODO_PRUEBA</code>); lo que elijas aquí manda sobre ella.</span>}
        </span>
      </label>
    </section>
  );
}
