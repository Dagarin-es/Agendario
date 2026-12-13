/**
 * Datos para los widgets de Android y para la felicitación del día (2.9.0).
 * Todo en un solo JSON pequeño, para que el móvil lo guarde y los widgets solo tengan que pintarlo.
 */
import { and, eq, inArray, isNull } from "drizzle-orm";
import { messagingApps, type MessagingApp } from "@agendario/shared";
import { db, schema } from "../db/index.js";
import { visibleContacts } from "./access.js";
import { eventsBetween } from "./events.js";
import { favoritesOf } from "./favorites.js";

const c = schema.contacts;
const gi = schema.giftIdeas;

export interface WidgetEvent {
  contactId: string;
  name: string;
  label: string;
  kind: string;
  date: string;
  daysLeft: number;
  emoji: string;
  /** none · ideas · bought · given · null (la fecha no lleva regalo) */
  gift: string | null;
  /** 2.10.1 · el contacto tiene foto (el widget la usa de fondo de la ficha) */
  hasPhoto: boolean;
}

export interface WidgetEfemeride {
  id: string;
  title: string;
  emoji: string;
  /** Próxima vez que se cumple (AAAA-MM-DD) */
  date: string;
  daysLeft: number;
  /** Años que se cumplen (si se sabe el año de origen y se repite cada año) */
  years: number | null;
  hasPhoto: boolean;
}

export interface WidgetData {
  generatedAt: string;
  next: WidgetEvent[];
  /** 2.10.0 · las próximas efemérides, de la más cercana a la más lejana */
  efemerides: WidgetEfemeride[];
  favorites: { contactId: string; name: string }[];
  /** Fechas de hoy a felicitar, con lo necesario para los botones */
  today: { contactId: string; name: string; label: string; kind: string; turning: number | null; phone: string; email: string; chat: string; chatApp: string }[];
}

/** Próxima vez que cae una efeméride desde `today` (hoy incluido); null si ya pasó y no se repite. */
function nextOccurrence(date: string, yearly: boolean, today: Date): { date: Date; years: number | null } | null {
  const noYear = date.startsWith("--");
  const y0 = noYear ? null : Number(date.slice(0, 4));
  const m = Number(date.slice(noYear ? 2 : 5, noYear ? 4 : 7));
  const d = Number(date.slice(noYear ? 5 : 8));
  if (!m || !d) return null;
  const at = (y: number) => {
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    return new Date(Date.UTC(y, m - 1, m === 2 && d === 29 && !leap ? 28 : d));
  };
  if (!yearly) return y0 && at(y0) >= today ? { date: at(y0), years: null } : null;
  let next = at(today.getUTCFullYear());
  if (next < today) next = at(today.getUTCFullYear() + 1);
  return { date: next, years: y0 ? next.getUTCFullYear() - y0 : null };
}

const digits = (s: string) => s.replace(/[^\d+]/g, "");

