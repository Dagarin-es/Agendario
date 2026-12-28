/**
 * Citas: datos, envío al calendario (CalDAV) y traída de los cambios hechos allí.
 *
 * - Una cita puede ir a un calendario concreto de una cuenta (Fastmail u otro). El evento nace en Agendario.
 * - Si cambias la cita aquí, se actualiza el evento; si lo cambias en el calendario, se actualiza aquí.
 * - Si cambias la cita de calendario, el evento se mueve (se borra del antiguo y se crea en el nuevo).
 * - Si borras la cita aquí, se borra el evento. Si lo borras en el calendario, la cita se queda aquí sin calendario.
 */
import { bustViewCache } from "./viewCache.js";
import { onlyNormal, visibleLevel } from "./privacy.js";
import { config } from "../config.js";
import { createHash, randomUUID } from "node:crypto";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { Appointment, AppointmentAlarm, AppointmentInput, CalendarAccount, CalendarInfo } from "@agendario/shared";
import { db, schema } from "../db/index.js";
import { canReadSql } from "./access.js";
import { attachmentsForAppointments } from "./attachments.js";
import { checkProject } from "./projects.js";
import { getSetting } from "./settings.js";
import * as caldav from "./caldav.js";
import * as gcal from "./gcal.js";
import { DavError, type DavAuth } from "./carddav.js";
import { buildEvent, FLOATING_TZ, parseEvent, updateEvent, zonedToUtc, type EventData } from "./ical.js";

const a = schema.appointments;
const ac = schema.appointmentContacts;
const ca = schema.calendarAccounts;
const c = schema.contacts;

type Row = typeof a.$inferSelect;
type AccountRow = typeof ca.$inferSelect;

// ---------- Cuentas de calendario ----------

export const FASTMAIL_CALDAV = "https://caldav.fastmail.com";

export function toAccount(x: AccountRow): CalendarAccount {
  return {
    id: x.id, provider: x.provider as CalendarAccount["provider"], name: x.name, serverUrl: x.serverUrl, username: x.username,
    syncAccountId: x.syncAccountId, googleAccountId: x.googleAccountId, importUrls: x.importUrls ?? [], hiddenUrls: x.hiddenUrls ?? [], enabled: x.enabled, lastSyncAt: x.lastSyncAt?.toISOString() ?? null, lastStatus: x.lastStatus, lastError: x.lastError,
  };
}

/** Dirección del servidor y credenciales de una cuenta (si reutiliza la de Fastmail de Sincronización, se leen de allí). */
export async function connectionOf(acc: AccountRow): Promise<{ serverUrl: string; auth: DavAuth }> {
  let username = acc.username;
  let password = acc.password;
  if (acc.syncAccountId) {
    const [s] = await db.select({ username: schema.syncAccounts.username, password: schema.syncAccounts.password }).from(schema.syncAccounts).where(eq(schema.syncAccounts.id, acc.syncAccountId));
    if (!s) throw new DavError("La cuenta de Fastmail de Sincronización ya no existe.");
    username = s.username;
    password = s.password;
  }
  const serverUrl = acc.provider === "fastmail" ? FASTMAIL_CALDAV : acc.serverUrl;
  if (!serverUrl || !username) throw new DavError("Faltan el servidor o el usuario de la cuenta de calendario.");
  return { serverUrl, auth: { username, password } };
}

/** Lo que hace falta de un calendario, sea CalDAV (Fastmail y otros) o Google Calendar. */
export interface CalDriver {
  discover(): Promise<CalendarInfo[]>;
  listEvents(url: string): Promise<{ href: string; etag: string }[]>;
  fetchEvents(url: string, hrefs: string[]): Promise<{ href: string; etag: string; data?: string }[]>;
  putEvent(href: string, ics: string, match: { etag?: string; create?: boolean }): Promise<string>;
  deleteEvent(href: string, etag?: string): Promise<void>;
  getEvent(href: string): Promise<{ href: string; etag: string; data?: string } | null>;
  /** Eventos entre dos fechas con sus datos e invitados (para traerlos a Agendario) */
  listRange(url: string, from: Date, to: Date): Promise<ImportEvent[]>;
  /** Google: marca un evento ajeno como enlazado y devuelve su ETag nuevo (CalDAV no hace nada) */
  claim(href: string, etag: string): Promise<string>;
}

