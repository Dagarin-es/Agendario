import { registerPlugin } from "@capacitor/core";
/**
 * Integración con el sistema (solo en la app). En el iPad, `initIOS`; lo demás es de Android: color dinámico de Material You, barras del sistema,
 * botón atrás y vibración. En la web no se carga nada de esto.
 */
import type { ColorTheme, ThemeScale } from "@agendario/shared";
import { isAndroid, isApp, isIOS } from "./platform";
import { commitNativeIcon, setDynamicScale, setNativeIconHook, setSystemDark } from "./theme";
import { getServer, getToken } from "./platform";
import { setSharedImage } from "./shareImage";
import { shareNative } from "./iosShare";
import { biometricAuth, biometricStatus, listenIOS, setIcon, syncIOS } from "./iosSystem";
import type { AppointmentAlarm, Reminder } from "@agendario/shared";

type Tones = Record<string, string>; // "0" … "1000" → "#rrggbb"
interface Palette {
  available: boolean;
  dark?: boolean;
  accent1?: Tones;
  accent2?: Tones;
  accent3?: Tones;
  neutral1?: Tones;
  neutral2?: Tones;
}

let palette: Palette | null = null;

/** Escala de Tailwind (50…950) ← tonos de Material You (10 = casi blanco … 1000 = negro). */
const steps: [string, string][] = [
  ["50", "50"], ["100", "100"], ["200", "200"], ["300", "300"], ["400", "400"], ["500", "500"],
  ["600", "600"], ["700", "700"], ["800", "800"], ["900", "900"], ["950", "1000"],
];

/** Escala del fondo de pantalla (accent1 de Material You) para el tema «Tu fondo de pantalla». */
function dynamicScale(): ThemeScale | null {
  if (!palette?.available || !palette.accent1) return null;
  const a = palette.accent1;
  return Object.fromEntries(steps.map(([tw, t]) => [Number(tw), a[t]])) as unknown as ThemeScale;
}

/** Colores de las barras del sistema según el tema. */
export async function syncSystemBars() {
  if (!isApp) return;
  const dark = document.documentElement.classList.contains("dark");
  const { StatusBar, Style } = await import("@capacitor/status-bar");
  const bg = getComputedStyle(document.documentElement).getPropertyValue("--app-surface").trim() || (dark ? "#0f172a" : "#ffffff");
  await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => undefined);
  if (isIOS) return; // en iOS la barra es transparente (y el plugin no responde nunca si el color no es hexadecimal)
  await StatusBar.setBackgroundColor({ color: bg }).catch(() => undefined);
}

export async function haptic() {
  if (!isApp) return;
  const { Haptics, ImpactStyle } = await import("@capacitor/haptics");
  await Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined);
}

/**
 * iPad y iPhone: los plugins oficiales de Capacitor y los propios (barras: nativeBars.ts; sistema: iosSystem.ts). Las funciones de
 * `nativeApi` que no se ponen aquí quedan sin definir y cada pantalla las oculta o usa la alternativa de la web.
 */
async function initIOS() {
  document.documentElement.classList.add("app", "ios");
  nativeApi.shareContent = shareNative;
  nativeApi.biometricStatus = biometricStatus;
  nativeApi.biometricAuth = biometricAuth;
  setNativeIconHook(setIcon);
  listenIOS();
  void syncIOS();
  // Lo que tapa el teclado (iOS no encoge la página): las ventanas se colocan por encima (ios.css)
  const view = window.visualViewport;
  const keyboard = () => {
    if (!view) return;
    const st = document.documentElement.style;
    st.setProperty("--kb", `${Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop))}px`);
    st.setProperty("--vt", `${Math.max(0, Math.round(view.offsetTop))}px`); // lo que iOS sube la página para enseñar el campo
  };
  view?.addEventListener("resize", keyboard);
  view?.addEventListener("scroll", keyboard);
  // La web llega hasta arriba y deja su hueco con --sat (como en Android)
  const { StatusBar } = await import("@capacitor/status-bar");
  await StatusBar.setOverlaysWebView({ overlay: true }).catch(() => undefined);
  await syncSystemBars();
  new MutationObserver(() => void syncSystemBars()).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  const { SplashScreen } = await import("@capacitor/splash-screen");
  await SplashScreen.hide().catch(() => undefined);
}

