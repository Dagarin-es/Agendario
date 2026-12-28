/**
 * Notificaciones de Agendario Lite. Sin servidor, el móvil no puede preguntar nada cuando la app está cerrada:
 * cada vez que cambia algo se le entrega a Android la lista de avisos y las fechas de todo el año, y él
 * programa las alarmas.
 */
import { Capacitor, registerPlugin } from "@capacitor/core";
import type { AppointmentAlarm, ContactDetail, Reminder, UpcomingEvent, UserPrefs } from "@agendario/shared";
import { isLite } from "./platform";

export interface ConfigAvisos {
  regalos: boolean;
  plazos: number[]; // días antes: 30, 15 y 7
  semana: boolean; // cumpleaños de esta semana sin regalo (a diario)
  felicitar: boolean; // el mismo día, a las 9:00, para felicitar
}

interface PluginAvisos {
  programar(o: { avisos: string; fechas: string; config: string; fotos: Record<string, string> }): Promise<void>;
  acciones(): Promise<{ acciones: { id: string; accion: "hecho" | "mover"; dueAt?: number }[] }>;
  estado(): Promise<{ permitido: boolean; exactas: boolean }>;
  pedirPermiso(): Promise<{ permitido: boolean }>;
  ajustes(): Promise<void>;
  ajustesAlarmas(): Promise<void>;
  probar(o?: { felicitar?: boolean }): Promise<{ hay: boolean }>;
  widgets(o: { datos: string; caras: Record<string, string>; grandes: Record<string, string>; efemerides: Record<string, string> }): Promise<void>;
}

export const avisosNativos = registerPlugin<PluginAvisos>("Avisos");
export const hayAvisosNativos = () => isLite && Capacitor.isNativePlatform();

const CLAVE = "agendario-lite-avisos";
export const configAvisos = (): ConfigAvisos => {
  const base: ConfigAvisos = { regalos: true, plazos: [30, 15, 7], semana: true, felicitar: true };
  try { return { ...base, ...(JSON.parse(localStorage.getItem(CLAVE) ?? "{}") as Partial<ConfigAvisos>) }; } catch { return base; }
};
export function guardarConfigAvisos(c: ConfigAvisos) {
  try { localStorage.setItem(CLAVE, JSON.stringify(c)); } catch { /* sin almacenamiento */ }
  programarAvisos(0);
}

let reloj: number | undefined;
let cola: Promise<void> = Promise.resolve();

export function programarAvisos(espera = 1500) {
  if (!hayAvisosNativos()) return;
  clearTimeout(reloj);
  reloj = window.setTimeout(() => { cola = cola.then(sincronizar).catch((e) => console.error("avisos", e)); }, espera);
}

/** Para la felicitación: teléfono, correo y chat de quienes cumplen en las próximas semanas. */
async function datosFelicitar(api: typeof import("./api").api, fechas: UpcomingEvent[]) {
  const cuales = fechas.filter((e) => e.felicitar && e.daysLeft <= 45);
  const ids = [...new Set(cuales.map((e) => e.contactId))].slice(0, 150);
  if (!ids.length) return fechas;
  const yo = await api.get<UserPrefs>("/prefs").catch(() => undefined);
  const datos = new Map<string, { phone: string; email: string; chat: string; chatApp: string }>();
  const cifras = (s: string) => s.replace(/[^\d+]/g, "");
  for (const id of ids) {
    try {
      const c = await api.get<ContactDetail>(`/contacts/${id}`);
      const p = c.prefs;
      const llamar = c.phones.find((x) => x.id === p.callPhoneId) ?? c.phones[0];
      const chat = c.phones.find((x) => x.id === p.messagePhoneId) ?? llamar;
      const correo = c.emails.find((x) => x.id === p.emailId) ?? c.emails[0];
      const d = chat ? cifras(chat.value) : "";
      const completo = !d ? "" : d.startsWith("+") ? d : d.startsWith("00") ? `+${d.slice(2)}` : `+${yo?.countryCode ?? "34"}${d}`;
      datos.set(id, { phone: llamar ? cifras(llamar.value) : "", email: correo?.value ?? "", chat: completo, chatApp: p.messagingApp ?? yo?.messagingApp ?? "whatsapp" });
    } catch { /* sin datos: la notificación abre la ficha */ }
  }
  return fechas.map((e) => ({ ...e, ...(e.felicitar ? datos.get(e.contactId) : undefined) }));
}

const aTexto = (b: Blob) => new Promise<string>((ok, ko) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result));
  r.onerror = () => ko(r.error);
  r.readAsDataURL(b);
});

