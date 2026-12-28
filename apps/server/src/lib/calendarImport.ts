/**
 * Traer eventos de un calendario (Fastmail, CalDAV o Google) a Agendario como citas (2.9.0).
 *
 * - Se trae título, inicio y fin, todo el día, lugar, notas y aviso. Los invitados se emparejan por correo con los contactos;
 *   si no hay ninguno, en la pantalla de «Traer» se sugieren contactos por el título (hay que confirmarlos a mano).
 * - Desde entonces la cita queda enlazada a ese evento y se sincroniza en los dos sentidos como cualquier otra.
 * - Los eventos que se repiten (RRULE / «recurrence») no se traen: se cuentan y se avisa.
 * - No se vuelve a traer lo que ya está (mismo identificador del evento), ni lo creado por Agendario ni lo que se borró aquí.
 */
import { and, eq, inArray, sql } from "drizzle-orm";
import type { CalendarInfo, ImportCandidate, ImportPreview } from "@agendario/shared";
import { db, schema } from "../db/index.js";
import { visibleContacts } from "./access.js";
import { driverOf, hashOf, stripWith, type ImportEvent } from "./appointments.js";
import { parseEvent } from "./ical.js";

const a = schema.appointments;
const ac = schema.appointmentContacts;
const c = schema.contacts;
type AccountRow = typeof schema.calendarAccounts.$inferSelect;

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Contactos del usuario cuyo correo coincide con alguno de los dados. */
async function matchByEmail(userId: string, emails: string[]) {
  const map = new Map<string, { id: string; displayName: string }>();
  const list = [...new Set(emails.map((e) => e.toLowerCase()))];
  if (!list.length) return map;
  const rows = await db.select({ id: c.id, displayName: c.displayName, emails: c.emails }).from(c)
    .where(and(visibleContacts(userId), sql`EXISTS (SELECT 1 FROM jsonb_array_elements(${c.emails}) e WHERE lower(e->>'value') IN (${sql.join(list.map((e) => sql`${e}`), sql`, `)}))`));
  for (const r of rows) for (const e of r.emails ?? []) if (list.includes(e.value.toLowerCase())) map.set(e.value.toLowerCase(), { id: r.id, displayName: r.displayName });
  return map;
}

/** Contactos cuyo nombre completo aparece en el título (palabras enteras). */
function suggestByTitle(title: string, names: { id: string; displayName: string; n: string }[]) {
  const t = ` ${norm(title)} `;
  if (t.trim().length < 3) return [];
  return names.filter((x) => x.n.length >= 4 && t.includes(` ${x.n} `)).slice(0, 3).map((x) => ({ id: x.id, displayName: x.displayName }));
}

interface Listed { ev: ImportEvent; uid: string }

/** Eventos del rango que no están ya en Agendario. */
async function importable(acc: AccountRow, calUrl: string, from: Date, to: Date) {
  const d = await driverOf(acc);
  const all = await d.listRange(calUrl, from, to);
  let skippedRecurring = 0;
  let alreadyHere = 0;
  const known = new Set<string>();
  const knownHref = new Set<string>();
  const rows = await db.select({ uid: a.uid, href: a.remoteHref }).from(a).where(eq(a.userId, acc.userId));
  for (const r of rows) { known.add(r.uid); if (r.href) knownHref.add(r.href); }
  const out: Listed[] = [];
  for (const ev of all) {
    const p = parseEvent(ev.data);
    if (!p) continue;
    if (p.recurring) { skippedRecurring++; continue; }
    if (p.endsAt.getTime() < from.getTime()) continue;
    if (known.has(p.uid) || knownHref.has(ev.href)) { alreadyHere++; continue; }
    out.push({ ev, uid: p.uid });
  }
  out.sort((x, y) => (parseEvent(x.ev.data)!.startsAt.getTime() - parseEvent(y.ev.data)!.startsAt.getTime()));
  return { out, skippedRecurring, alreadyHere, d };
}