export interface ImportEvent { href: string; etag: string; data: string; attendees: { email: string; name: string }[] }

export async function driverOf(acc: AccountRow): Promise<CalDriver> {
  if (acc.provider === "google") {
    if (!acc.googleAccountId) throw new DavError("Falta la cuenta de Google de este calendario.");
    const r = { userId: acc.userId, accId: acc.googleAccountId };
    return {
      discover: () => gcal.discoverCalendars(r),
      listEvents: (url) => gcal.listEvents(url, r),
      fetchEvents: (url, hrefs) => gcal.fetchEvents(url, r, hrefs),
      putEvent: (href, ics, match) => gcal.putEvent(href, r, ics, match),
      deleteEvent: (href) => gcal.deleteEvent(href, r),
      getEvent: (href) => gcal.getEvent(href, r),
      listRange: (url, from, to) => gcal.listRange(url, r, from, to),
      claim: (href) => gcal.claimEvent(href, r),
    };
  }
  const { serverUrl, auth } = await connectionOf(acc);
  return {
    discover: () => caldav.discoverCalendars(serverUrl, auth),
    listEvents: (url) => caldav.listEvents(url, auth),
    fetchEvents: (url, hrefs) => caldav.fetchEvents(url, auth, hrefs),
    putEvent: (href, ics, match) => caldav.putEvent(href, auth, ics, match),
    deleteEvent: (href, etag) => caldav.deleteEvent(href, auth, etag),
    getEvent: (href) => caldav.getEvent(href, auth),
    listRange: async (url, from, to) => (await caldav.listRange(url, auth, from, to)).map((e) => ({ href: e.href, etag: e.etag, data: e.data!, attendees: parseEvent(e.data!)?.attendees ?? [] })),
    claim: async (_href, etag) => etag,
  };
}

async function accountOf(userId: string, id: string): Promise<AccountRow | null> {
  const [row] = await db.select().from(ca).where(and(eq(ca.id, id), eq(ca.userId, userId)));
  return row ?? null;
}

// ---------- Datos ----------

const sameDay = (d: Date) => ({ y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() });

/** «Con: Ana, Luis» al final de las notas (así es como las personas viajan al calendario, sin enviar invitaciones). */
export function descriptionOf(notes: string, names: string[]): string {
  const with_ = names.length ? `Con: ${names.join(", ")}` : "";
  return [notes.trim(), with_].filter(Boolean).join("\n\n");
}

/** Lo contrario: quita el «Con: …» que añadió Agendario. */
export function stripWith(desc: string): string {
  const lines = desc.split("\n");
  while (lines.length && lines[lines.length - 1]!.trim() === "") lines.pop();
  if (lines.length && /^Con: /.test(lines[lines.length - 1]!)) {
    lines.pop();
    while (lines.length && lines[lines.length - 1]!.trim() === "") lines.pop();
  }
  return lines.join("\n");
}

/** Lo que se añade al título en el calendario de fuera cuando la cita está cancelada (en Agendario el título no cambia). */
export const CANCEL_SUFFIX = " - CANCELADA";
const stripCancel = (t: string) => t.replace(/\s*-\s*CANCELADA\s*$/i, "");

export function hashOf(r: Row, names: string[]): string {
  // «cancelada» solo entra en la huella si lo está, para no reenviar el resto de citas
  return createHash("sha1").update(JSON.stringify([r.title, r.startsAt.getTime(), r.endsAt.getTime(), r.allDay, r.locationText, r.locationLat, r.locationLon, r.notes, r.reminderMin, names, ...(r.cancelledAt ? ["cancelada"] : [])])).digest("hex");
}

