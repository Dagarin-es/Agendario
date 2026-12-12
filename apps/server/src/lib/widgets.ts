/**
 * Datos para los widgets de Android y para la felicitación del día (2.9.0).
 * Todo en un solo JSON pequeño, para que el móvil lo guarde y los widgets solo tengan que pintarlo.
 */
import { and, eq, inArray, isNull } from "drizzle-orm";
import { messagingApps, type MessagingApp } from "@agendario/shared";
import { db, schema } from "../db/index.js";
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
  giftTitle: string;
  giftUrl: string;
  /** Hay foto del regalo comprado: /api/gift-ideas/<id>/image?size=full */
  giftImageId: string;
}

export interface WidgetData {
  generatedAt: string;
  next: WidgetEvent[];
  favorites: { contactId: string; name: string }[];
  /** Fechas de hoy a felicitar, con lo necesario para los botones */
  today: { contactId: string; name: string; label: string; kind: string; turning: number | null; phone: string; email: string; chat: string; chatApp: string }[];
}

const digits = (s: string) => s.replace(/[^\d+]/g, "");

export async function widgetData(userId: string): Promise<WidgetData> {
  const now = new Date();
  const from = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const events = await eventsBetween(userId, from, new Date(from.getTime() + 90 * 86_400_000));

  // Regalos comprados de esas fechas (para mostrar título, enlace y foto)
  const giftIds = events.flatMap((e) => (e.gifts ?? []).filter((g) => g.status !== "idea").map((g) => g.id));
  const ideas = giftIds.length ? await db.select({ id: gi.id, title: gi.title, url: gi.url, imageKey: gi.imageKey }).from(gi).where(and(eq(gi.userId, userId), inArray(gi.id, giftIds))) : [];
  const byId = new Map(ideas.map((x) => [x.id, x]));

  const next: WidgetEvent[] = events.slice(0, 12).map((e) => {
    const g = (e.gifts ?? []).find((x) => x.status !== "idea");
    const idea = g ? byId.get(g.id) : undefined;
    return {
      contactId: e.contactId, name: e.contactName, label: e.label, kind: e.kind, date: e.date, daysLeft: e.daysLeft, emoji: e.emoji ?? (e.kind === "birthday" ? "🎂" : "📅"),
      gift: e.gift, giftTitle: idea?.title ?? "", giftUrl: idea?.url ?? "", giftImageId: idea?.imageKey ? idea.id : "",
    };
  });

  const favIds = [...(await favoritesOf(userId))];
  const favs = favIds.length ? await db.select({ id: c.id, name: c.displayName }).from(c).where(and(inArray(c.id, favIds), isNull(c.deletedAt))) : [];
  favs.sort((a, b) => a.name.localeCompare(b.name, "es"));

  // Felicitación de hoy: cumpleaños (y aniversarios) con el teléfono, correo y chat que se usarían por defecto
  const todays = events.filter((e) => e.daysLeft === 0 && (e.kind === "birthday" || e.kind === "anniversary"));
  const ids = [...new Set(todays.map((e) => e.contactId))];
  const rows = ids.length ? await db.select({ id: c.id, phones: c.phones, emails: c.emails }).from(c).where(inArray(c.id, ids)) : [];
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

  return { generatedAt: new Date().toISOString(), next, favorites: favs.slice(0, 8).map((f) => ({ contactId: f.id, name: f.name })), today };
}
