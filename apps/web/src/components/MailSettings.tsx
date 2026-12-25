import { iosSwitch } from "../lib/platform";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactElement, type ReactNode } from "react";
import { api } from "../lib/api";
import { useAlert, useConfirm } from "./Dialogs";
import { Select } from "./Select";

type SectionT = (p: { icon: ReactNode; title: string; desc?: string; children: ReactNode }) => ReactElement;
type Service = "fastmail" | "gmail" | "smtp";
export type MailStatus = {
  service: Service; username: string; host?: string; port?: number; secure?: boolean; from?: string;
  alertPrivate: boolean; lastError?: string | null; lastSentAt?: string | null;
  configured: boolean; hasPassword: boolean; to: string;
};

const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "nunca");

/** Ajustes → Cuenta → Correo de avisos: el servicio lo elige cada usuario y se le piden solo sus datos. */
export function MailSettings({ Section }: { Section: SectionT }) {
  const qc = useQueryClient();
  const showAlert = useAlert();
  const confirm = useConfirm();
  const { data: st } = useQuery({ queryKey: ["mail"], queryFn: () => api.get<MailStatus>("/mail") });
  const [service, setService] = useState<Service | "">("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [host, setHost] = useState("");
  const [port, setPort] = useState("587");
  const [secure, setSecure] = useState(false);
  const [from, setFrom] = useState("");
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!st) return;
    setService(st.configured ? st.service : "");
    setUsername(st.username || st.to);
    setHost(st.host ?? "");
    setPort(String(st.port ?? 587));
    setSecure(!!st.secure);
    setFrom(st.from ?? "");
    setPassword("");
  }, [st]);

  const done = (s: MailStatus) => { qc.setQueryData(["mail"], s); qc.invalidateQueries({ queryKey: ["wizard"] }); setEditing(false); };
  const save = useMutation({
    mutationFn: () => api.put<MailStatus>("/mail", {
      service, username: username.trim(), password: password || undefined,
      ...(service === "smtp" ? { host: host.trim(), port: Number(port) || 587, secure } : {}),
      from: from.trim() || undefined,
    }),
    onSuccess: done,
    onError: (e) => showAlert("No se ha podido guardar", (e as Error).message),
  });
  const test = useMutation({
    mutationFn: () => api.post<MailStatus>("/mail/test"),
    onSuccess: (s) => { qc.setQueryData(["mail"], s); showAlert("Correo enviado", `Revisa la bandeja de ${s.to}.`); },
    onError: (e) => { qc.invalidateQueries({ queryKey: ["mail"] }); showAlert("No se ha podido enviar", (e as Error).message); },
  });
  const setAlert = useMutation({
    mutationFn: (alertPrivate: boolean) => api.put<MailStatus>("/mail", { service: st!.service, username: st!.username, host: st!.host, port: st!.port, secure: st!.secure, from: st!.from, alertPrivate }),
    onSuccess: (s) => qc.setQueryData(["mail"], s),
  });
  const forget = useMutation({
    mutationFn: () => api.del("/mail"),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["mail"] }); qc.invalidateQueries({ queryKey: ["wizard"] }); },
  });

  const form = !st?.configured || editing;
  const isGmail = service === "gmail";
  return (
    <Section icon="✉️" title="Correo de avisos" desc="Para que Agendario te escriba si hay intentos fallidos con la clave del espacio privado. El aviso llega al correo de tu cuenta.">
      {!st ? (
        <p className="text-sm text-slate-500">Cargando…</p>
      ) : form ? (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (service) save.mutate(); }}>
          <div>
            <label className="label" htmlFor="ml-service">¿Con qué servicio mandamos el correo?</label>
            <Select id="ml-service" className="input" value={service} onChange={(e) => setService(e.target.value as Service | "")}>
              <option value="">Elige uno…</option>
              <option value="fastmail">Fastmail</option>
              <option value="gmail">Gmail</option>
              <option value="smtp">Otro (servidor SMTP)</option>
            </Select>
          </div>
          {service === "smtp" && (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="ml-host">Servidor SMTP</label>
                <input id="ml-host" className="input" value={host} onChange={(e) => setHost(e.target.value)} placeholder="smtp.tudominio.es" autoComplete="off" />
              </div>
              <div>
                <label className="label" htmlFor="ml-port">Puerto</label>
                <input id="ml-port" className="input" inputMode="numeric" value={port} onChange={(e) => setPort(e.target.value.replace(/\D/g, ""))} />
              </div>
              <label className="flex items-center gap-2 text-sm sm:col-span-3">
                <input {...iosSwitch} type="checkbox" checked={secure} onChange={(e) => { setSecure(e.target.checked); setPort(e.target.checked ? "465" : "587"); }} />
                Conexión segura directa (SSL, puerto 465). Si no, se usa STARTTLS (587).
              </label>
            </div>
          )}
          {service && (
            <>
              <div>
                <label className="label" htmlFor="ml-user">{service === "smtp" ? "Usuario" : service === "gmail" ? "Tu correo de Gmail" : "Tu correo de Fastmail"}</label>
                <input id="ml-user" className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" />
              </div>
              <div>
                <label className="label" htmlFor="ml-pass">{service === "smtp" ? "Contraseña" : "Contraseña de aplicación"}</label>
                <input id="ml-pass" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder={st.hasPassword ? "Sin cambios" : ""} />
                {service === "fastmail" && <p className="mt-1 text-xs text-slate-500">En Fastmail: <strong>Ajustes → Contraseña y seguridad → Contraseñas de aplicaciones</strong> → crea una con acceso a «Correo (SMTP)».</p>}
                {isGmail && <p className="mt-1 text-xs text-slate-500">En tu cuenta de Google, con la verificación en dos pasos activada: <strong>Seguridad → Contraseñas de aplicaciones</strong>. No es la contraseña normal. En Google Workspace, el administrador debe permitirlas.</p>}
              </div>
              <div>
                <label className="label" htmlFor="ml-from">Remitente (opcional)</label>
                <input id="ml-from" className="input" value={from} onChange={(e) => setFrom(e.target.value)} placeholder={username || "el mismo usuario"} />
              </div>
              <p className="text-xs text-slate-500">Se guarda solo en tu servidor de Agendario. Los avisos llegan a <strong>{st.to}</strong>.</p>
            </>
          )}
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" disabled={!service || !username.trim() || (!password && !st.hasPassword) || (service === "smtp" && !host.trim()) || save.isPending}>{save.isPending ? "Guardando…" : "Guardar"}</button>
            {st.configured && <button type="button" className="btn-ghost" onClick={() => setEditing(false)}>Cancelar</button>}
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
            ✓ {st.service === "fastmail" ? "Fastmail" : st.service === "gmail" ? "Gmail" : st.host} · {st.username} → avisos a {st.to}
            <span className="block text-xs text-emerald-800">Último envío: {when(st.lastSentAt)}</span>
          </p>
          {st.lastError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">⚠️ {st.lastError}</p>}
          <label className="flex items-start gap-2 text-sm">
            <input {...iosSwitch} type="checkbox" className="mt-0.5" checked={st.alertPrivate} onChange={(e) => setAlert.mutate(e.target.checked)} />
            <span>Avisarme por correo de los intentos fallidos con la clave del espacio privado<span className="block text-xs text-slate-500">Al llegar a 5 fallos seguidos, y cada 5 más. El correo no lleva claves ni datos privados.</span></span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-ghost border border-slate-200" onClick={() => test.mutate()} disabled={test.isPending}>{test.isPending ? "Enviando…" : "Enviar correo de prueba"}</button>
            <button type="button" className="btn-ghost border border-slate-200" onClick={() => setEditing(true)}>Cambiar</button>
            <button type="button" className="btn-ghost border border-slate-200 text-red-700" onClick={async () => { if (await confirm({ title: "Quitar el correo de avisos", message: "Dejarás de recibir avisos por correo.", confirmText: "Quitar" })) forget.mutate(); }}>Quitar</button>
          </div>
        </div>
      )}
    </Section>
  );
}