export async function initNative() {
  if (!isApp) return;
  if (isIOS) return initIOS();
  document.documentElement.classList.add("app");
  const { registerPlugin } = await import("@capacitor/core");
  const MaterialYou = registerPlugin<{
    getPalette(): Promise<Palette>;
    setIcon(o: { theme: string }): Promise<void>;
    installedApps(o: { packages: string[] }): Promise<Record<string, boolean>>;
    mailApps(): Promise<{ apps: MailApp[] }>;
    openMail(o: { to: string; package?: string; subject?: string; body?: string }): Promise<void>;
    directCallStatus(): Promise<{ enabled: boolean; granted: boolean }>;
    setDirectCall(o: { enabled: boolean }): Promise<{ enabled: boolean; granted: boolean }>;
    leaveApp(o: { message?: string }): Promise<void>;
    biometricStatus(): Promise<{ available: boolean }>;
    biometricAuth(o: { title?: string; negative?: string }): Promise<void>;
    setSecure(o: { on: boolean }): Promise<void>;
    readProduct(o: { url: string }): Promise<ProductPage>;
    copyText(o: { text: string }): Promise<void>;
    openExternal(o: { url: string }): Promise<void>;
    openFile(o: { url: string; name: string; mime?: string }): Promise<void>;
    shareContent(o: ShareContentOptions): Promise<void>;
    callWith(o: { number: string; subId: number }): Promise<void>;
    consumeShare(): Promise<{ text?: string; title?: string; image?: string }>;
    consumeOpen(): Promise<{ path?: string }>;
    addListener(e: "open", fn: (d: { path?: string }) => void): Promise<unknown>;
    addListener(e: "night", fn: (d: { dark: boolean }) => void): Promise<unknown>;
    addListener(e: "simChoice", fn: (d: SimChoice) => void): Promise<unknown>;
    addListener(e: "permNeeded", fn: (d: { id: PermId }) => void): Promise<unknown>;
    addListener(e: "share", fn: (d: { text?: string; title?: string; image?: string }) => void): Promise<unknown>;
  }>("MaterialYou");
  nativeApi.installedApps = (packages) => MaterialYou.installedApps({ packages });
  nativeApi.mailApps = () => MaterialYou.mailApps().then((r) => r.apps ?? []);
  nativeApi.openMail = (to, pkg, extra) => MaterialYou.openMail({ to, ...(pkg ? { package: pkg } : {}), ...extra });
  nativeApi.directCallStatus = () => MaterialYou.directCallStatus();
  nativeApi.setDirectCall = (enabled) => MaterialYou.setDirectCall({ enabled });
  nativeApi.leaveApp = (message) => MaterialYou.leaveApp(message ? { message } : {});
  nativeApi.biometricStatus = () => MaterialYou.biometricStatus();
  nativeApi.biometricAuth = (title, negative) => MaterialYou.biometricAuth({ ...(title ? { title } : {}), ...(negative ? { negative } : {}) });
  nativeApi.setSecure = (on) => MaterialYou.setSecure({ on });
  nativeApi.readProduct = (url) => MaterialYou.readProduct({ url });
  nativeApi.copyText = (text) => MaterialYou.copyText({ text });
  nativeApi.openExternal = (url) => MaterialYou.openExternal({ url });
  nativeApi.openFile = (url, name, mime) => MaterialYou.openFile({ url, name, ...(mime ? { mime } : {}) });
  nativeApi.shareContent = (o) => MaterialYou.shareContent(o);
  nativeApi.callWithSim = (number, subId) => MaterialYou.callWith({ number, subId });
  // 3.2.1 · Llamar con más de una SIM activa: la web pregunta con cuál; y el permiso de llamar directo se explica antes de pedirlo
  void MaterialYou.addListener("simChoice", (d) => window.dispatchEvent(new CustomEvent(SIM_EVENT, { detail: d }))).catch(() => undefined);
  void MaterialYou.addListener("permNeeded", (d) => window.dispatchEvent(new CustomEvent(PERM_EVENT, { detail: d }))).catch(() => undefined);
  // «Compartir» desde otra app → Añadir idea de regalo
  // «Compartir» una imagen desde la galería → foto o portada de un contacto
  const share = (d: { text?: string; title?: string; image?: string }) => {
    if (d?.image) setSharedImage(d.image);
    else if (d?.text) window.dispatchEvent(new CustomEvent("agendario-share", { detail: d }));
  };
  void MaterialYou.addListener("share", share).catch(() => undefined);
  setTimeout(() => void MaterialYou.consumeShare().then(share).catch(() => undefined), 800);
  // Abrir una ficha desde un aviso (p. ej. «Abrir ficha» tras una llamada)
  const open = (d: { path?: string }) => d?.path && window.dispatchEvent(new CustomEvent("agendario-open", { detail: d.path }));
  void MaterialYou.addListener("open", open).catch(() => undefined);
  setTimeout(() => void MaterialYou.consumeOpen().then(open).catch(() => undefined), 900);
  // Claro u oscuro del sistema y colores del fondo de pantalla (en Android anterior a 12 no hay colores)
  const readSystem = async () => {
    try {
      palette = await MaterialYou.getPalette();
      if (typeof palette.dark === "boolean") setSystemDark(palette.dark);
      setDynamicScale(dynamicScale());
    } catch {
      /* sin plugin: manda la vista web */
    }
  };
  void MaterialYou.addListener("night", (d) => { setSystemDark(d.dark); void readSystem(); }).catch(() => undefined);
  await readSystem();
  // Icono del lanzador con el tono del tema
  setNativeIconHook((t: ColorTheme) => void MaterialYou.setIcon({ theme: t === "dynamic" ? "indigo" : t }).catch(() => undefined));
  await syncSystemBars();
  // Cambios de tema (auto/claro/oscuro): las barras siguen al tema
  new MutationObserver(() => void syncSystemBars()).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  // Botón atrás de Android: atrás en la app; en la pantalla principal, salir
  const { App } = await import("@capacitor/app");
  // El icono del lanzador se cambia al salir de la app (Android la reinicia al cambiarlo)
  // Al volver a la app: recordatorios y próximas fechas al día (bola del icono y aviso de las 9:00)
  App.addListener("appStateChange", ({ isActive }) => { if (!isActive) commitNativeIcon(); else { void readSystem(); void syncNativeReminders(); } });
  // Registro de llamadas: que el envío en segundo plano tenga el servidor y la sesión actuales
  void configureCallLog();
  App.addListener("backButton", ({ canGoBack }) => {
    if (document.querySelector("[role=dialog]")) {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      return;
    }
    if (canGoBack && window.location.pathname !== "/") window.history.back();
    else void App.exitApp();
  });
  const { SplashScreen } = await import("@capacitor/splash-screen");
  await SplashScreen.hide().catch(() => undefined);
}