export async function namesOf(appointmentId: string): Promise<string[]> {
  const rows = await db.select({ name: c.displayName }).from(ac).innerJoin(c, eq(c.id, ac.contactId)).where(eq(ac.appointmentId, appointmentId)).orderBy(asc(c.displayName));
  return rows.map((x) => x.name);
}

export async function toAppointments(rows: Row[]): Promise<Appointment[]> {
  if (!rows.length) return [];
  const ids = rows.map((x) => x.id);
  const links = await db
    .select({ appointmentId: ac.appointmentId, id: c.id, displayName: c.displayName, photoKey: c.photoKey, updatedAt: c.updatedAt })
    .from(ac).innerJoin(c, eq(c.id, ac.contactId))
    .where(and(inArray(ac.appointmentId, ids), isNull(c.deletedAt), visibleLevel(c.privateLevel)))
    .orderBy(asc(c.displayName));
  const accIds = [...new Set(rows.map((x) => x.calendarAccountId).filter((x): x is string => !!x))];
  const accs = accIds.length ? await db.select({ id: ca.id, name: ca.name }).from(ca).where(inArray(ca.id, accIds)) : [];
  const accName = new Map(accs.map((x) => [x.id, x.name]));
  const files = await attachmentsForAppointments(ids);
  // Nombres de calendario cambiados a mano en la vista de calendario
  const prefs = await getSetting<Record<string, { name?: string }>>(`calview.${rows[0]!.userId}`, {});
  return rows.map((x) => ({
    id: x.id, title: x.title, startsAt: x.startsAt.toISOString(), endsAt: x.endsAt.toISOString(), allDay: x.allDay,
    locationText: x.locationText, locationLat: x.locationLat, locationLon: x.locationLon, notes: x.notes, result: x.result, thumb: x.thumb as Appointment["thumb"], projectId: x.projectId ?? null, reminderMin: x.reminderMin,
    contacts: links.filter((l) => l.appointmentId === x.id).map((l) => ({ id: l.id, displayName: l.displayName, hasPhoto: !!l.photoKey, updatedAt: l.updatedAt.toISOString() })),
    calendar: x.calendarAccountId && x.calendarUrl ? { accountId: x.calendarAccountId, accountName: accName.get(x.calendarAccountId) ?? "", url: x.calendarUrl, name: prefs[`${x.calendarAccountId}|${x.calendarUrl}`]?.name || x.calendarName } : null,
    cancelled: !!x.cancelledAt, cancelReason: x.cancelReason,
    privateLevel: x.privateLevel, sync: x.syncStatus as Appointment["sync"], syncError: x.syncError, attachments: files.get(x.id) ?? [], createdAt: x.createdAt.toISOString(), updatedAt: x.updatedAt.toISOString(),
  }));
}

export async function listAppointments(userId: string, opts: { contactId?: string; scope?: "upcoming" | "past" | "all"; limit?: number } = {}) {
  const conds = [eq(a.userId, userId), isNull(a.deletedAt), visibleLevel(a.privateLevel)];
  const now = new Date();
  if (opts.scope === "past") conds.push(lt(a.endsAt, now));
  else if (opts.scope !== "all") conds.push(gte(a.endsAt, now));
  if (opts.contactId) conds.push(sql`${a.id} IN (SELECT appointment_id FROM appointment_contacts WHERE contact_id = ${opts.contactId}::uuid)`);
  const rows = await db.select().from(a).where(and(...conds)).orderBy(opts.scope === "past" ? desc(a.startsAt) : asc(a.startsAt)).limit(opts.limit ?? 500);
  return toAppointments(rows);
}

export async function getAppointment(userId: string, id: string): Promise<Appointment> {
  const [row] = await db.select().from(a).where(and(eq(a.id, id), eq(a.userId, userId), isNull(a.deletedAt), visibleLevel(a.privateLevel)));
  if (!row) throw new HTTPException(404, { message: "Cita no encontrada" });
  return (await toAppointments([row]))[0]!;
}