export async function widgetData(userId: string): Promise<WidgetData> {
  const now = new Date();
  const from = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const events = await eventsBetween(userId, from, new Date(from.getTime() + 90 * 86_400_000));

  // De la fecha más próxima a la más lejana desde hoy
  const soon = [...events].sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 12);
  const soonIds = [...new Set(soon.map((e) => e.contactId))];
  const withPhoto = new Set(
    soonIds.length ? (await db.select({ id: c.id, photo: c.photoKey }).from(c).where(and(inArray(c.id, soonIds), visibleContacts(userId)))).filter((r) => !!r.photo).map((r) => r.id) : [],
  );
  const next: WidgetEvent[] = soon.map((e) => ({
    contactId: e.contactId, name: e.contactName, label: e.label, kind: e.kind, date: e.date, daysLeft: e.daysLeft, emoji: e.emoji ?? (e.kind === "birthday" ? "🎂" : "📅"),
    gift: e.gift, hasPhoto: withPhoto.has(e.contactId),
  }));

  const favIds = [...(await favoritesOf(userId))];
  const favs = favIds.length ? await db.select({ id: c.id, name: c.displayName }).from(c).where(and(inArray(c.id, favIds), visibleContacts(userId))) : [];
  favs.sort((a, b) => a.name.localeCompare(b.name, "es"));

  // Efemérides: las que vienen, de la más próxima a la más lejana desde hoy
  const pe = schema.personalEvents;
  const evs = await db.select({ id: pe.id, title: pe.title, date: pe.date, emoji: pe.emoji, yearly: pe.yearly, photoKey: pe.photoKey }).from(pe).where(eq(pe.userId, userId));
  const efemerides: WidgetEfemeride[] = evs
    .map((e) => {
      const n = nextOccurrence(e.date, e.yearly, from);
      return n && { id: e.id, title: e.title, emoji: e.emoji || "⭐", date: n.date.toISOString().slice(0, 10), daysLeft: Math.round((n.date.getTime() - from.getTime()) / 86_400_000), years: n.years, hasPhoto: !!e.photoKey };
    })
    .filter((e): e is WidgetEfemeride => !!e && e.daysLeft <= 400)
    .sort((a, b) => a.daysLeft - b.daysLeft || a.title.localeCompare(b.title, "es"))
    .slice(0, 6);

  // Felicitación de hoy: cumpleaños, aniversarios y las fechas marcadas con «Felicitar» con el teléfono, correo y chat que se usarían por defecto
  const todays = events.filter((e) => e.daysLeft === 0 && e.felicitar);
  const ids = [...new Set(todays.map((e) => e.contactId))];
  const rows = ids.length ? await db.select({ id: c.id, phones: c.phones, emails: c.emails }).from(c).where(and(inArray(c.id, ids), visibleContacts(userId))) : [];
  const cp = ids.length ? await db.select({ id: schema.contactPrefs.contactId, prefs: schema.contactPrefs.prefs }).from(schema.contactPrefs).where(and(eq(schema.contactPrefs.userId, userId), inArray(schema.contactPrefs.contactId, ids))) : [];
  const [up] = await db.select({ prefs: schema.userPrefs.prefs }).from(schema.userPrefs).where(eq(schema.userPrefs.userId, userId));
  const country = String((up?.prefs as { countryCode?: string } | undefined)?.countryCode ?? "34");
  const userApp = (up?.prefs as { messagingApp?: string } | undefined)?.messagingApp;
  const today = todays.map((e) => {
    const r = rows.find((x) => x.id === e.contactId);
    const p = (cp.find((x) => x.id === e.contactId)?.prefs ?? {}) as { callPhoneId?: string | null; messagePhoneId?: string | null; emailId?: string | null; messagingApp?: string | null };
    const phones = r?.phones ?? [];
    const call = phones.find((x) => x.id === p.callPhoneId) ?? phones[0];
    const msg = phones.find((x) => x.id === p.messagePhoneId) ?? call;
    const mail = (r?.emails ?? []).find((x) => x.id === p.emailId) ?? (r?.emails ?? [])[0];
    const app = (messagingApps as readonly string[]).includes(p.messagingApp ?? "") ? p.messagingApp! : (messagingApps as readonly string[]).includes(userApp ?? "") ? userApp! : "whatsapp";
    const full = (n: string) => { const d = digits(n); return d.startsWith("+") ? d : d.startsWith("00") ? `+${d.slice(2)}` : `+${country}${d}`; };
    return {
      contactId: e.contactId, name: e.contactName, label: e.label, kind: e.kind, turning: e.turning,
      phone: call ? digits(call.value) : "", email: mail?.value ?? "", chat: msg ? full(msg.value) : "", chatApp: app as MessagingApp,
    };
  });

  return { generatedAt: new Date().toISOString(), next, efemerides, favorites: favs.slice(0, 12).map((f) => ({ contactId: f.id, name: f.name })), today };
}