/** Compartir texto o un fichero (en base64) con otra app. */
export interface ShareContentOptions { text?: string; subject?: string; name?: string; mime?: string; data?: string; mail?: boolean; package?: string }
/** Funciones nativas que usan otras pantallas (solo en la app). */
export interface MailApp { package: string; label: string }
/** Lo leído de una ficha de Amazon desde el móvil (textos vacíos si no se ha encontrado). */
export interface ProductPage { title: string; price: string; image: string }
export const nativeApi: {
  installedApps?: (packages: string[]) => Promise<Record<string, boolean>>;
  mailApps?: () => Promise<MailApp[]>;
  openMail?: (to: string, pkg?: string, extra?: { subject?: string; body?: string }) => Promise<void>;
  /** Desde la 3.2.0 (con una APK anterior no existen) */
  directCallStatus?: () => Promise<{ enabled: boolean; granted: boolean }>;
  setDirectCall?: (enabled: boolean) => Promise<{ enabled: boolean; granted: boolean }>;
  leaveApp?: (message?: string) => Promise<void>;
  /** `name`: en iOS, Face ID o Touch ID */
  biometricStatus?: () => Promise<{ available: boolean; name?: string }>;
  biometricAuth?: (title?: string, negative?: string) => Promise<void>;
  setSecure?: (on: boolean) => Promise<void>;
  readProduct?: (url: string) => Promise<ProductPage>;
  copyText?: (text: string) => Promise<void>;
  openExternal?: (url: string) => Promise<void>;
  openFile?: (url: string, name: string, mime?: string) => Promise<void>;
  shareContent?: (o: ShareContentOptions) => Promise<void>;
  /** 3.2.1: llama al número con la SIM elegida (subId de Android) y la recuerda para ese número */
  callWithSim?: (number: string, subId: number) => Promise<void>;
} = {};