async function sincronizar() {
  const { api, getFile } = await import("./api");
  // 1) Lo pulsado en las notificaciones («Hecho», «+1 hora») se apunta antes de leer la lista
  const { acciones } = await avisosNativos.acciones();
  for (const a of acciones) {
    await api.patch(`/reminders/${a.id}`, a.accion === "hecho" ? { done: true } : { dueAt: new Date(a.dueAt!).toISOString() }).catch(() => undefined);
  }
  if (acciones.length) window.dispatchEvent(new Event("agendario-datos"));
  // 2) Avisos pendientes y fechas de todo el año
  const lista = await api.get<Reminder[]>("/reminders");
  const avisos: Record<string, unknown>[] = lista.map((r) => ({
    id: r.id, kind: r.kind, text: r.text, dueAt: new Date(r.dueAt).getTime(),
    contactId: r.contactId ?? "", contactName: [r.contact?.displayName, ...(r.others ?? []).map((o) => o.displayName)].filter(Boolean).join(", "),
  }));
  // Citas con aviso: se programan igual, con su propio texto en la notificación
  const citas = await api.get<AppointmentAlarm[]>("/appointments/alarms");
  avisos.push(...citas.map((a) => ({
    id: a.id, kind: a.kind, text: a.text, dueAt: new Date(a.dueAt).getTime(), contactId: a.contactId, contactName: a.contactName,
    startAt: new Date(a.startAt).getTime(), place: a.place, allDay: a.allDay, path: a.path,
  })));
  const fechas = await api.get<UpcomingEvent[]>("/upcoming?days=366");
  const conBotones = await datosFelicitar(api, fechas);
  // 3) Fotos de quienes pueden salir pronto en una notificación
  const conFoto = new Set<string>();
  for (const r of lista) if (r.contactId && r.contact?.hasPhoto) conFoto.add(r.contactId);
  for (const a of citas) if (a.contactId) conFoto.add(a.contactId);
  for (const e of fechas) if (e.hasPhoto && e.daysLeft <= 60) conFoto.add(e.contactId);
  const fotos: Record<string, string> = {};
  for (const id of [...conFoto].slice(0, 150)) {
    try { fotos[id] = await aTexto((await getFile(`/contacts/${id}/photo?size=thumb`, "foto")).blob); } catch { /* sin foto: iniciales */ }
  }
  await avisosNativos.programar({ avisos: JSON.stringify(avisos), fechas: JSON.stringify(conBotones), config: JSON.stringify(configAvisos()), fotos });
  await widgets(api, getFile, fechas).catch((e) => console.error("widgets", e));
  // 4) Permiso: se pide la primera vez que hay un aviso con hora (si no, desde la pantalla Avisos)
  if (avisos.some((a) => (a.dueAt as number) > Date.now()) && !localStorage.getItem("agendario-lite-permiso")) {
    localStorage.setItem("agendario-lite-permiso", "1");
    await avisosNativos.pedirPermiso().catch(() => undefined);
  }
}

/** Lo que responde /upcoming/widgets (lo que aquí se usa). */
interface WidgetData {
  next: object[];
  favorites: { contactId: string }[];
  efemerides?: { id: string; hasPhoto: boolean }[];
}

/** Widgets de la pantalla de inicio: Android solo pinta lo que se le entrega aquí (no puede leer la base de datos). */
async function widgets(api: typeof import("./api").api, getFile: typeof import("./api").getFile, fechas: UpcomingEvent[]) {
  const datos = await api.get<WidgetData>("/upcoming/widgets");
  // Sin servidor no se renuevan solos: van las fechas de todo el año, no solo las próximas
  const proximas = [...fechas].sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 40);
  datos.next = proximas.map((e) => ({
    contactId: e.contactId, name: e.contactName, label: e.label, kind: e.kind, date: e.date, daysLeft: e.daysLeft,
    emoji: e.emoji ?? (e.kind === "birthday" ? "🎂" : "📅"), gift: e.gift, hasPhoto: e.hasPhoto,
  }));
  const foto = async (ruta: string, donde: Record<string, string>, id: string) => {
    try { donde[id] = await aTexto((await getFile(ruta, "foto")).blob); } catch { /* sin foto */ }
  };
  const caras: Record<string, string> = {}, grandes: Record<string, string> = {}, efemerides: Record<string, string> = {};
  for (const id of new Set([...proximas.filter((e) => e.hasPhoto).slice(0, 12).map((e) => e.contactId), ...datos.favorites.slice(0, 12).map((f) => f.contactId)])) {
    await foto(`/contacts/${id}/photo?size=thumb`, caras, id);
  }
  for (const id of new Set(proximas.slice(0, 6).filter((e) => e.hasPhoto).map((e) => e.contactId))) await foto(`/contacts/${id}/photo?size=full`, grandes, id);
  for (const e of (datos.efemerides ?? []).filter((x) => x.hasPhoto)) await foto(`/personal-events/${e.id}/photo?size=full`, efemerides, e.id);
  await avisosNativos.widgets({ datos: JSON.stringify(datos), caras, grandes, efemerides });
}
