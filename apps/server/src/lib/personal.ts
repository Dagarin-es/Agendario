import type { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { contactPrefsSchema, tastesSchema, emptyTastes, type Tastes, userPrefsSchema, type ContactPrefs, type Interaction, type InteractionAttachment, type UserPrefs } from "@agendario/shared";
import { db, schema } from "../db/index.js";
import { attachmentsFor } from "./attachments.js";
import { visibleLevel } from "./privacy.js";

const i = schema.interactions;

export function toInteraction(r: typeof i.$inferSelect, attachments: InteractionAttachment[] = []): Interaction {
  return {
    id: r.id,
    contactId: r.contactId,
    kind: r.kind as Interaction["kind"],
    occurredAt: r.occurredAt.toISOString(),
    durationMin: r.durationMin,
    channel: r.channel,
    notes: r.notes,
    projectId: r.projectId ?? null,
    createdAt: r.createdAt.toISOString(),
    attachments,
    privateLevel: r.privateLevel,
  };
}

/** Llamadas y apuntes de un usuario con un contacto (los más recientes primero). */
export async function interactionsOf(userId: string, contactId: string) {
  const rows = await db
    .select()
    .from(i)
    .where(and(eq(i.userId, userId), eq(i.contactId, contactId), visibleLevel(i.privateLevel)))
    .orderBy(desc(i.occurredAt))
    .limit(500);
  const atts = await attachmentsFor(rows.map((r) => r.id));
  return rows.map((r) => toInteraction(r, atts.get(r.id)));
}

export async function contactPrefsOf(userId: string, contactId: string): Promise<ContactPrefs> {
  const [r] = await db
    .select({ prefs: schema.contactPrefs.prefs })
    .from(schema.contactPrefs)
    .where(and(eq(schema.contactPrefs.userId, userId), eq(schema.contactPrefs.contactId, contactId)));
  return contactPrefsSchema.parse(r?.prefs ?? {});
}

export async function userPrefsOf(userId: string): Promise<UserPrefs> {
  const [r] = await db.select({ prefs: schema.userPrefs.prefs }).from(schema.userPrefs).where(eq(schema.userPrefs.userId, userId));
  const parsed = userPrefsSchema.safeParse(r?.prefs ?? {});
  return parsed.success ? parsed.data : userPrefsSchema.parse({});
}

export async function tastesOf(userId: string, contactId: string): Promise<Tastes> {
  const t = schema.contactTastes;
  const [r] = await db.select({ likes: t.likes, dislikes: t.dislikes, notes: t.notes, color: t.color, sizes: t.sizes }).from(t).where(and(eq(t.userId, userId), eq(t.contactId, contactId)));
  return r ?? emptyTastes;
}

export async function saveTastes(userId: string, contactId: string, input: z.infer<typeof tastesSchema>) {
  const t = schema.contactTastes;
  // Lo que no venga (apps anteriores a la 3.4) se queda como estaba
  const before = await tastesOf(userId, contactId);
  const v: Tastes = { likes: input.likes, dislikes: input.dislikes, notes: input.notes, color: input.color ?? before.color, sizes: (input.sizes ?? before.sizes).filter((x) => x.what.trim() || x.size.trim()) };
  if (!v.likes.trim() && !v.dislikes.trim() && !v.notes.trim() && !v.color.trim() && !v.sizes.length) {
    await db.delete(t).where(and(eq(t.userId, userId), eq(t.contactId, contactId)));
    return;
  }
  await db.insert(t).values({ userId, contactId, ...v }).onConflictDoUpdate({ target: [t.userId, t.contactId], set: { ...v, updatedAt: new Date() } });
}