export async function previewImport(acc: AccountRow, calUrl: string, from: Date, to: Date): Promise<ImportPreview> {
  const { out, skippedRecurring, alreadyHere } = await importable(acc, calUrl, from, to);
  const byEmail = await matchByEmail(acc.userId, out.flatMap((x) => x.ev.attendees.map((g) => g.email)));
  const all = (await db.select({ id: c.id, displayName: c.displayName }).from(c).where(visibleContacts(acc.userId))).map((x) => ({ ...x, n: norm(x.displayName) }));
  const candidates: ImportCandidate[] = out.slice(0, 300).map(({ ev }) => {
    const p = parseEvent(ev.data)!;
    const matched = [...new Map(ev.attendees.map((g) => byEmail.get(g.email)).filter((x): x is { id: string; displayName: string } => !!x).map((x) => [x.id, x])).values()];
    const unknownGuests = ev.attendees.filter((g) => !byEmail.has(g.email)).map((g) => g.name || g.email);
    return {
      href: ev.href, title: p.summary || "(Sin título)", startsAt: p.startsAt.toISOString(), endsAt: p.endsAt.toISOString(), allDay: p.allDay, location: p.location,
      matched, suggested: matched.length ? [] : suggestByTitle(p.summary, all), unknownGuests,
    };
  });
  return { candidates, skippedRecurring, alreadyHere };
}

/** Crea las citas de los eventos elegidos (`pick`: dirección del evento → contactos). Devuelve cuántas. */
async function createFrom(acc: AccountRow, calUrl: string, calName: string, listed: Listed[], d: Awaited<ReturnType<typeof importable>>["d"], contactsFor: (l: Listed) => string[]) {
  let n = 0;
  for (const l of listed) {
    const p = parseEvent(l.ev.data);
    if (!p) continue;
    let etag = l.ev.etag;
    try { etag = await d.claim(l.ev.href, l.ev.etag); } catch (e) { console.warn("Traer evento:", (e as Error).message); continue; }
    const ids = [...new Set(contactsFor(l))];
    const [row] = await db.insert(a).values({
      userId: acc.userId, title: p.summary || "(Sin título)", startsAt: p.startsAt, endsAt: p.endsAt, allDay: p.allDay,
      locationText: p.location, locationLat: p.lat, locationLon: p.lon, notes: stripWith(p.description), reminderMin: p.alarmMin,
      calendarAccountId: acc.id, calendarUrl: calUrl, calendarName: calName,
      remoteAccountId: acc.id, remoteCalendarUrl: calUrl, remoteHref: l.ev.href, remoteEtag: etag, remoteIcs: l.ev.data,
      uid: p.uid, syncStatus: "ok",
    }).onConflictDoNothing().returning();
    if (!row) continue;
    let names: string[] = [];
    if (ids.length) {
      const found = await db.select({ id: c.id, displayName: c.displayName }).from(c).where(and(inArray(c.id, ids), visibleContacts(acc.userId)));
      if (found.length) await db.insert(ac).values(found.map((f) => ({ appointmentId: row.id, contactId: f.id }))).onConflictDoNothing();
      names = found.map((f) => f.displayName);
    }
    await db.update(a).set({ syncedHash: hashOf(row, names) }).where(eq(a.id, row.id));
    n++;
  }
  return n;
}

/** Trae a mano los eventos elegidos en la pantalla «Traer» (con los contactos que se confirmaron). */
export async function runImport(acc: AccountRow, calUrl: string, calName: string, from: Date, to: Date, items: { href: string; contactIds: string[] }[]) {
  const { out, d } = await importable(acc, calUrl, from, to);
  const want = new Map(items.map((i) => [i.href, i.contactIds]));
  const chosen = out.filter((l) => want.has(l.ev.href));
  const byEmail = await matchByEmail(acc.userId, chosen.flatMap((x) => x.ev.attendees.map((g) => g.email)));
  return createFrom(acc, calUrl, calName, chosen, d, (l) => [...want.get(l.ev.href)!, ...l.ev.attendees.map((g) => byEmail.get(g.email)?.id).filter((x): x is string => !!x)]);
}

/** Cada sincronización: trae lo nuevo de los calendarios marcados (de hoy a seis meses), con los invitados que se reconocen por correo. */
export async function autoImport(acc: AccountRow) {
  if (!acc.importUrls.length) return 0;
  const from = new Date();
  from.setUTCHours(0, 0, 0, 0);
  const to = new Date(from.getTime() + 183 * 86_400_000);
  let names: CalendarInfo[] = [];
  try { names = await (await driverOf(acc)).discover(); } catch { /* sin nombres: se usa la dirección */ }
  let total = 0;
  for (const url of acc.importUrls.filter((u) => !(acc.hiddenUrls ?? []).includes(u))) {
    const { out, d } = await importable(acc, url, from, to);
    if (!out.length) continue;
    const byEmail = await matchByEmail(acc.userId, out.flatMap((x) => x.ev.attendees.map((g) => g.email)));
    total += await createFrom(acc, url, names.find((x) => x.url === url)?.name ?? "", out, d, (l) => l.ev.attendees.map((g) => byEmail.get(g.email)?.id).filter((x): x is string => !!x));
  }
  return total;
}
