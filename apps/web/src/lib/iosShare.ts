/** Compartir desde la app del iPad: la hoja de compartir del sistema (desde ella también se guarda en Archivos o en Fotos). */
import type { ShareContentOptions } from "./native";
import { showToast } from "./toast";

async function openSheet(data: ShareData): Promise<void> {
  try {
    await navigator.share(data);
  } catch (e) {
    const name = (e as Error).name;
    if (name === "AbortError") return; // se ha cerrado sin elegir nada
    // Si preparar el fichero ha tardado, iOS exige otro toque para abrir la hoja
    if (name === "NotAllowedError") {
      showToast("Ya está listo", { ms: 20_000, action: { label: "Compartir", run: () => void openSheet(data).catch(() => undefined) } });
      return;
    }
    throw e;
  }
}

export function shareFile(blob: Blob, name: string, extra: { title?: string; text?: string } = {}) {
  return openSheet({ ...extra, files: [new File([blob], name, { type: blob.type || "application/octet-stream" })] });
}

/** Lo mismo que hace `shareContent` en Android (texto o un fichero en base64), con la hoja de iOS. */
export function shareNative(o: ShareContentOptions): Promise<void> {
  if (!o.data) return openSheet({ ...(o.subject ? { title: o.subject } : {}), text: o.text ?? "" });
  const bytes = Uint8Array.from(atob(o.data), (c) => c.charCodeAt(0));
  // «text/x-vcard» es cosa de Android; iOS reconoce la tarjeta como «text/vcard»
  const type = o.mime === "text/x-vcard" ? "text/vcard" : o.mime;
  return shareFile(new Blob([bytes], { type }), o.name ?? "agendario", { ...(o.subject ? { title: o.subject } : {}), ...(o.text ? { text: o.text } : {}) });
}
