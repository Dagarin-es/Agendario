/**
 * ¿Web o app (Android, iPad)? La app se compila con VITE_APP=1: habla con el servidor que elija
 * el usuario (guardado en el móvil) y se identifica con un token en lugar de la cookie.
 */
export const isApp = import.meta.env.VITE_APP === "1";

/**
 * Dentro de la app, ¿en qué sistema? Los plugins propios (MaterialYou, CallLog, Permisos) solo existen en Android:
 * todo lo que dependa de ellos va con `isAndroid`. Capacitor deja `window.Capacitor` puesto antes de cargar la web.
 * En la web los dos son false (también en Safari del iPad).
 */
const nativePlatform = () => (window as { Capacitor?: { getPlatform?: () => string } }).Capacitor?.getPlatform?.();
export const isIOS = isApp && nativePlatform() === "ios";
export const isAndroid = isApp && !isIOS;

/** Cómo se llama este dispositivo en los textos de la app de iOS. */
export const iosDevice = /iPhone/.test(navigator.userAgent) ? "iPhone" : "iPad";

/** Para las casillas que encienden o apagan algo: en el iPad son el interruptor de Apple (`switch` es de Safari). */
export const iosSwitch = (isIOS ? { switch: "" } : {}) as object;

const KEY_SERVER = "agendario.server";
const KEY_TOKEN = "agendario.token";

const read = (k: string) => {
  try {
    return localStorage.getItem(k) ?? "";
  } catch {
    return "";
  }
};
const write = (k: string, v: string | null) => {
  try {
    if (v) localStorage.setItem(k, v);
    else localStorage.removeItem(k);
  } catch {
    /* sin almacenamiento */
  }
};

export const getServer = () => read(KEY_SERVER);
export const setServer = (url: string | null) => write(KEY_SERVER, url ? url.replace(/\/+$/, "") : null);
export const getToken = () => read(KEY_TOKEN);
export const setToken = (t: string | null) => {
  write(KEY_TOKEN, t);
  if (!t) write(KEY_MEDIA, null);
};
/** Token de imágenes: solo sirve para cargar fotos y descargas (no da acceso a la cuenta). */
const KEY_MEDIA = "agendario.media";
export const getMediaToken = () => read(KEY_MEDIA);
export const setMediaToken = (t: string | null | undefined) => write(KEY_MEDIA, t ?? null);

/** Prefijo de la API: «/api» en la web; «https://servidor/api» en la app. */
export const apiBase = () => (isApp ? `${getServer()}/api` : "/api");

/**
 * Dirección de un recurso de la API usable en <img> o enlaces. En la app lleva el token de imágenes
 * (nunca el de la sesión, que no debe ir en direcciones porque queda en registros de proxies).
 */
let privateTokenOf: () => string | null = () => null;
/** Lo pone el espacio privado: con él abierto, las imágenes y descargas llevan su token (no pueden llevar cabeceras). */
export const setPrivateTokenProvider = (f: () => string | null) => { privateTokenOf = f; };
export function apiUrl(path: string) {
  const px = privateTokenOf();
  const withPx = px ? `${path}${path.includes("?") ? "&" : "?"}px=${encodeURIComponent(px)}` : path;
  if (!isApp) return `/api${withPx}`;
  const t = getMediaToken();
  return `${apiBase()}${withPx}${t ? `${withPx.includes("?") ? "&" : "?"}mt=${encodeURIComponent(t)}` : ""}`;
}

/** Normaliza lo que escribe el usuario: «agendario.midominio.es» → «https://agendario.midominio.es». */
export function normalizeServer(input: string) {
  let v = input.trim();
  if (!v) return "";
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  return v.replace(/\/+$/, "").replace(/\/api$/, "");
}

/** Manual en PDF: lo sirve el propio servidor (en la app se abre en el navegador del móvil). */
export const manualUrl = () => `${isApp ? getServer() : ""}/manual/Agendario-Manual.pdf`;
