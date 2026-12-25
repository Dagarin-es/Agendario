/**
 * iPad y iPhone: notificaciones, widgets, enlaces «agendario://» y «Compartir». La parte nativa es
 * apps/mobile/ios/App/App/SistemaPlugin.swift y Avisos.swift. En Android y en la web no se usa.
 */
import { registerPlugin } from "@capacitor/core";
import { themeDefs } from "@agendario/shared";
import { getServer, getToken } from "./platform";
import { setSharedImage } from "./shareImage";
import { currentPalette } from "./theme";

export interface IosNotices {
  /** «pendiente»: iOS aún no lo ha preguntado */
  permiso: "si" | "no" | "pendiente";
  activos: boolean;
  sinCalendario: boolean;
  /** Notificaciones que ya tiene programadas este dispositivo */
  programados: number;
}
interface Shared { text?: string; title?: string; image?: string }

const plugin = registerPlugin<{
  configurar(o: { server: string; token: string; tint: string; tintDark: string }): Promise<void>;
  estado(): Promise<IosNotices>;
  ajustar(o: { activos?: boolean; sinCalendario?: boolean; regalos?: string }): Promise<IosNotices>;
  pedirPermiso(): Promise<IosNotices>;
  abrirAjustes(): Promise<void>;
  seguirEnlace(o: { url: string }): Promise<{ url: string }>;
  biometria(): Promise<{ available: boolean; name: string }>;
  identificar(o: { title?: string }): Promise<void>;
  icono(o: { theme: string }): Promise<void>;
  addListener(e: "abrir", fn: (d: { path?: string }) => void): Promise<unknown>;
  addListener(e: "compartir", fn: (d: Shared) => void): Promise<unknown>;
  addListener(e: "cambio", fn: () => void): Promise<unknown>;
}>("SistemaIOS");

/** Las funciones que usa Ajustes › Avisos (el plugin no se devuelve tal cual: es un Proxy que responde también a «then»). */
export const iosNotices = {
  status: () => plugin.estado(),
  set: (o: { activos?: boolean; sinCalendario?: boolean; regalos?: string }) => plugin.ajustar(o),
  ask: () => plugin.pedirPermiso(),
  openSettings: () => plugin.abrirAjustes(),
};

export const biometricStatus = () => plugin.biometria();
export const biometricAuth = (title?: string) => plugin.identificar(title ? { title } : {});
/** El icono de la app con el color del tema (iOS lo dice con una ventana suya). */
export const setIcon = (theme: string) => void plugin.icono({ theme }).catch(() => undefined);

/** La cuenta y los colores del tema. Con ella, la parte nativa pide los avisos, las citas y lo de los widgets. */
export function syncIOS() {
  const p = currentPalette() ?? themeDefs.indigo.palette;
  return plugin.configurar({ server: getServer(), token: getToken(), tint: p[700], tintDark: p[300] }).catch(() => undefined);
}

// ---------- Lo que llega de fuera ----------

type Incoming = { path: string } | { event: "agendario-share"; detail: Shared };
let handler: ((x: Incoming) => void) | null = null;
const waiting: Incoming[] = [];
const deliver = (x: Incoming) => { if (handler) handler(x); else waiting.push(x); };

/** El marco de la app atiende lo que llega; mientras no está (cargando, con el PIN puesto…) se guarda. */
export function onIncoming(fn: (x: Incoming) => void) {
  handler = fn;
  waiting.splice(0).forEach(fn);
  return () => { if (handler === fn) handler = null; };
}

export function listenIOS() {
  void plugin.addListener("abrir", (d) => { if (d.path) deliver({ path: d.path }); });
  void plugin.addListener("cambio", () => window.dispatchEvent(new Event("agendario-avisos-cambio")));
  void plugin.addListener("compartir", (d) => {
    // Con el marco en pantalla, setSharedImage ya lleva a «Poner en un contacto»
    if (d.image) { setSharedImage(d.image); if (!handler) deliver({ path: "/share-image" }); return; }
    void googleLink(d.text ?? "", d.title ?? "").then((text) => deliver({ event: "agendario-share", detail: { text, title: d.title ?? "" } }));
  });
}

/**
 * El servidor sabe leer los enlaces de Google Maps. Los de Mapas de Apple ya traen el nombre, la dirección y las
 * coordenadas, así que se escriben como uno de Google y siguen el mismo camino.
 */
async function googleLink(text: string, title: string): Promise<string> {
  const link = /https:\/\/maps\.apple(?:\.com)?\/[^\s<>"']*/i.exec(text)?.[0];
  if (!link) return text;
  const read = (s: string) => {
    const q = new URL(s).searchParams;
    return { name: q.get("name") ?? q.get("q") ?? "", address: q.get("address") ?? "", at: q.get("coordinate") ?? q.get("ll") ?? q.get("sll") ?? "" };
  };
  let place = read(link);
  if (!place.at && !place.address) place = read((await plugin.seguirEnlace({ url: link }).catch(() => ({ url: link }))).url);
  if (!place.at && !place.address && !place.name) return text;
  const name = place.name || title || place.address.split(",")[0] || "Lugar";
  const at = /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(place.at) ? `/@${place.at},17z` : "";
  return `${place.address}\nhttps://www.google.com/maps/place/${encodeURIComponent(name)}${at}`.trim();
}