/** Solo la valoración: no toca updatedAt ni la sincronización con el calendario. */
export async function setThumb(userId: string, id: string, thumb: Appointment["thumb"]): Promise<Appointment> {
  await getAppointment(userId, id); // 404 si no es suya (o es privada y el espacio está cerrado)
  await db.update(a).set({ thumb: thumb ?? null }).where(eq(a.id, id));
  return getAppointment(userId, id);
}

/** Cancelar (con motivo) o reactivar. En el calendario de fuera el título gana « - CANCELADA» y el evento va sin aviso. */
export async function setCancelled(userId: string, id: string, cancelled: boolean, reason: string): Promise<Appointment> {
  const cur = await getAppointment(userId, id); // 404 si no es suya
  const [row] = await db.select().from(a).where(eq(a.id, cur.id));
  const wantsCal = (row!.calendarAccountId && row!.calendarUrl) || row!.remoteHref;
  await db.update(a).set({
    cancelledAt: cancelled ? (row!.cancelledAt ?? new Date()) : null, cancelReason: cancelled ? reason : "", updatedAt: new Date(),
    ...(wantsCal ? { syncStatus: "pending" } : {}),
  }).where(eq(a.id, id));
  if (wantsCal) syncLater(id);
  return getAppointment(userId, id);
}

async function checkContacts(userId: string, ids: string[]) {
  if (!ids.length) return;
  const ok = await db.select({ id: c.id }).from(c).where(and(inArray(c.id, ids), canReadSql(userId), isNull(c.deletedAt)));
  if (ok.length !== new Set(ids).size) throw new HTTPException(404, { message: "Alguno de los contactos no existe" });
}

async function checkCalendar(userId: string, cal: AppointmentInput["calendar"]) {
  if (!cal) return;
  const acc = await accountOf(userId, cal.accountId);
  if (!acc || !acc.enabled) throw new HTTPException(404, { message: "Esa cuenta de calendario no existe o está desactivada" });
}

export async function createAppointment(userId: string, input: AppointmentInput): Promise<Appointment> {
  if (new Date(input.endsAt) < new Date(input.startsAt)) throw new HTTPException(400, { message: "La cita no puede acabar antes de empezar" });
  await checkContacts(userId, input.contactIds);
  await checkCalendar(userId, input.calendar);
  await checkProject(userId, input.projectId);
  // Una cita solo con contactos privados nace privada (y nunca va a un calendario de fuera)
  const people = input.contactIds.length ? await db.select({ lv: c.privateLevel }).from(c).where(inArray(c.id, input.contactIds)) : [];
  const inherited = people.length && people.every((x) => x.lv > 0) ? Math.max(...people.map((x) => x.lv)) : 0;
  if (inherited > 0) input = { ...input, calendar: null };
  const [row] = await db.insert(a).values({
    privateLevel: inherited,
    userId, title: input.title, startsAt: new Date(input.startsAt), endsAt: new Date(input.endsAt), allDay: input.allDay,
    locationText: input.locationText, locationLat: input.locationLat, locationLon: input.locationLon, notes: input.notes, result: input.result, projectId: input.projectId, reminderMin: input.reminderMin,
    calendarAccountId: input.calendar?.accountId ?? null, calendarUrl: input.calendar?.url ?? "", calendarName: input.calendar?.name ?? "",
    uid: `${randomUUID()}@agendario`, syncStatus: input.calendar ? "pending" : "none",
  }).returning();
  const ids = [...new Set(input.contactIds)];
  if (ids.length) await db.insert(ac).values(ids.map((contactId) => ({ appointmentId: row!.id, contactId })));
  if (input.calendar) syncLater(row!.id);
  return (await toAppointments([row!]))[0]!;
}

