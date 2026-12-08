/** Lite: copia de seguridad cifrada a un fichero, y restaurarla. */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { createStore, clear } from "idb-keyval";
import { api, downloadPost } from "../lib/api";
import { Modal, useAlert, useConfirm } from "./Dialogs";
import { Emo } from "./Icon";
import { Section } from "./Section";
import { LiteDriveBox } from "./LiteDriveBox";
import { guardarAjustes, huboCambios, leerAjustes } from "../lib/liteDrive";
import { openExternal } from "../lib/open";
import { LITE_COMPLETA } from "../lib/platform";

type Resumen = { createdAt: string; contactos: number; regalos: number; citas: number; apuntes: number };
const ULTIMA = "agendario-lite-ultima-copia";
const n = (num: number, uno: string, varios: string) => `${num} ${num === 1 ? uno : varios}`;
const cuando = (iso: string) => new Date(iso).toLocaleString("es-ES", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function LiteCopias() {
  const [ultima, setUltima] = useState(() => localStorage.getItem(ULTIMA));
  const [nueva, setNueva] = useState(false);
  const [fichero, setFichero] = useState<File | null>(null);
  const input = useRef<HTMLInputElement>(null);
  // «Pasar a Agendario» desde el menú: se abre la explicación al llegar
  const [params, setParams] = useSearchParams();
  const [pasar, setPasar] = useState(false);
  useEffect(() => {
    if (!params.has("pasar")) return;
    setPasar(true);
    setParams({ tab: "copias" }, { replace: true });
  }, [params, setParams]);

  useEffect(() => {
    const al = () => setUltima(localStorage.getItem(ULTIMA));
    window.addEventListener("agendario-copia", al);
    return () => window.removeEventListener("agendario-copia", al);
  }, []);

  return (
    <>
      <LiteDriveBox onRecuperar={setFichero} />
      <Section icon="🛟" title="Copia en un fichero" desc="Un solo fichero, cifrado con tu contraseña, con contactos, fotos, regalos, fechas, citas, apuntes y archivos. Guárdalo fuera del móvil.">
        <p className="text-sm text-slate-600">{ultima ? <>Última copia: <strong>{cuando(ultima)}</strong></> : "Todavía no has hecho ninguna copia."}</p>
        <button type="button" className="btn-primary" onClick={() => setNueva(true)}><Emo e="💾" /> Hacer copia ahora</button>
      </Section>
      <Section icon="📥" title="Restaurar una copia" desc="Sustituye todo lo que hay ahora en este móvil por lo de la copia.">
        <button type="button" className="btn-ghost border border-slate-200" onClick={() => input.current?.click()}>Elegir fichero…</button>
        <input ref={input} type="file" className="hidden" onChange={(e) => { setFichero(e.target.files?.[0] ?? null); e.target.value = ""; }} />
      </Section>
      <Section icon="🚀" title="Pasar a Agendario" desc="La versión completa, con tu propio servidor: tus contactos en el ordenador y en el móvil, y mucho más.">
        <button type="button" className="btn-ghost border border-slate-200" onClick={() => setPasar(true)}>Cómo pasar mis datos</button>
      </Section>
      {pasar && <Pasar onClose={() => setPasar(false)} onCrear={() => { setPasar(false); setNueva(true); }} />}
      {nueva && <Hacer onClose={() => setNueva(false)} />}
      {fichero && <Restaurar fichero={fichero} onClose={() => setFichero(null)} />}
    </>
  );
}

function Pasar({ onClose, onCrear }: { onClose: () => void; onCrear: () => void }) {
  const paso = "flex gap-3";
  const num = "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-800";
  return (
    <Modal title="Pasar a Agendario" onClose={onClose} footer={<button type="button" className="btn-ghost mr-auto" onClick={onClose}>Cerrar</button>}>
      <div className="space-y-4 p-4 text-sm text-slate-700">
        <p>Agendario completo se instala en <strong>un servidor tuyo</strong> (un miniordenador o un NAS en casa). Tus datos pasan así:</p>
        <button type="button" className="btn-ghost border border-slate-200" onClick={() => openExternal(LITE_COMPLETA)}>Qué ganas al pasar</button>
        <ol className="space-y-4">
          <li className={paso}>
            <span className={num}>1</span>
            <div className="space-y-2">
              <p><strong>Instala Agendario</strong> en tu servidor y crea tu usuario. Si ya lo tienes, actualízalo.</p>
              <button type="button" className="btn-ghost border border-slate-200" onClick={() => openExternal("https://dagarin.es/agendario#instalar")}>Cómo se instala</button>
            </div>
          </li>
          <li className={paso}>
            <span className={num}>2</span>
            <div className="space-y-2">
              <p><strong>Crea el fichero</strong> con tus datos. Ponle una contraseña y guárdalo o envíatelo.</p>
              <button type="button" className="btn-primary" onClick={onCrear}><Emo e="💾" /> Crear el fichero</button>
            </div>
          </li>
          <li className={paso}>
            <span className={num}>3</span>
            <p>En Agendario, entra en <strong>Ajustes</strong> › <strong>Sincronización</strong> › <strong>Traer de Agendario Lite</strong>, elige el fichero y escribe la contraseña.</p>
          </li>
        </ol>
        <p className="rounded-xl bg-indigo-50 p-3">Allí <strong>solo se añade</strong> a tu usuario: no se borra nada. Y aquí en la Lite tus datos se quedan como están.</p>
      </div>
    </Modal>
  );
}

function Hacer({ onClose }: { onClose: () => void }) {
  const [clave, setClave] = useState("");
  const [otra, setOtra] = useState("");
  const [ver, setVer] = useState(false);
  const [busy, setBusy] = useState(false);
  const alert = useAlert();
  const fallo = clave && clave.length < 8 ? "Al menos 8 caracteres." : otra && clave !== otra ? "Las dos contraseñas no coinciden." : "";

  async function hacer(e: FormEvent) {
    e.preventDefault();
    if (clave.length < 8 || clave !== otra) return;
    setBusy(true);
    try {
      await downloadPost("/lite/copia", { password: clave }, "agendario-lite.tar.gz.age");
      onClose();
    } catch (err) {
      setBusy(false);
      await alert("No se ha podido hacer la copia", (err as Error).message);
    }
  }

  return (
    <Modal title="Contraseña de la copia" onClose={onClose} size="sm">
      <form className="space-y-3 p-4" onSubmit={(e) => void hacer(e)}>
        <p className="text-sm text-slate-600">Te la pedirá al restaurar. <strong>Si la olvidas, la copia no se puede abrir.</strong></p>
        <label className="block"><span className="label">Contraseña</span><input className="input" type={ver ? "text" : "password"} value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="new-password" /></label>
        <label className="block"><span className="label">Repítela</span><input className="input" type={ver ? "text" : "password"} value={otra} onChange={(e) => setOtra(e.target.value)} autoComplete="new-password" /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} /> Ver lo que escribo</label>
        {fallo && <p className="text-sm text-red-700">{fallo}</p>}
        <div className="flex justify-between gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn-primary" disabled={busy || clave.length < 8 || clave !== otra}>{busy ? "Preparando…" : "Crear copia"}</button>
        </div>
      </form>
    </Modal>
  );
}

