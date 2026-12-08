/** Lite: el recuadro de Google Drive en Ajustes › Copias. Explicado para quien no sabe nada de esto. */
import { Select } from "./Select";
import { useEffect, useState, type FormEvent } from "react";
import { bajarCopia, borrarCopia, conectar, desconectar, guardarAjustes, leerAjustes, listaCopias, type Ajustes, type Cada, type Copia } from "../lib/liteDrive";
import { CopiaEnMarcha } from "./LiteCopiaEnMarcha";
import { useAlert, useConfirm } from "./Dialogs";
import { Emo } from "./Icon";
import { Section } from "./Section";

const cuando = (iso: string) => new Date(iso).toLocaleString("es-ES", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
const peso = (bytes?: string) => {
  const mb = Number(bytes ?? 0) / 1024 / 1024;
  return mb < 0.1 ? "menos de 0,1 MB" : `${mb.toFixed(1).replace(".", ",")} MB`;
};

export function LiteDriveBox({ onRecuperar }: { onRecuperar: (f: File) => void }) {
  const [a, setA] = useState<Ajustes | null>(leerAjustes);
  const [busy, setBusy] = useState("");
  const [copias, setCopias] = useState<Copia[] | null>(null);
  const [copiando, setCopiando] = useState(false);
  const [cambiarClave, setCambiarClave] = useState(false);
  const alert = useAlert();
  const confirm = useConfirm();

  useEffect(() => {
    const al = () => setA(leerAjustes());
    window.addEventListener("agendario-copia", al);
    return () => window.removeEventListener("agendario-copia", al);
  }, []);

  async function hacer(que: string, f: () => Promise<void>) {
    setBusy(que);
    try {
      await f();
    } catch (e) {
      const err = e as Error & { code?: string };
      if (err.code !== "CANCELADO") await alert("No se ha podido", err.code === "SIN_PERMISO" ? "Google me pide permiso otra vez: pulsa «Volver a conectar»." : err.message);
    } finally {
      setBusy("");
    }
  }

  const unir = () =>
    hacer("Conectando…", async () => {
      const cuenta = await conectar();
      guardarAjustes({ cada: "semana", guardar: 5, ...leerAjustes(), cuenta });
      setCopias(await listaCopias());
    });

  const ver = () => hacer("Buscando…", async () => setCopias(await listaCopias()));

  if (!a)
    return (
      <Section icon="📤" title="Copia en Google Drive" desc="Para no perder tu agenda si pierdes, rompes o cambias de móvil.">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
          <li>Pulsa <strong>Conectar con Google</strong>.</li>
          <li>Elige tu cuenta de Google (la de Gmail).</li>
          <li>Pulsa <strong>Permitir</strong> o <strong>Continuar</strong>.</li>
        </ol>
        <p className="text-sm text-slate-500">La app solo puede ver sus propias copias: no puede mirar tus fotos ni tus documentos de Drive.</p>
        <button type="button" className="btn-primary" disabled={!!busy} onClick={() => void unir()}>{busy || "Conectar con Google"}</button>
      </Section>
    );

  return (
    <Section icon="📤" title="Copia en Google Drive" desc={`Conectado como ${a.cuenta}`}>
      {!a.clave || cambiarClave ? (
        <>
          {copias && copias.length > 0 && !a.ultima && !a.clave && (
            <p className="rounded-2xl bg-amber-100 p-3 text-sm text-amber-900">Ya tienes copias en tu Drive. Si este es un móvil nuevo, <strong>recupera una</strong> antes de seguir (más abajo).</p>
          )}
          <Clave onGuardar={(clave) => { guardarAjustes({ ...a, clave }); setCambiarClave(false); }} onCancelar={a.clave ? () => setCambiarClave(false) : undefined} />
        </>
      ) : (
        <>
          <p className="text-sm text-slate-600">{a.ultima ? <>Última copia en Drive: <strong>{cuando(a.ultima)}</strong></> : "Todavía no hay ninguna copia desde este móvil."}</p>
          <button type="button" className="btn-primary" onClick={() => setCopiando(true)}><Emo e="💾" /> Copiar ahora</button>
          <label className="block">
            <span className="label">Copia automática</span>
            <Select className="select" value={a.cada} onChange={(e) => guardarAjustes({ ...a, cada: e.target.value as Cada })}>
              <option value="dia">Cada día</option>
              <option value="semana">Cada semana</option>
              <option value="mes">Cada mes</option>
              <option value="no">No, solo cuando yo la pida</option>
            </Select>
          </label>
          <label className="block">
            <span className="label">Cuántas copias guardar</span>
            <Select className="select" value={a.guardar} onChange={(e) => guardarAjustes({ ...a, guardar: Number(e.target.value) })}>
              {[1, 3, 5, 10, 20, 30].map((n) => <option key={n} value={n}>{n === 1 ? "Solo la última" : `Las ${n} últimas`}</option>)}
            </Select>
          </label>
          <p className="text-sm text-slate-500">La copia automática se hace <strong>al abrir la app</strong> cuando toca, y solo si has cambiado algo.</p>
        </>
      )}

      <div className="space-y-2">
        <button type="button" className="btn-ghost border border-slate-200" disabled={!!busy} onClick={() => void ver()}>{busy || "Ver y recuperar copias"}</button>
        <p className="text-sm text-slate-500">Se guardan en un espacio oculto de tu Drive: no las verás entre tus archivos, pero aquí sí. En un móvil nuevo: instala la app, conecta con Google y recupera la última.</p>
        {copias && (copias.length === 0 ? (
          <p className="text-sm text-slate-600">No hay ninguna copia todavía.</p>
        ) : (
          <ul className="space-y-2">
            {copias.map((c) => (
              <li key={c.id} className="rounded-2xl border border-slate-200 p-3">
                <p className="text-sm font-medium text-slate-800">{cuando(c.createdTime)}</p>
                <p className="text-xs text-slate-500">{peso(c.size)}</p>
                <div className="mt-2 flex justify-between gap-2">
                  <button type="button" className="btn-ghost border border-slate-200" disabled={!!busy} onClick={() => void hacer("Descargando…", async () => onRecuperar(await bajarCopia(c)))}>Recuperar</button>
                  <button
                    type="button"
                    className="btn-ghost text-red-700"
                    disabled={!!busy}
                    onClick={() => void hacer("Borrando…", async () => {
                      if (!(await confirm({ title: "¿Borrar esta copia?", message: `La del ${cuando(c.createdTime)}. No se puede deshacer.`, confirmText: "Borrar", danger: true }))) return;
                      await borrarCopia(c.id);
                      setCopias(await listaCopias());
                    })}
                  >
                    <Emo e="🗑️" /> Borrar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-3">
        {a.clave && <button type="button" className="btn-ghost" onClick={() => setCambiarClave(true)}>Cambiar contraseña</button>}
        <button type="button" className="btn-ghost" disabled={!!busy} onClick={() => void unir()}>Volver a conectar</button>
        <button
          type="button"
          className="btn-ghost text-red-700"
          onClick={() => void (async () => {
            if (await confirm({ title: "¿Desconectar Google Drive?", message: "Dejarán de hacerse copias. Las que ya hay en tu Drive no se borran.", confirmText: "Desconectar", danger: true })) {
              await desconectar();
              setCopias(null);
            }
          })()}
        >
          Desconectar
        </button>
      </div>
      {copiando && <CopiaEnMarcha mensaje="Haciendo la copia en Google Drive…" onFin={() => { setCopiando(false); if (copias) void ver(); }} />}
    </Section>
  );
}

function Clave({ onGuardar, onCancelar }: { onGuardar: (clave: string) => void; onCancelar?: () => void }) {
  const [clave, setClave] = useState("");
  const [otra, setOtra] = useState("");
  const [ver, setVer] = useState(false);
  const vale = clave.length >= 8 && clave === otra;
  const fallo = clave && clave.length < 8 ? "Al menos 8 caracteres." : otra && clave !== otra ? "Las dos contraseñas no coinciden." : "";
  return (
    <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); if (vale) onGuardar(clave); }}>
      <p className="text-sm text-slate-700">Inventa una <strong>contraseña para tus copias</strong>. No es la de Google. Apúntala: <strong>sin ella no se pueden recuperar</strong>.</p>
      <label className="block"><span className="label">Contraseña</span><input className="input" type={ver ? "text" : "password"} value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="new-password" /></label>
      <label className="block"><span className="label">Repítela</span><input className="input" type={ver ? "text" : "password"} value={otra} onChange={(e) => setOtra(e.target.value)} autoComplete="new-password" /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} /> Ver lo que escribo</label>
      {fallo && <p className="text-sm text-red-700">{fallo}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={!vale}>Guardar contraseña</button>
        {onCancelar && <button type="button" className="btn-ghost" onClick={onCancelar}>Cancelar</button>}
      </div>
    </form>
  );
}
