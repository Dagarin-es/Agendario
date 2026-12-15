/**
 * Google Calendar para las citas (API REST v3), con las cuentas de Gmail de Sincronización.
 *
 * Para que el resto del código de citas sirva igual que con CalDAV, aquí los eventos se «traducen»:
 *  - hacia Google: el iCalendar que genera Agendario se convierte en un evento de Google;
 *  - desde Google: el evento se convierte en iCalendar (es lo que se guarda en `remoteIcs` y lo que lee `parseEvent`).
 * Solo se listan los eventos creados por Agendario (llevan la propiedad privada `agendario=1`), así no se recorre todo el calendario.
 * Las citas no envían invitaciones: las personas van en la descripción.
 */
import { createHash } from "node:crypto";
import type { CalendarInfo } from "@agendario/shared";
import { DavError } from "./carddav.js";
import { CALENDAR_SCOPES, calendarCapable, googleRequest, type AccountRef } from "./gmail.js";
import { buildEvent, parseEvent, type EventData } from "./ical.js";

/** Se puede cambiar solo para pruebas (servidor simulado) */
const API = (process.env.GCAL_API_URL || "https://www.googleapis.com/calendar/v3").replace(/\/+$/, "");

export interface RemoteEvent {
  href: string;
  etag: string;
  data?: string;
}

// ---------- Direcciones ----------

