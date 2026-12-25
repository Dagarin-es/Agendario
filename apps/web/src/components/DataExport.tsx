import { useState } from "react";
import { postFile, saveBlob } from "../lib/api";
import { nativeApi } from "../lib/native";
import { isApp, iosSwitch } from "../lib/platform";
import { showToast } from "../lib/toast";
import { useAlert } from "./Dialogs";
import { toBase64 } from "./ShareContact";
import { Section } from "./Section";

const OPTIONS = [
  { key: "dates", label: "Efemérides y sus adjuntos" },
  { key: "gifts", label: "Regalos: ideas, regalados y recibidos" },
  { key: "notes", label: "Apuntes, llamadas y citas (con sus adjuntos)" },
  { key: "projects", label: "Avisos y proyectos" },
  { key: "wishes", label: "Deseos (sin las listas ni los invitados)" },
] as const;
type Key = (typeof OPTIONS)[number]["key"];

/** 2.10.0 · Ajustes › Datos › Exportar mis datos: un .agendario con toda tu agenda, sin ajustes ni sincronización. */
export function DataExport() {
  const showAlert = useAlert();
  const [on, setOn] = useState<Record<Key, boolean>>({ dates: true, gifts: true, notes: true, projects: true, wishes: false });
  const [encrypt, setEncrypt] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = !encrypt || password.length >= 8;

  const go = async () => {
    setBusy(true);
    try {
      const f = await postFile("/export/data", { ...on, ...(encrypt ? { password } : {}) }, "agendario-datos.agendario");
      if (isApp && nativeApi.shareContent) {
        await nativeApi.shareContent({ data: await toBase64(f.blob), name: f.name, mime: "application/octet-stream" });
      } else {
        saveBlob(f.blob, f.name);
        showToast(`Descargado: ${f.name}`, { ms: 3500 });
      }
    } catch (e) {
      showAlert("No se ha podido exportar", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section icon="📦" title="Exportar mis datos" desc="Un fichero .agendario con toda tu agenda: como un .vcf, pero completo. No lleva usuarios, ajustes ni nada de sincronización (Fastmail, Google, Todoist, calendarios).">
      <div className="space-y-2 text-sm">
        <label className="flex items-center gap-2 text-slate-500"><input type="checkbox" checked disabled /> Contactos, fotos, etiquetas, favoritos, fechas importantes y relaciones (siempre)</label>
        {OPTIONS.map((o) => (
          <label key={o.key} className="flex items-center gap-2">
            <input type="checkbox" checked={on[o.key]} onChange={(e) => setOn({ ...on, [o.key]: e.target.checked })} /> {o.label}
          </label>
        ))}
        <label className="flex items-center gap-2 pt-1 font-medium">
          <input {...iosSwitch} type="checkbox" checked={encrypt} onChange={(e) => setEncrypt(e.target.checked)} /> Cifrar con contraseña
        </label>
        {encrypt && (
          <label className="block max-w-sm">
            <span className="label">Contraseña (mínimo 8 caracteres)</span>
            <input className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <span className="mt-1 block text-xs text-slate-500">Si la pierdes, no se puede abrir el fichero. Sin contraseña, cualquiera que lo tenga podrá leerlo.</span>
          </label>
        )}
      </div>
      <div>
        <button className="btn-primary" disabled={busy || !ready} onClick={go}>{busy ? "Preparando el fichero…" : "Exportar ahora"}</button>
      </div>
    </Section>
  );
}
