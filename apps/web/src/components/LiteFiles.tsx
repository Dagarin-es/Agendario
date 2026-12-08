/** Lite: qué hacer con un fichero exportado (dentro de la app no existe «descargar»). */
import { Capacitor, registerPlugin } from "@capacitor/core";
import { useEffect, useState } from "react";
import { getFile, saveBlob, setSaver } from "../lib/api";
import { hideToast, showToast } from "../lib/toast";
import { Modal, useAlert } from "./Dialogs";
import { toBase64 } from "./ShareContact";

type Ficheros = {
  escribir(o: { name: string; data: string; nuevo: boolean }): Promise<void>;
  compartir(o: { name: string; mime: string }): Promise<void>;
  guardar(o: { name: string; mime: string }): Promise<{ guardado: boolean }>;
  abrir(o: { name: string; mime: string }): Promise<void>;
};
const ficheros = registerPlugin<Ficheros>("Ficheros");
const TROZO = 512 * 1024;

/** El fichero pasa al móvil a trozos (puede ser grande). */
async function volcar(blob: Blob, name: string) {
  for (let i = 0; i === 0 || i < blob.size; i += TROZO) await ficheros.escribir({ name, data: await toBase64(blob.slice(i, i + TROZO)), nuevo: i === 0 });
}

export function LiteFiles() {
  const [file, setFile] = useState<{ blob: Blob; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const alert = useAlert();

  useEffect(() => {
    if (Capacitor.isNativePlatform()) setSaver((blob, name) => { hideToast(); setFile({ blob, name }); });
    // Los enlaces de «Exportar .vcf» no llevan a ningún servidor: se pide el fichero al motor de dentro
    const click = (e: MouseEvent) => {
      // Adjuntos: se abren con la app del móvil que sepa leerlos; si no hay ninguna, se guardan o comparten
      const adjunto = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="/api/attachments/"]');
      if (adjunto && Capacitor.isNativePlatform()) {
        e.preventDefault();
        getFile(adjunto.getAttribute("href")!.slice(4), "archivo")
          .then(async (f) => {
            await volcar(f.blob, f.name);
            await ficheros.abrir({ name: f.name, mime: f.blob.type || "*/*" }).catch(() => setFile(f));
          })
          .catch((err) => void alert("No se ha podido abrir", (err as Error).message));
        return;
      }
      const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="/api/export/"]');
      if (!a) return;
      e.preventDefault();
      showToast("Preparando el fichero…", { ms: 4000 });
      getFile(a.getAttribute("href")!.slice(4), "contactos.vcf")
        .then((f) => saveBlob(f.blob, f.name))
        .catch((err) => void alert("No se ha podido exportar", (err as Error).message));
    };
    document.addEventListener("click", click, true);
    return () => { document.removeEventListener("click", click, true); setSaver(null); };
  }, [alert]);

  if (!file) return null;
  const mime = file.name.endsWith(".vcf") ? "text/x-vcard" : file.blob.type || "*/*";
  const mb = file.blob.size / 1024 / 1024;

  async function send(save: boolean) {
    const { blob, name } = file!;
    setBusy(true);
    try {
      await volcar(blob, name);
      if (!save) await ficheros.compartir({ name, mime });
      else if (!(await ficheros.guardar({ name, mime })).guardado) return;
      else showToast("Fichero guardado", { ms: 2500 });
      if (name.startsWith("agendario-lite-")) {
        localStorage.setItem("agendario-lite-ultima-copia", new Date().toISOString());
        window.dispatchEvent(new Event("agendario-copia"));
      }
      setFile(null);
    } catch (e) {
      await alert("No se ha podido", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Fichero preparado"
      onClose={() => setFile(null)}
      size="sm"
      footer={
        <>
          <button type="button" className="btn-ghost mr-auto" onClick={() => setFile(null)}>Cancelar</button>
          <button type="button" className="btn-ghost border border-slate-200" disabled={busy} onClick={() => void send(false)}>Compartir…</button>
          <button type="button" className="btn-primary" disabled={busy} onClick={() => void send(true)}>{busy ? "Preparando…" : "Guardar en el móvil"}</button>
        </>
      }
    >
      <p className="p-4 text-sm text-slate-700"><strong className="break-all">{file.name}</strong> · {mb < 0.1 ? "menos de 0,1" : mb.toFixed(1).replace(".", ",")} MB</p>
    </Modal>
  );
}