const calUrlOf = (calendarId: string) => `${API}/calendars/${encodeURIComponent(calendarId)}`;
/** Identificador del calendario a partir de la «dirección» que guarda la cita */
function calendarIdOf(calUrl: string): string {
  const m = /\/calendars\/([^/?#]+)/.exec(calUrl);
  if (!m) throw new DavError("Dirección de calendario de Google no válida.");
  return decodeURIComponent(m[1]!);
}
/** Google exige ids de 5 a 1024 caracteres con letras a-v y cifras: se usa la huella del UID de la cita. */
const eventId = (uid: string) => (uid.startsWith("gid:") ? uid.slice(4) : createHash("sha1").update(uid).digest("hex"));
const hrefOf = (calUrl: string, uid: string) => `${calUrl.replace(/\/$/, "")}/${encodeURIComponent(uid)}.ics`;
/** UID de la cita a partir de la dirección del evento («…/<uid>.ics») */
function uidOfHref(href: string): string {
  const last = new URL(href).pathname.split("/").pop() ?? "";
  return decodeURIComponent(last).replace(/\.ics$/, "");
}
const eventUrl = (calUrl: string, uid: string) => `${API}/calendars/${encodeURIComponent(calendarIdOf(calUrl))}/events/${eventId(uid)}`;

// ---------- Errores ----------

function check(res: { status: number; json: any }, what: string) {
  if (res.status < 300) return;
  const msg: string = res.json?.error?.message ?? "";
  if (res.status === 403 && /insufficient|scope/i.test(`${msg} ${JSON.stringify(res.json?.error?.errors ?? "")}`))
    throw new DavError("Google no ha dado permiso para el calendario. En Ajustes › Aplicaciones externas pulsa «📆 Añadir permiso del calendario» en esa cuenta de Google y acepta el calendario.", 401);
  if (res.status === 403 && /has not been used|is disabled|accessNotConfigured/i.test(msg))
    throw new DavError("La API de Google Calendar no está activada en tu proyecto de Google Cloud (APIs y servicios → Biblioteca → Google Calendar API → Habilitar).", 403);
  if (res.status === 401) throw new DavError("Google ha retirado el permiso: vuelve a conectar la cuenta de Google.", 401);
  throw new DavError(`${what} (respuesta ${res.status})${msg ? `: ${msg}` : ""}`, res.status);
}

// ---------- Traducción de eventos ----------

const ymd = (d: Date) => d.toISOString().slice(0, 10);

/** iCalendar de Agendario → cuerpo de un evento de Google. */
function toGoogle(ics: string, uid: string, patch = false) {
  const p = parseEvent(ics);
  if (!p) throw new DavError("No se ha podido preparar el evento para Google.");
  const body: Record<string, unknown> = {
    summary: p.summary,
    location: p.location,
    description: p.description,
    reminders: p.alarmMin === null ? { useDefault: false, overrides: [] } : { useDefault: false, overrides: [{ method: "popup", minutes: Math.min(p.alarmMin, 40320) }] },
    extendedProperties: { private: { agendario: "1", uid } },
    status: "confirmed",
  };
  if (p.allDay) {
    const end = p.endsAt.getTime() > p.startsAt.getTime() ? p.endsAt : new Date(p.startsAt.getTime() + 86400000);
    // En un PATCH Google mezcla start/end con lo que ya tiene el evento: el campo contrario va a null
    // (si no, queda «date» y «dateTime» a la vez y responde 400 «invalid start time»)
    body.start = patch ? { date: ymd(p.startsAt), dateTime: null, timeZone: null } : { date: ymd(p.startsAt) };
    body.end = patch ? { date: ymd(end), dateTime: null, timeZone: null } : { date: ymd(end) };
  } else {
    body.start = patch ? { dateTime: p.startsAt.toISOString(), timeZone: "UTC", date: null } : { dateTime: p.startsAt.toISOString(), timeZone: "UTC" };
    body.end = patch ? { dateTime: p.endsAt.toISOString(), timeZone: "UTC", date: null } : { dateTime: p.endsAt.toISOString(), timeZone: "UTC" };
  }
  return body;
}

interface GEvent {
  id: string;
  etag?: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  updated?: string;
  iCalUID?: string;
  recurrence?: string[];
  recurringEventId?: string;
  attendees?: { email?: string; displayName?: string; self?: boolean; resource?: boolean }[];
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
  reminders?: { useDefault?: boolean; overrides?: { method: string; minutes: number }[] };
  extendedProperties?: { private?: Record<string, string> };
}

/** Evento de Google → iCalendar (lo que entiende el resto de la sincronización). */
function toIcs(ev: GEvent): string | null {
  if (!ev.start || !ev.end) return null;
  const allDay = !!ev.start.date;
  const startsAt = allDay ? new Date(`${ev.start.date}T00:00:00Z`) : new Date(ev.start.dateTime!);
  const endsAt = allDay ? new Date(`${ev.end.date ?? ev.start.date}T00:00:00Z`) : new Date(ev.end.dateTime ?? ev.start.dateTime!);
  const popup = ev.reminders?.overrides?.find((o) => o.method === "popup" || o.method === "email");
  const data: EventData = {
    uid: ev.extendedProperties?.private?.uid || ev.iCalUID || ev.id,
    title: ev.summary ?? "", startsAt, endsAt, allDay, location: ev.location ?? "", lat: null, lon: null,
    description: ev.description ?? "", reminderMin: ev.reminders?.useDefault ? null : (popup?.minutes ?? null),
  };
  const ics = buildEvent(data);
  // La fecha de modificación es la de Google (sirve para decidir quién gana si cambia en los dos sitios)
  const stamp = ev.updated ? new Date(ev.updated).toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z") : "";
  return stamp ? ics.replace(/LAST-MODIFIED:[0-9TZ]+/, `LAST-MODIFIED:${stamp}`) : ics;
}

// ---------- Operaciones (las mismas que tiene caldav.ts) ----------

/** Calendarios donde se puede escribir. */
export async function discoverCalendars(r: AccountRef, role: "writer" | "reader" = "writer"): Promise<CalendarInfo[]> {
  const caps = (await calendarCapable(r.userId)).find((x) => x.id === r.accId);
  if (!caps) throw new DavError("Esa cuenta de Google ya no está en Agendario.", 404);
  if (!caps.calendar)
    throw new DavError(`Esta cuenta de Google se conectó antes de que existiera el calendario. En Ajustes › Aplicaciones externas pulsa «📆 Añadir permiso del calendario» en ${caps.email ?? "la cuenta"} y acepta el permiso del calendario.`, 401);
  const out: CalendarInfo[] = [];
  let page = "";
  do {
    const res = await googleRequest(r, "GET", `${API}/users/me/calendarList?minAccessRole=${role}&maxResults=100${page ? `&pageToken=${encodeURIComponent(page)}` : ""}`);
    check(res, "No se han podido leer los calendarios de Google");
    for (const it of (res.json?.items ?? []) as { id: string; summary?: string; summaryOverride?: string; primary?: boolean; backgroundColor?: string }[]) {
      out.push({ url: calUrlOf(it.id), name: (it.summaryOverride || it.summary || it.id) + (it.primary ? " (principal)" : ""), color: /^#[0-9a-f]{6}$/i.test(it.backgroundColor ?? "") ? it.backgroundColor!.toLowerCase() : undefined });
    }
    page = res.json?.nextPageToken ?? "";
  } while (page);
  if (!out.length) throw new DavError("La cuenta de Google no tiene calendarios donde se pueda escribir.");
  return out;
}

/** Eventos creados por Agendario en el calendario, con su ETag. */
export async function listEvents(calUrl: string, r: AccountRef): Promise<RemoteEvent[]> {
  const id = encodeURIComponent(calendarIdOf(calUrl));
  const out: RemoteEvent[] = [];
  let page = "";
  do {
    const res = await googleRequest(r, "GET", `${API}/calendars/${id}/events?privateExtendedProperty=${encodeURIComponent("agendario=1")}&showDeleted=false&maxResults=250${page ? `&pageToken=${encodeURIComponent(page)}` : ""}`);
    check(res, "No se han podido leer los eventos de Google");
    for (const ev of (res.json?.items ?? []) as GEvent[]) {
      if (ev.status === "cancelled") continue;
      out.push({ href: hrefOf(calUrl, ev.extendedProperties?.private?.uid || ev.iCalUID || ev.id), etag: ev.etag ?? "" });
    }
    page = res.json?.nextPageToken ?? "";
  } while (page);
  return out;
}

/** Un evento suelto con su ETag. */
export async function getEvent(href: string, r: AccountRef): Promise<RemoteEvent | null> {
  const calUrl = href.replace(/\/[^/]+$/, "");
  const res = await googleRequest(r, "GET", eventUrl(calUrl, uidOfHref(href)));
  if (res.status === 404 || res.status === 410) return null;
  check(res, "No se ha podido leer el evento de Google");
  const ev = res.json as GEvent;
  if (ev.status === "cancelled") return null;
  const data = toIcs(ev);
  return data ? { href, etag: ev.etag ?? "", data } : null;
}

export async function fetchEvents(calUrl: string, r: AccountRef, hrefs: string[]): Promise<RemoteEvent[]> {
  const out: RemoteEvent[] = [];
  for (const h of hrefs) {
    const ev = await getEvent(h, r);
    if (ev) out.push(ev);
  }
  return out;
}

/** Crea o actualiza el evento. Devuelve el ETag nuevo. */
export async function putEvent(href: string, r: AccountRef, ics: string, match: { etag?: string; create?: boolean }): Promise<string> {
  const calUrl = href.replace(/\/[^/]+$/, "");
  const uid = uidOfHref(href);
  const body = toGoogle(ics, uid);
  const patchBody = toGoogle(ics, uid, true);
  const base = `${API}/calendars/${encodeURIComponent(calendarIdOf(calUrl))}/events`;
  if (match.create) {
    let res = await googleRequest(r, "POST", base, { ...body, id: eventId(uid) });
    if (res.status === 409) {
      // El id existe (se borró antes de este calendario): se recupera el evento borrado
      res = await googleRequest(r, "PUT", `${base}/${eventId(uid)}`, { ...body, id: eventId(uid) });
    }
    check(res, "Google no ha aceptado el evento");
    return (res.json as GEvent).etag ?? "";
  }
  // Se actualiza solo lo que gestiona Agendario (PATCH): lo demás que tenga el evento en Google se respeta
  const url = `${base}/${eventId(uid)}`;
  const res = await googleRequest(r, "PATCH", url, patchBody, match.etag ? { "If-Match": match.etag } : {});
  if (res.status === 404 || res.status === 410) {
    const again = await googleRequest(r, "POST", base, { ...body, id: eventId(uid) });
    check(again, "Google no ha aceptado el evento");
    return (again.json as GEvent).etag ?? "";
  }
  if (res.status === 412) throw new DavError("El evento ha cambiado en el calendario mientras se enviaba.", 412);
  check(res, "Google no ha aceptado el evento");
  return (res.json as GEvent).etag ?? "";
}

export async function deleteEvent(href: string, r: AccountRef): Promise<void> {
  const calUrl = href.replace(/\/[^/]+$/, "");
  const res = await googleRequest(r, "DELETE", eventUrl(calUrl, uidOfHref(href)));
  if (res.status === 404 || res.status === 410) return;
  check(res, "No se ha podido borrar el evento en Google");
}

export { CALENDAR_SCOPES };

/** Evento de otro calendario que se puede traer a Agendario. */
export interface ImportableEvent extends RemoteEvent {
  data: string;
  attendees: { email: string; name: string }[];
}

/**
 * Eventos entre dos fechas que NO creó Agendario. Los repetidos (con «recurrence») no se traen.
 * La «dirección» del evento lleva el id real de Google tras «gid:», para poder encontrarlo luego.
 */
export async function listRange(calUrl: string, r: AccountRef, from: Date, to: Date): Promise<ImportableEvent[]> {
  const id = encodeURIComponent(calendarIdOf(calUrl));
  const out: ImportableEvent[] = [];
  let page = "";
  do {
    const res = await googleRequest(r, "GET", `${API}/calendars/${id}/events?timeMin=${encodeURIComponent(from.toISOString())}&timeMax=${encodeURIComponent(to.toISOString())}&singleEvents=false&showDeleted=false&maxResults=250${page ? `&pageToken=${encodeURIComponent(page)}` : ""}`);
    check(res, "No se han podido leer los eventos de Google");
    for (const ev of (res.json?.items ?? []) as GEvent[]) {
      if (ev.status === "cancelled" || ev.extendedProperties?.private?.agendario === "1") continue;
      if (ev.recurrence?.length || ev.recurringEventId) continue;
      const data = toIcs(ev);
      if (!data) continue;
      const attendees = (ev.attendees ?? []).filter((x) => x.email && !x.self && !x.resource).map((x) => ({ email: x.email!.toLowerCase(), name: x.displayName ?? "" }));
      out.push({ href: hrefOf(calUrl, `gid:${ev.id}`), etag: ev.etag ?? "", data, attendees });
    }
    page = res.json?.nextPageToken ?? "";
  } while (page);
  return out;
}

/** Eventos de un calendario entre dos fechas para la vista de calendario: las repeticiones ya vienen una a una. */
export async function viewRange(calUrl: string, r: AccountRef, from: Date, to: Date): Promise<{ id: string; uid: string; title: string; startsAt: Date; endsAt: Date; allDay: boolean; location: string; free: boolean }[]> {
  const id = encodeURIComponent(calendarIdOf(calUrl));
  const out: { id: string; uid: string; title: string; startsAt: Date; endsAt: Date; allDay: boolean; location: string; free: boolean }[] = [];
  let page = "";
  do {
    const res = await googleRequest(r, "GET", `${API}/calendars/${id}/events?timeMin=${encodeURIComponent(from.toISOString())}&timeMax=${encodeURIComponent(to.toISOString())}&singleEvents=true&orderBy=startTime&showDeleted=false&maxResults=250${page ? `&pageToken=${encodeURIComponent(page)}` : ""}`);
    check(res, "No se han podido leer los eventos de Google");
    for (const ev of (res.json?.items ?? []) as GEvent[]) {
      if (ev.status === "cancelled") continue;
      const s = ev.start?.dateTime ? new Date(ev.start.dateTime) : ev.start?.date ? new Date(`${ev.start.date}T00:00:00Z`) : null;
      const e = ev.end?.dateTime ? new Date(ev.end.dateTime) : ev.end?.date ? new Date(`${ev.end.date}T00:00:00Z`) : s;
      if (!s || !e || Number.isNaN(s.getTime())) continue;
      out.push({
        id: ev.id ?? `${s.getTime()}`, uid: ev.extendedProperties?.private?.uid || ev.iCalUID || "", title: ev.summary ?? "", startsAt: s, endsAt: e,
        allDay: !ev.start?.dateTime, location: ev.location ?? "", free: (ev as { transparency?: string }).transparency === "transparent",
      });
    }
    page = res.json?.nextPageToken ?? "";
  } while (page);
  return out;
}

/** Marca un evento ajeno como enlazado con Agendario (propiedad privada), para que luego se encuentre en el listado. Devuelve el ETag nuevo. */
export async function claimEvent(href: string, r: AccountRef): Promise<string> {
  const calUrl = href.replace(/\/[^/]+$/, "");
  const uid = uidOfHref(href);
  const res = await googleRequest(r, "PATCH", eventUrl(calUrl, uid), { extendedProperties: { private: { agendario: "1", uid } } });
  check(res, "No se ha podido enlazar el evento de Google");
  return (res.json as GEvent).etag ?? "";
}