function Restaurar({ fichero, onClose }: { fichero: File; onClose: () => void }) {
  const [clave, setClave] = useState("");
  const [busy, setBusy] = useState("");
  const alert = useAlert();
  const confirm = useConfirm();

  async function abrir(e: FormEvent) {
    e.preventDefault();
    setBusy("Abriendo…");
    try {
      const form = new FormData();
      form.set("file", fichero);
      form.set("password", clave);
      const r = await api.post<Resumen>("/lite/copia/abrir", form);
      const ok = await confirm({
        title: "¿Sustituir todo por esta copia?",
        message: `Copia del ${cuando(r.createdAt)}: ${n(r.contactos, "contacto", "contactos")}, ${n(r.regalos, "regalo", "regalos")}, ${n(r.citas, "cita", "citas")} y ${n(r.apuntes, "apunte", "apuntes")}. Lo que hay ahora en el móvil se borrará.`,
        confirmText: "Sustituir todo",
        danger: true,
      });
      if (!ok) return onClose();
      setBusy("Restaurando…");
      await api.post("/lite/copia/restaurar");
      huboCambios(); // lo de ahora ya no es lo de la última copia
      // Móvil nuevo con Drive conectado: la contraseña que ha abierto la copia sirve para las siguientes
      const drive = leerAjustes();
      if (drive && !drive.clave) guardarAjustes({ ...drive, clave });
      await clear(createStore("agendario-cache", "queries"));
      location.replace("/");
    } catch (err) {
      setBusy("");
      await alert("No se ha podido restaurar", (err as Error).message);
    }
  }

  return (
    <Modal title="Restaurar copia" onClose={busy ? () => {} : onClose} size="sm" animate={false}>
      <form className="space-y-3 p-4" onSubmit={(e) => void abrir(e)}>
        <p className="break-all text-sm text-slate-600">{fichero.name}</p>
        <label className="block"><span className="label">Contraseña de la copia</span><input className="input" type="password" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="current-password" /></label>
        <div className="flex justify-between gap-2 pt-1">
          <button type="button" className="btn-ghost" disabled={!!busy} onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn-primary" disabled={!!busy || !clave}>{busy || "Abrir"}</button>
        </div>
      </form>
    </Modal>
  );
}