export async function updateAppointment(userId: string, id: string, patch: Partial<AppointmentInput>): Promise<Appointment> {
  const [cur] = await db.select().from(a).where(and(eq(a.id, id), eq(a.userId, userId), isNull(a.deletedAt)));
  if (!cur) throw new HTTPException(404, { message: "Cita no encontrada" });
  if (patch.contactIds) await checkContacts(userId, patch.contactIds);
  if (patch.calendar !== undefined) await checkCalendar(userId, patch.calendar);
  await checkProject(userId, patch.projectId);
  const set: Partial<typeof a.$inferInsert> = { updatedAt: new Date() };
  if (patch.title !== undefined) set.title = patch.title;
  if (patch.startsAt !== undefined) set.startsAt = new Date(patch.startsAt);
  if (patch.endsAt !== undefined) set.endsAt = new Date(patch.endsAt);
  if (patch.allDay !== undefined) set.allDay = patch.allDay;
  if (patch.locationText !== undefined) set.locationText = patch.locationText;
  if (patch.locationLat !== undefined) set.locationLat = patch.locationLat;
  if (patch.locationLon !== undefined) set.locationLon = patch.locationLon;
  if (patch.notes !== undefined) set.notes = patch.notes;
  if (patch.result !== undefined) set.result = patch.result;
  if (patch.projectId !== undefined) set.projectId = patch.projectId;
  if (patch.reminderMin !== undefined) set.reminderMin = patch.reminderMin;
  if (patch.calendar !== undefined) {
    set.calendarAccountId = patch.calendar?.accountId ?? null;
    set.calendarUrl = patch.calendar?.url ?? "";
    set.calendarName = patch.calendar?.name ?? "";
  }
  const s = set.startsAt ?? cur.startsAt;
  const e = set.endsAt ?? cur.endsAt;
  if (e < s) throw new HTTPException(400, { message: "La cita no puede acabar antes de empezar" });
  const wantsCal = (set.calendarAccountId !== undefined ? set.calendarAccountId : cur.calendarAccountId) && (set.calendarUrl !== undefined ? set.calendarUrl : cur.calendarUrl);
  // Hay que avisar al calendario si va a uno, o si hay un evento que quitar
  if (wantsCal || cur.remoteHref) set.syncStatus = "pending";
  const [row] = await db.update(a).set(set).where(eq(a.id, id)).returning();
  if (patch.contactIds) {
    await db.delete(ac).where(eq(ac.appointmentId, id));
    const ids = [...new Set(patch.contactIds)];
    if (ids.length) await db.insert(ac).values(ids.map((contactId) => ({ appointmentId: id, contactId })));
  }
  if (set.syncStatus === "pending") syncLater(id);
  return (await toAppointments([row!]))[0]!;
}

export async function deleteAppointment(userId: string, id: string) {
  const [cur] = await db.select().from(a).where(and(eq(a.id, id), eq(a.userId, userId)));
  if (!cur) return;
  if (cur.remoteHref) {
    await db.update(a).set({ deletedAt: new Date(), syncStatus: "pending" }).where(eq(a.id, id));
    syncLater(id);
  } else await db.delete(a).where(eq(a.id, id));
}

// ---------- Avisos del móvil ----------

/** Citas con aviso que aún no han empezado, en el formato de los avisos de la app (la app las programa como alarmas). */
export async function alarmsOf(userId: string): Promise<AppointmentAlarm[]> {
  const now = Date.now();
  const rows = await db.select().from(a).where(and(eq(a.userId, userId), isNull(a.deletedAt), isNotNull(a.reminderMin), isNull(a.cancelledAt), visibleLevel(a.privateLevel), gte(a.startsAt, new Date(now - 24 * 3600_000)))).orderBy(asc(a.startsAt)).limit(300);
  const list = await toAppointments(rows);
  const out: AppointmentAlarm[] = [];
  for (const x of list) {
    const row = rows.find((r) => r.id === x.id)!;
    // Los de día completo avisan referidos a las 9:00 de ese día
    const d = sameDay(row.startsAt);
    const anchor = row.allDay ? zonedToUtc(d.y, d.m, d.d, 9, 0, 0, FLOATING_TZ).getTime() : row.startsAt.getTime();
    if (anchor < now) continue; // ya ha empezado
    const dueAt = anchor - (x.reminderMin ?? 0) * 60_000;
    out.push({
      id: `cita-${x.id}`, kind: "appointment", text: x.title, dueAt: new Date(dueAt).toISOString(), startAt: new Date(anchor).toISOString(),
      place: x.locationText, allDay: x.allDay, contactId: x.contacts[0]?.id ?? "", contactName: x.contacts.map((k) => k.displayName).join(", "),
      path: `/upcoming?vista=citas&c=${x.id}`,
    });
  }
  return out;
}

