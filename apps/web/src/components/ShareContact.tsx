import { useMemo, useState } from "react";
import { defaultShareKeys, shareGroups, shareText, type ContactDetail } from "@agendario/shared";
import { postFile, saveBlob } from "../lib/api";
import { mailPackage } from "../lib/installed";
import { emailShareLink, isWebLink } from "../lib/links";
import { haptic, nativeApi } from "../lib/native";
import { isApp } from "../lib/platform";
import { showToast } from "../lib/toast";
import { copyValue } from "./Copyable";
import { Modal, useAlert } from "./Dialogs";
import { Icon, Emo } from "./Icon";
import { useUserPrefs } from "./QuickActions";

type Way = "text" | "pdf" | "mail" | "vcf";
const ways: [Way, string, string, string][] = [
  ["text", "💬", "Texto", "Para WhatsApp u otra app"],
  ["pdf", "📄", "PDF", "Ficha maquetada"],
  ["mail", "✉️", "Correo", isApp ? "Redactado, con PDF adjunto" : "Redactado, listo para enviar"],
  ["vcf", "👤", "Tarjeta de contacto", "Fichero .vcf para su agenda"],
];

export const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(new Error("No se ha podido preparar el fichero"));
    r.readAsDataURL(blob);
  });

/** Compartir un contacto: primero se eligen los datos y después cómo enviarlos. */
export function ShareContact({ c, onClose }: { c: ContactDetail; onClose: () => void }) {
  const groups = useMemo(() => shareGroups(c), [c]);
  const allKeys = useMemo(() => groups.flatMap((g) => g.options.map((o) => o.key)), [groups]);
  const [keys, setKeys] = useState<Set<string>>(() => new Set(defaultShareKeys(c)));
  const [step, setStep] = useState<1 | 2>(1);
  const [way, setWay] = useState<Way>("text");
  const [busy, setBusy] = useState(false);
  const alert = useAlert();
  const { data: prefs } = useUserPrefs();

  const selected = allKeys.filter((k) => keys.has(k));
  const text = shareText(c, selected);
  const subject = `Contacto: ${c.displayName}`;
  const toggle = (k: string) => setKeys((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  const file = (format: "pdf" | "vcf") => postFile(`/contacts/${c.id}/share/${format}`, { keys: selected }, `contacto.${format}`);

  /** Comparte (o, si no se puede, descarga) la ficha en PDF o la tarjeta. */
  async function sendFile(format: "pdf" | "vcf", download = false) {
    const f = await file(format);
    // En Android, WhatsApp y la agenda solo reconocen la tarjeta como «text/x-vcard»
    const mime = format === "pdf" ? "application/pdf" : isApp ? "text/x-vcard" : "text/vcard";
    if (isApp && nativeApi.shareContent) {
      await nativeApi.shareContent({ data: await toBase64(f.blob), name: f.name, mime });
      return;
    }
    const share = new File([f.blob], f.name, { type: mime });
    if (!download && navigator.canShare?.({ files: [share] })) {
      try {
        await navigator.share({ files: [share] });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    saveBlob(f.blob, f.name);
    showToast(`Descargado: ${f.name}`, { ms: 3500 });
  }

  async function sendText() {
    if (isApp && nativeApi.shareContent) return nativeApi.shareContent({ text });
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  }

  async function sendMail() {
    if (isApp && nativeApi.shareContent) {
      const f = await file("pdf");
      return nativeApi.shareContent({ mail: true, package: mailPackage(prefs?.emailApp), subject, text, data: await toBase64(f.blob), name: f.name, mime: "application/pdf" });
    }
    const href = emailShareLink(prefs?.emailApp, "", subject, text);
    if (isWebLink(href)) window.open(href, "_blank", "noopener");
    else window.location.href = href;
  }

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    void haptic();
    try {
      await fn();
    } catch (e) {
      await alert("No se ha podido compartir", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const photoOnly = selected.every((k) => k === "photo");

  return (
    <Modal
      title={step === 1 ? `Compartir a ${c.displayName}` : "¿Cómo lo envías?"}
      onClose={onClose}
      size="md"
      full
      footer={
        step === 1 ? (
          <>
            <button type="button" className="btn-ghost mr-auto" onClick={onClose}>Cancelar</button>
            <button type="button" className="btn-primary" disabled={!selected.length || photoOnly} onClick={() => setStep(2)}>
              Continuar · {selected.length} {selected.length === 1 ? "dato" : "datos"}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn-ghost mr-auto" onClick={() => setStep(1)}>← Cambiar datos</button>
            {way === "text" && (
              <>
                <button type="button" className="btn-ghost border border-slate-200" onClick={() => void copyValue(text, "Texto copiado")}>Copiar</button>
                <button type="button" className="btn-primary" disabled={busy} onClick={() => void run(sendText)}><Icon name="send" /> Enviar texto</button>
              </>
            )}
            {way === "pdf" && (
              <>
                {!isApp && <button type="button" className="btn-ghost border border-slate-200" disabled={busy} onClick={() => void run(() => sendFile("pdf", true))}>Descargar</button>}
                <button type="button" className="btn-primary" disabled={busy} onClick={() => void run(() => sendFile("pdf"))}><Icon name="share" /> {busy ? "Preparando…" : "Compartir PDF"}</button>
              </>
            )}
            {way === "mail" && (
              <>
                {!isApp && <button type="button" className="btn-ghost border border-slate-200" disabled={busy} onClick={() => void run(() => sendFile("pdf", true))}>Descargar PDF</button>}
                <button type="button" className="btn-primary" disabled={busy} onClick={() => void run(sendMail)}><Icon name="mail" /> {busy ? "Preparando…" : "Redactar correo"}</button>
              </>
            )}
            {way === "vcf" && (
              <>
                {!isApp && <button type="button" className="btn-ghost border border-slate-200" disabled={busy} onClick={() => void run(() => sendFile("vcf", true))}>Descargar</button>}
                <button type="button" className="btn-primary" disabled={busy} onClick={() => void run(() => sendFile("vcf"))}><Icon name="share" /> {busy ? "Preparando…" : "Compartir tarjeta"}</button>
              </>
            )}
          </>
        )
      }
    >
      {step === 1 ? (
        <div className="space-y-4 p-4">
          <div className="flex items-center gap-2">
            <p className="mr-auto text-sm text-slate-600">Marca lo que quieres enviar.</p>
            <button type="button" className="chip-btn !flex-none" onClick={() => setKeys(new Set(allKeys))}>Todo</button>
            <button type="button" className="chip-btn !flex-none" onClick={() => setKeys(new Set())}>Nada</button>
          </div>
          {groups.map((g) => (
            <fieldset key={g.id} className={g.id === "private" ? "rounded-2xl border border-amber-300 bg-amber-50 p-2" : ""}>
              <legend className={`px-1 text-xs font-semibold uppercase tracking-wide ${g.id === "private" ? "text-amber-900" : "text-slate-500"}`}>
                {g.id === "private" && "🔒 "}{g.title}
              </legend>
              <ul className="divide-y divide-slate-100">
                {g.options.map((o) => (
                  <li key={o.key}>
                    <label className="flex cursor-pointer items-start gap-3 px-1 py-2.5 text-sm">
                      <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-indigo-700" checked={keys.has(o.key)} onChange={() => toggle(o.key)} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium text-slate-800">{o.label}</span>
                        <span className="line-clamp-2 whitespace-pre-line break-words text-slate-500">{o.value}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          ))}
          {selected.some((k) => ["notes", "interactions", "gifts", "tastes"].includes(k)) && (
            <p className="rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-900">Has marcado datos privados: revisa bien a quién se lo envías.</p>
          )}
        </div>
      ) : (
        <div className="space-y-4 p-4">
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Forma de envío">
            {ways.map(([id, emoji, title, sub]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={way === id}
                onClick={() => setWay(id)}
                className={`rounded-2xl border px-3 py-2.5 text-left ${way === id ? "border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600" : "border-slate-200"}`}
              >
                <span className="block text-sm font-semibold text-slate-900"><span aria-hidden="true"><Emo e={emoji} /></span> {title}</span>
                <span className="block text-xs text-slate-500">{sub}</span>
              </button>
            ))}
          </div>
          {way === "mail" && <p className="text-sm"><span className="text-slate-500">Asunto:</span> {subject}</p>}
          {(way === "text" || way === "mail") && (
            <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-slate-50 p-3 font-sans text-sm text-slate-800">{text}</pre>
          )}
          {(way === "pdf" || way === "vcf") && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
              <p className="font-semibold text-slate-900">{way === "pdf" ? "La ficha en PDF lleva:" : "La tarjeta lleva:"}</p>
              <ul className="mt-1 list-disc pl-5 text-slate-600">
                {groups.flatMap((g) => g.options).filter((o) => keys.has(o.key)).map((o) => <li key={o.key}>{o.label}</li>)}
              </ul>
              {way === "vcf" && selected.some((k) => ["interactions", "gifts", "tastes"].includes(k)) && <p className="mt-2 text-xs text-slate-500">En la tarjeta, los datos privados van dentro de «Notas».</p>}
            </div>
          )}
          {way === "mail" && !isApp && <p className="text-xs text-slate-500">El navegador no deja adjuntar solo: si quieres el PDF, descárgalo y arrástralo al correo.</p>}
        </div>
      )}
    </Modal>
  );
}
