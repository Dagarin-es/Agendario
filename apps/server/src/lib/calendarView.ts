/**
 * Vista de calendario (3.1): lo que hay en todos los calendarios conectados, para ver los huecos y encajar una cita.
 *
 * - Los eventos se leen **en el momento** desde cada calendario (Fastmail/CalDAV con las repeticiones expandidas por el
 *   servidor, Google con `singleEvents`) y **no se guardan** en la base de datos; solo hay una caché corta en memoria.
 * - Los eventos que Agendario ya escribió en un calendario (su UID está en una cita) no salen aquí: ya están en las citas.
 * - Lo que el usuario elige por calendario (verlo o no, solo «Ocupado», color propio) va en `settings` (`calview.<usuario>`).
 */
import { and, eq } from "drizzle-orm";
import type { CalendarInfo, CalendarViewCalendar, CalendarViewEvent, CalendarViewEvents, CalendarViewPref } from "@agendario/shared";
import { db, schema } from "../db/index.js";
import { driverOf, connectionOf } from "./appointments.js";
import * as caldav from "./caldav.js";
import { DavError } from "./carddav.js";
import * as gcal from "./gcal.js";
import { expandRange } from "./ical.js";
import { getSetting, setSetting } from "./settings.js";
import { bustViewCache, eventCache } from "./viewCache.js";

export { bustViewCache };

const ca = schema.calendarAccounts;
type AccountRow = typeof ca.$inferSelect;

const PALETTE = ["#4f46e5", "#0891b2", "#16a34a", "#d97706", "#dc2626", "#9333ea", "#db2777", "#475569", "#0d9488", "#ca8a04"];
const MAX_DAYS = 62;
const LIST_TTL = 10 * 60_000;
const EVENTS_TTL = 2 * 60_000;

const keyOf = (accountId: string, url: string) => `${accountId}|${url}`;

// ---------- Caché en memoria ----------

const listCache = new Map<string, { at: number; list: CalendarInfo[] }>();

// ---------- Calendarios ----------

async function calendarsOf(acc: AccountRow): Promise<CalendarInfo[]> {
  const hit = listCache.get(acc.id);
  if (hit && Date.now() - hit.at < LIST_TTL) return hit.list;
  let list: CalendarInfo[];
  if (acc.provider === "google") {
    if (!acc.googleAccountId) throw new DavError("Falta la cuenta de Google de este calendario.");
    // Para ver también salen los calendarios de solo lectura (compartidos)
    list = await gcal.discoverCalendars({ userId: acc.userId, accId: acc.googleAccountId }, "reader");
  } else list = await (await driverOf(acc)).discover();
  listCache.set(acc.id, { at: Date.now(), list });
  return list;
}

export async function viewCalendars(userId: string): Promise<{ calendars: CalendarViewCalendar[]; errors: { accountName: string; message: string }[] }> {
  const accs = await db.select().from(ca).where(and(eq(ca.userId, userId), eq(ca.enabled, true)));
  const prefs = await getSetting<Record<string, CalendarViewPref>>(`calview.${userId}`, {});
  const errors: { accountName: string; message: string }[] = [];
  const found = await Promise.all(accs.map(async (acc) => {
    try { return { acc, list: await calendarsOf(acc) }; } catch (e) { errors.push({ accountName: acc.name, message: (e as Error).message }); return { acc, list: [] as CalendarInfo[] }; }
  }));
  const out: CalendarViewCalendar[] = [];
  let n = 0;
  for (const { acc, list } of found) {
    const hidden = new Set(acc.hiddenUrls ?? []);
    for (const c of list) {
      const key = keyOf(acc.id, c.url);
      const p = prefs[key] ?? {};
      const serverColor = c.color ?? null;
      out.push({
        key, accountId: acc.id, accountName: acc.name, provider: acc.provider as CalendarViewCalendar["provider"], url: c.url, name: p.name || c.name, serverName: c.name,
        color: p.color ?? serverColor ?? PALETTE[n % PALETTE.length]!, serverColor,
        // Por defecto se ven todos, salvo los que el usuario dejó fuera de Agendario
        show: p.show ?? !hidden.has(c.url), busyOnly: p.busyOnly ?? false,
      });
      n++;
    }
  }
  return { calendars: out, errors };
}