// ---------- Sincronización con el calendario ----------

const pending = new Map<string, NodeJS.Timeout>();
/** Envía la cita al calendario en segundo plano, un instante después (junta varios cambios seguidos). */
export function syncLater(id: string) {
  if (config.testMode) return;
  clearTimeout(pending.get(id));
  pending.set(id, setTimeout(() => {
    pending.delete(id);
    void syncAppointment(id).catch((e) => console.warn("Cita:", (e as Error).message)).finally(() => bustViewCache());
  }, 800));
}

const hrefKey = (h: string) => { try { return decodeURIComponent(new URL(h).pathname); } catch { return h; } };

function eventData(r: Row, names: string[]): EventData {
  return { uid: r.uid, title: r.cancelledAt ? `${r.title}${CANCEL_SUFFIX}` : r.title, startsAt: r.startsAt, endsAt: r.endsAt, allDay: r.allDay, location: r.locationText, lat: r.locationLat, lon: r.locationLon, description: descriptionOf(r.notes, names), reminderMin: r.cancelledAt ? null : r.reminderMin };
}

const CLEAR_REMOTE = { remoteAccountId: null, remoteCalendarUrl: "", remoteHref: "", remoteEtag: "", remoteIcs: "", syncedHash: "" } as const;

/** Quita el evento del servidor donde está ahora. Si falla, lanza (para reintentar luego). */
async function removeRemote(r: Row) {
  if (!r.remoteHref || !r.remoteAccountId) return;
  const [acc] = await db.select().from(ca).where(eq(ca.id, r.remoteAccountId));
  if (!acc) return; // la cuenta ya no existe: el evento se queda donde está
  const d = await driverOf(acc);
  await d.deleteEvent(r.remoteHref, r.remoteEtag || undefined);
}

/** Aplica a la cita lo que hay ahora en el calendario. */
async function applyRemote(r: Row, ev: { etag: string; data: string }) {
  const p = parseEvent(ev.data);
  if (!p) throw new DavError("No se ha podido leer el evento del calendario.");
  const names = await namesOf(r.id);
  const text = p.location;
  const next: Row = {
    ...r, title: (r.cancelledAt ? stripCancel(p.summary) : p.summary) || r.title, startsAt: p.startsAt, endsAt: p.endsAt, allDay: p.allDay, locationText: text,
    locationLat: p.lat ?? (text === r.locationText ? r.locationLat : null), locationLon: p.lon ?? (text === r.locationText ? r.locationLon : null),
    notes: stripWith(p.description), reminderMin: r.cancelledAt ? r.reminderMin : p.alarmMin,
  };
  await db.update(a).set({
    title: next.title, startsAt: next.startsAt, endsAt: next.endsAt, allDay: next.allDay, locationText: next.locationText, locationLat: next.locationLat, locationLon: next.locationLon,
    notes: next.notes, reminderMin: next.reminderMin, remoteEtag: ev.etag, remoteIcs: ev.data, syncedHash: hashOf(next, names), syncStatus: "ok", syncError: "", updatedAt: new Date(),
  }).where(eq(a.id, r.id));
}