// ---------- SIM y permisos (3.2.1) ----------
export const SIM_EVENT = "agendario-sim";
export const PERM_EVENT = "agendario-perm";
export interface SimInfo { subId: number; slot: number; name: string; carrier: string; esim: boolean }
export interface SimChoice { number: string; sims: SimInfo[]; last: number }
/** Permisos que explica y pide el asistente (ver components/Permissions.tsx) */
export type PermId = "notifications" | "exactAlarms" | "callLog" | "overlay" | "callPhone" | "location" | "battery";
export type PermStatus = Record<PermId, boolean>;
interface PermisosPlugin {
  getStatus(): Promise<PermStatus>;
  request(o: { id: PermId }): Promise<PermStatus>;
  openAppSettings(): Promise<void>;
}
let permisos: PermisosPlugin | null = null;
/** Síncrono a propósito (ver getCallLog). Con una APK anterior a la 3.2.1 el plugin no existe: las llamadas fallan y la web lo ignora. */
export function getPermisos(): PermisosPlugin | null {
  if (!isAndroid) return null;
  permisos ??= registerPlugin<PermisosPlugin>("Permisos");
  return permisos;
}

// ---------- Registro de llamadas ----------
export interface CallLogStatus {
  enabled: boolean;
  permission: boolean;
  lastSyncAt: number;
  lastAdded: number;
  lastError: string;
  batteryOptimized: boolean;
  lastRead?: number;
  notify?: boolean;
  notifyAllowed?: boolean;
  lastUnmatched?: number;
  lastSkipped?: number;
  since?: number;
  /** Aviso tras llamadas de más de un minuto con números que no son contactos */
  unknownNotify?: boolean;
  /** Tarjeta flotante con tus notas al sonar o marcar, y burbuja para anotar durante la llamada */
  overlay?: boolean;
  overlayAllowed?: boolean;
  /** Notificación fija «Llamada con X · Anotar» durante la llamada */
  ongoing?: boolean;
}
interface CallLogPlugin {
  getStatus(): Promise<CallLogStatus>;
  openNotificationSettings(): Promise<void>;
  configure(o: { server: string; token: string }): Promise<CallLogStatus>;
  enable(o: { since: string }): Promise<CallLogStatus>;
  disable(): Promise<CallLogStatus>;
  syncNow(): Promise<CallLogStatus>;
  setNotify(o: { enabled: boolean }): Promise<CallLogStatus>;
  openBatterySettings(): Promise<void>;
  setOptions(o: { unknownNotify?: boolean; overlay?: boolean; ongoing?: boolean }): Promise<CallLogStatus>;
  openOverlaySettings(): Promise<void>;
  setReminders(o: { items: string }): Promise<void>;
  /** Desde la 1.2.1 (con una APK anterior no existe) */
  setUpcoming?(o: { items: string }): Promise<void>;
  noteDial(o: { number: string }): Promise<void>;
  /** Desde la 2.5.0: si Android deja programar alarmas a la hora exacta */
  alarmStatus?(): Promise<{ exact: boolean }>;
  openAlarmSettings?(): Promise<void>;
  /** Desde la 2.9.0: datos de los widgets y de la felicitación del día (JSON de /upcoming/widgets) */
  setWidgets?(o: { data: string }): Promise<void>;
  /** Desde la 2.6.0: qué notificaciones de regalos se quieren */
  setGiftAlerts?(o: { config: string }): Promise<void>;
}
let callLog: CallLogPlugin | null = null;
/**
 * Síncrono a propósito: el plugin de Capacitor es un Proxy que responde a cualquier propiedad, también
 * a «then», y si se devuelve desde una función async la promesa se queda esperando para siempre.
 */