export async function saveViewPrefs(userId: string, patch: Record<string, CalendarViewPref | null>) {
  const cur = await getSetting<Record<string, CalendarViewPref>>(`calview.${userId}`, {});
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete cur[k];
    else cur[k] = { ...cur[k], ...v };
  }
  await setSetting(`calview.${userId}`, cur);
}

// ---------- Eventos ----------

async function eventsOf(acc: AccountRow, url: string, from: Date, to: Date): Promise<Omit<CalendarViewEvent, "calendarKey">[]> {
  const ck = `${acc.userId}|${acc.id}|${url}|${from.getTime()}|${to.getTime()}`;
  const hit = eventCache.get(ck);
  if (hit && Date.now() - hit.at < EVENTS_TTL) return hit.events;
  const raw: { id: string; uid: string; title: string; startsAt: Date; endsAt: Date; allDay: boolean; location: string; free: boolean }[] = [];
  if (acc.provider === "google") {
    if (!acc.googleAccountId) throw new DavError("Falta la cuenta de Google de este calendario.");
    raw.push(...await gcal.viewRange(url, { userId: acc.userId, accId: acc.googleAccountId }, from, to));
  } else {
    const { auth } = await connectionOf(acc);
    let data: { href: string; data?: string }[];
    try { data = await caldav.listRange(url, auth, from, to, true); } catch (e) {
      if ((e as DavError).status === 401 || (e as DavError).status === 403) throw e;
      data = await caldav.listRange(url, auth, from, to, false); // un servidor que no sabe «expand»: sin repeticiones
    }
    for (const d of data) {
      if (!d.data) continue;
      for (const p of expandRange(d.data, from, to)) {
        raw.push({ id: `${p.uid}|${p.startsAt.getTime()}`, uid: p.uid, title: p.summary, startsAt: p.startsAt, endsAt: p.endsAt, allDay: p.allDay, location: p.location, free: false });
      }
    }
  }
  const events = raw.map((e) => ({ id: e.id, uid: e.uid, title: e.title, startsAt: e.startsAt.toISOString(), endsAt: e.endsAt.toISOString(), allDay: e.allDay, location: e.location, free: e.free }));
  eventCache.set(ck, { at: Date.now(), events });
  if (eventCache.size > 400) for (const k of [...eventCache.keys()].slice(0, 100)) eventCache.delete(k);
  return events;
}

export async function viewEvents(userId: string, from: Date, to: Date): Promise<CalendarViewEvents> {
  if (!(to.getTime() > from.getTime())) return { events: [], errors: [] };
  if (to.getTime() - from.getTime() > MAX_DAYS * 86_400_000) to = new Date(from.getTime() + MAX_DAYS * 86_400_000);
  const { calendars } = await viewCalendars(userId);
  const accs = new Map((await db.select().from(ca).where(eq(ca.userId, userId))).map((a) => [a.id, a]));
  // Lo que Agendario ya conoce (citas): no se repite
  const known = new Set((await db.select({ uid: schema.appointments.uid }).from(schema.appointments).where(eq(schema.appointments.userId, userId))).map((r) => r.uid));
  const errors: CalendarViewEvents["errors"] = [];
  const lists = await Promise.all(calendars.filter((c) => c.show).map(async (c) => {
    const acc = accs.get(c.accountId);
    if (!acc) return [];
    try {
      return (await eventsOf(acc, c.url, from, to)).filter((e) => !known.has((e as { uid?: string }).uid ?? "")).map((e) => {
        const { uid: _u, ...rest } = e as typeof e & { uid?: string };
        return { ...rest, calendarKey: c.key, ...(c.busyOnly ? { title: "Ocupado", location: "" } : {}) } satisfies CalendarViewEvent;
      });
    } catch (e) {
      errors.push({ calendarKey: c.key, name: c.name, message: (e as Error).message });
      return [];
    }
  }));
  return { events: lists.flat().sort((a, b) => a.startsAt.localeCompare(b.startsAt)), errors };
}