/** Pone la cita en su sitio: la envía, la mueve de calendario, la quita del calendario o la borra del todo. */
export async function syncAppointment(id: string) {
  const [row] = await db.select().from(a).where(eq(a.id, id));
  if (!row) return;
  // Una cita privada no se envía a ningún calendario, y lo que ya hubiera allí se deja como está
  if (row.privateLevel > 0) return;
  const fail = async (e: unknown) => {
    const msg = e instanceof DavError || e instanceof Error ? e.message : String(e);
    await db.update(a).set({ syncStatus: "error", syncError: msg.slice(0, 500) }).where(eq(a.id, id));
  };
  try {
    // 1) Borrada aquí: se quita del calendario y después de la base de datos
    if (row.deletedAt) {
      await removeRemote(row);
      await db.delete(a).where(eq(a.id, id));
      return;
    }
    const wantAcc = row.calendarAccountId;
    const wantUrl = row.calendarUrl;
    // 2) Sin calendario: si había un evento, se quita
    if (!wantAcc || !wantUrl) {
      if (row.remoteHref) {
        await removeRemote(row);
        await db.update(a).set({ ...CLEAR_REMOTE, syncStatus: "none", syncError: "" }).where(eq(a.id, id));
      } else if (row.syncStatus !== "none") await db.update(a).set({ syncStatus: "none", syncError: "" }).where(eq(a.id, id));
      return;
    }
    // 3) Cambio de calendario: se borra del antiguo y se crea en el nuevo
    let cur = row;
    if (row.remoteHref && (row.remoteAccountId !== wantAcc || row.remoteCalendarUrl !== wantUrl)) {
      await removeRemote(row);
      await db.update(a).set(CLEAR_REMOTE).where(eq(a.id, id));
      cur = { ...row, ...CLEAR_REMOTE };
    }
    const acc = await db.select().from(ca).where(eq(ca.id, wantAcc)).then((x) => x[0]);
    if (!acc || !acc.enabled) throw new DavError("La cuenta de calendario ya no existe o está desactivada.");
    const d = await driverOf(acc);
    const names = await namesOf(id);
    const hash = hashOf(cur, names);
    if (cur.remoteHref && cur.syncedHash === hash) {
      if (cur.syncStatus !== "ok") await db.update(a).set({ syncStatus: "ok", syncError: "" }).where(eq(a.id, id));
      return;
    }
    const data = eventData(cur, names);
    const base = wantUrl.endsWith("/") ? wantUrl : `${wantUrl}/`;
    const href = cur.remoteHref || new URL(`${encodeURIComponent(cur.uid)}.ics`, base).toString();
    const send = async (ics: string, match: { etag?: string; create?: boolean }) => {
      let etag = await d.putEvent(href, ics, match);
      if (!etag) etag = (await d.getEvent(href))?.etag ?? "";
      await db.update(a).set({
        remoteAccountId: wantAcc, remoteCalendarUrl: wantUrl, remoteHref: href, remoteEtag: etag, remoteIcs: ics, syncedHash: hash, syncStatus: "ok", syncError: "",
      }).where(eq(a.id, id));
    };
    if (!cur.remoteHref) return await send(buildEvent(data), { create: true });
    try {
      await send(cur.remoteIcs ? updateEvent(cur.remoteIcs, data) : buildEvent(data), { etag: cur.remoteEtag || undefined });
    } catch (e) {
      if (!(e instanceof DavError) || e.status !== 412) throw e;
      // Cambió en el calendario a la vez: gana lo más reciente
      const g = await d.getEvent(href);
      if (!g?.data) return await send(buildEvent(data), { create: true });
      const p = parseEvent(g.data);
      if (p?.lastModified && p.lastModified.getTime() > cur.updatedAt.getTime()) await applyRemote(cur, { etag: g.etag, data: g.data });
      else await send(updateEvent(g.data, data), { etag: g.etag || undefined });
    }
  } catch (e) {
    await fail(e);
  }
}