export function getCallLog(): CallLogPlugin | null {
  if (!isAndroid) return null;
  callLog ??= registerPlugin<CallLogPlugin>("CallLog");
  return callLog;
}
export async function configureCallLog() {
  const p = getCallLog();
  const token = getToken();
  if (p && token) await p.configure({ server: getServer(), token }).catch(() => undefined);
  void syncNativeReminders();
  // Si el registro está activo con aviso tras la llamada pero falta el permiso de notificaciones
  // (p. ej. se activó antes de existir el aviso), se pide al abrir la app; como mucho dos veces.
  if (!p) return;
  try {
    const st = await p.getStatus();
    const asked = Number(localStorage.getItem("agendario-notify-asked") ?? "0");
    if (st.enabled && st.notify !== false && st.notifyAllowed === false && asked < 2) {
      localStorage.setItem("agendario-notify-asked", String(asked + 1));
      await p.setNotify({ enabled: true });
    }
  } catch {
    /* sin plugin o sin almacenamiento: no pasa nada */
  }
}

/** Pasa a la app los recordatorios pendientes para que avise a su hora (sin conexión también). En iOS los pide la parte nativa. */
export async function syncNativeReminders() {
  if (isIOS) return void syncIOS();
  const p = getCallLog();
  if (!p || !getToken()) return;
  try {
    const { api } = await import("./api");
    const list = await api.get<Reminder[]>("/reminders");
    // Enlazados con Todoist con los avisos del móvil apagados: avisa Todoist, no Agendario
    const items: Record<string, unknown>[] = list.filter((r) => r.phoneAlert !== false).map((r) => ({
      id: r.id, kind: r.kind, text: r.text, dueAt: new Date(r.dueAt).getTime(),
      contactId: r.contactId ?? "", contactName: r.contact?.displayName ?? "",
    }));
    // Citas con aviso: se programan igual que los avisos (con su propio texto en la notificación)
    const cites = await api.get<AppointmentAlarm[]>("/appointments/alarms").catch(() => [] as AppointmentAlarm[]);
    items.push(...cites.map((a) => ({
      id: a.id, kind: a.kind, text: a.text, dueAt: new Date(a.dueAt).getTime(), contactId: a.contactId, contactName: a.contactName,
      startAt: new Date(a.startAt).getTime(), place: a.place, allDay: a.allDay, path: a.path,
    })));
    // Poco espacio en disco (solo administrador): una notificación por cada vez que salta la alerta
    const disk = await api.get<{ alert: boolean; alertSince: string | null; freePct: number }>("/storage").catch(() => null);
    if (disk?.alert && disk.alertSince) {
      items.push({
        id: `storage-${new Date(disk.alertSince).getTime()}`, kind: "storage",
        text: `Queda poco espacio en el disco del servidor: ${disk.freePct.toFixed(1).replace(".", ",")} % libre.`,
        dueAt: new Date(disk.alertSince).getTime(), contactId: "", contactName: "", path: "/settings?tab=servidor",
      });
    }
    await p.setReminders({ items: JSON.stringify(items) });
    // Próximas fechas para los avisos de las 9:00 (cumpleaños de la semana y regalos sin comprar a 30, 15 y 7 días)
    if (p.setUpcoming) {
      const upcoming = await api.get<unknown[]>("/upcoming?days=31");
      await p.setUpcoming({ items: JSON.stringify(upcoming) }).catch(() => undefined);
    }
    // Widgets de la pantalla de inicio y felicitación del día
    if (p.setWidgets) {
      const widgets = await api.get<unknown>("/upcoming/widgets");
      await p.setWidgets({ data: JSON.stringify(widgets) }).catch(() => undefined);
    }
  } catch {
    /* sin conexión: se queda con los que ya tenía */
  }
}

/** Antes de llamar desde Agendario: la app sabe el número para la tarjeta de notas (la app de teléfono no lo dice). */
export async function noteDial(number: string) {
  const p = getCallLog();
  if (p) await p.noteDial({ number }).catch(() => undefined);
}
