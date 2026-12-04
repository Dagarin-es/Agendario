/** Abrir cosas fuera de Agendario: tiendas, webs, redes sociales y documentos. */
import { nativeApi } from "./native";
import { isApp, manualUrl } from "./platform";
import { showToast } from "./toast";

/** Usuario de una red social escrito como «@usuario» según la etiqueta del dato. */
const NETWORKS: [RegExp, string][] = [
  [/instagram/i, "https://instagram.com/"],
  [/^x$|twitter/i, "https://x.com/"],
  [/telegram/i, "https://t.me/"],
  [/tiktok/i, "https://www.tiktok.com/@"],
  [/youtube/i, "https://www.youtube.com/@"],
  [/threads/i, "https://www.threads.net/@"],
  [/github/i, "https://github.com/"],
  [/linkedin/i, "https://www.linkedin.com/in/"],
  [/facebook/i, "https://www.facebook.com/"],
  [/mastodon/i, ""],
  [/bluesky|bsky/i, "https://bsky.app/profile/"],
];

/** Dirección web que abrir para un dato de «Webs y redes»; null si no se puede saber. */
export function webHref(value: string, label = ""): string | null {
  const v = value.trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) return v;
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return null; // otros esquemas: no se abren
  // «@usuario@servidor» (Mastodon)
  const fedi = /^@([\w.-]+)@([\w-]+(?:\.[\w-]+)+)$/.exec(v);
  if (fedi) return `https://${fedi[2]}/@${fedi[1]}`;
  if (/^[\w-]+(\.[\w-]+)+(\/|$|\?|#)/.test(v) && !v.startsWith("@")) return `https://${v}`;
  const user = v.replace(/^@/, "");
  const net = NETWORKS.find(([re]) => re.test(label));
  return net && net[1] && /^[\w.-]+$/.test(user) ? `${net[1]}${encodeURIComponent(user)}` : null;
}

export function openExternal(url: string) {
  if (isApp && nativeApi.openExternal) {
    void nativeApi.openExternal(url).catch((e) => showToast((e as Error).message, { ms: 4000 }));
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

/** El manual en PDF. En la app se descarga y se abre con el visor del móvil. */
export async function openManual(onError: (message: string) => void) {
  if (!isApp || !nativeApi.openFile) {
    window.open(manualUrl(), "_blank", "noopener");
    return;
  }
  showToast("Descargando el manual…", { ms: 60_000 });
  try {
    await nativeApi.openFile(manualUrl(), "Agendario-Manual.pdf");
    showToast("Manual descargado");
  } catch (e) {
    showToast("No se ha podido abrir el manual");
    onError((e as Error).message);
  }
}

/** «amazon.es» a partir de un enlace, para «Ver en amazon.es». */
export function storeName(url: string) {
  try {
    const h = new URL(url).hostname.replace(/^(www|m|es)\./, "");
    if (/^(amzn\.(eu|to|asia)|a\.co)$/.test(h)) return "Amazon";
    const m = /^amazon\./.test(h) ? "Amazon" : h;
    return m;
  } catch {
    return "la tienda";
  }
}