/** Revisa una cuenta: trae los cambios hechos en el calendario y envía lo que esté por enviar. */
export async function syncCalendarAccount(accountId: string) {
  const [acc] = await db.select().from(ca).where(eq(ca.id, accountId));
  if (!acc || !acc.enabled) return;
  try {
    const d = await driverOf(acc);
    const rows = await db.select().from(a).where(and(eq(a.remoteAccountId, accountId), isNull(a.deletedAt), onlyNormal(a.privateLevel), sql`${a.remoteHref} <> ''`));
    const calendars = [...new Set(rows.map((x) => x.remoteCalendarUrl))];
    for (const url of calendars) {
      const mine = rows.filter((x) => x.remoteCalendarUrl === url);
      const listed = new Map((await d.listEvents(url)).map((e) => [hrefKey(e.href), e]));
      const changed: Row[] = [];
      for (const r of mine) {
        const ev = listed.get(hrefKey(r.remoteHref));
        if (!ev) {
          // Borrado en el calendario: la cita se queda aquí, sin calendario
          await db.update(a).set({ ...CLEAR_REMOTE, calendarAccountId: null, calendarUrl: "", calendarName: "", syncStatus: "none", syncError: "" }).where(eq(a.id, r.id));
        } else if (ev.etag !== r.remoteEtag) changed.push(r);
      }
      if (changed.length) {
        const got = new Map((await d.fetchEvents(url, changed.map((r) => r.remoteHref))).map((e) => [hrefKey(e.href), e]));
        for (const r of changed) {
          const ev = got.get(hrefKey(r.remoteHref));
          if (!ev?.data) continue;
          const localPending = r.syncedHash !== hashOf(r, await namesOf(r.id));
          const p = parseEvent(ev.data);
          // Si lo tienes cambiado aquí y más reciente que lo del calendario, se queda lo tuyo (se enviará después)
          if (localPending && p?.lastModified && p.lastModified.getTime() <= r.updatedAt.getTime()) continue;
          await applyRemote(r, { etag: ev.etag, data: ev.data });
        }
      }
    }
    await db.update(ca).set({ lastSyncAt: new Date(), lastStatus: "ok", lastError: "" }).where(eq(ca.id, accountId));
  } catch (e) {
    await db.update(ca).set({ lastSyncAt: new Date(), lastStatus: "error", lastError: (e as Error).message.slice(0, 500) }).where(eq(ca.id, accountId));
    return;
  }
  // Eventos nuevos de los calendarios marcados para traer (sin romper la sincronización si falla)
  if (acc.importUrls.length) {
    try { await (await import("./calendarImport.js")).autoImport(acc); } catch (e) { console.warn("Traer eventos:", (e as Error).message); }
  }
  // Lo que esté por enviar (cambios aquí que fallaron antes, borrados pendientes…)
  const todo = await db.select({ id: a.id }).from(a).where(and(or(eq(a.calendarAccountId, accountId), eq(a.remoteAccountId, accountId)), or(isNotNull(a.deletedAt), eq(a.syncStatus, "pending"), eq(a.syncStatus, "error"))));
  for (const x of todo) await syncAppointment(x.id);
}

let running = false;
export async function syncAllCalendars() {
  if (running) return;
  running = true;
  try {
    // Solo las cuentas que tienen citas enlazadas o por enviar
    const accs = await db.selectDistinct({ id: ca.id }).from(ca).innerJoin(a, or(eq(a.calendarAccountId, ca.id), eq(a.remoteAccountId, ca.id))).where(eq(ca.enabled, true));
    const imp = await db.select({ id: ca.id }).from(ca).where(and(eq(ca.enabled, true), sql`cardinality(${ca.importUrls}) > 0`));
    for (const x of [...new Map([...accs, ...imp].map((y) => [y.id, y])).values()]) await syncCalendarAccount(x.id).catch((e) => console.warn("Calendario:", (e as Error).message));
  } finally {
    running = false;
  }
}

/** Cada 5 minutos se trae lo que haya cambiado en los calendarios. */
export function startCalendarScheduler() {
  const run = () => (config.testMode ? undefined : void syncAllCalendars());
  setTimeout(run, 30_000);
  setInterval(run, 5 * 60_000);
}
