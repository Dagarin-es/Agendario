import { and, asc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { Reminder } from "@agendario/shared";
import { db, schema } from "../db/index.js";
import { privateLevel } from "./privacy.js";

const r = schema.reminders;
const c = schema.contacts;
const u = schema.unknownCalls;

/** Últimas cifras del número (sin prefijo de país ni espacios) para emparejar llamadas con contactos. */
export const phoneKey = (n: string) => {
  const d = n.replace(/\D/g, "");
  return d.length > 9 ? d.slice(-9) : d;
};

type Row = typeof r.$inferSelect;
type ContactLite = { id: string; displayName: string; photoKey: string | null; updatedAt: Date };

const lite = (ct: ContactLite) => ({ id: ct.id, displayName: ct.displayName, hasPhoto: !!ct.photoKey, updatedAt: ct.updatedAt.toISOString() });

export function toReminder(x: Row, ct?: ContactLite | null, call?: { id: string; kind: string; occurredAt: Date } | null, others: ContactLite[] = []): Reminder {
  return {
    id: x.id,
    contactId: x.contactId,
    otherContactIds: x.otherContactIds ?? [],
    others: others.map(lite),
    interactionId: x.interactionId ?? null,
    projectId: x.projectId ?? null,
    call: call ? { id: call.id, kind: call.kind, occurredAt: call.occurredAt.toISOString() } : null,
    kind: x.kind as Reminder["kind"],
    text: x.text,
    dueAt: x.dueAt.toISOString(),
    doneAt: x.doneAt?.toISOString() ?? null,
    createdAt: x.createdAt.toISOString(),
    contact: ct ? { id: ct.id, displayName: ct.displayName, hasPhoto: !!ct.photoKey, updatedAt: ct.updatedAt.toISOString() } : null,
    todoist: !!x.todoistId,
    todoistUnlinked: !!x.todoistUnlinked,
  };
}

/** Recordatorios de un usuario (pendientes, o todos), con el contacto. */
export async function remindersOf(userId: string, opts: { contactId?: string; projectId?: string; pendingOnly?: boolean; doneOnly?: boolean } = {}) {
  const conds = [eq(r.userId, userId)];
  if (opts.contactId) conds.push(or(eq(r.contactId, opts.contactId), sql`${opts.contactId}::uuid = ANY(${r.otherContactIds})`)!);
  if (opts.projectId) conds.push(eq(r.projectId, opts.projectId));
  if (opts.pendingOnly) conds.push(isNull(r.doneAt));
  if (opts.doneOnly) conds.push(isNotNull(r.doneAt));
  const all = await db.select().from(r).where(and(...conds)).orderBy(asc(r.dueAt)).limit(1000);
  const ids = [...new Set(all.flatMap((x) => [x.contactId, ...(x.otherContactIds ?? [])]).filter((x): x is string => !!x))];
  // Espacio privado: lo de un contacto o de un apunte privado no se entrega con el espacio cerrado
  const level = privateLevel();
  const contacts = ids.length
    ? await db.select({ id: c.id, displayName: c.displayName, photoKey: c.photoKey, updatedAt: c.updatedAt, lv: c.privateLevel }).from(c).where(inArray(c.id, ids))
    : [];
  const hiddenContact = new Set(contacts.filter((x) => x.lv > level).map((x) => x.id));
  const byId = new Map(contacts.filter((x) => !hiddenContact.has(x.id)).map(({ lv: _lv, ...x }) => [x.id, x]));
  const callIds = [...new Set(all.map((x) => x.interactionId).filter((x): x is string => !!x))];
  const calls = callIds.length ? await db.select({ id: schema.interactions.id, kind: schema.interactions.kind, occurredAt: schema.interactions.occurredAt, lv: schema.interactions.privateLevel }).from(schema.interactions).where(inArray(schema.interactions.id, callIds)) : [];
  const hiddenCall = new Set(calls.filter((x) => x.lv > level).map((x) => x.id));
  const callById = new Map(calls.filter((x) => !hiddenCall.has(x.id)).map((x) => [x.id, x]));
  const rows = all.filter((x) => !(x.contactId && hiddenContact.has(x.contactId)) && !(x.interactionId && hiddenCall.has(x.interactionId)));
  return rows.map((x) => toReminder(x, x.contactId ? byId.get(x.contactId) : null, x.interactionId ? callById.get(x.interactionId) : null, (x.otherContactIds ?? []).map((id) => byId.get(id)).filter((y): y is ContactLite => !!y)));
}

/**
 * Al guardar un contacto con teléfonos: las llamadas de esos números que se apuntaron
 * cuando aún no eran contactos pasan a su ficha (con su nota).
 */
export async function adoptUnknownCalls(userId: string, contactId: string, phones: { value: string }[]) {
  const keys = new Set(phones.map((p) => phoneKey(p.value)).filter((k) => k.length >= 6));
  if (!keys.size) return 0;
  const rows = await db.select().from(u).where(eq(u.userId, userId));
  const mine = rows.filter((x) => keys.has(phoneKey(x.number)));
  for (const x of mine) {
    const inserted = await db
      .insert(schema.interactions)
      .values({
        userId, contactId, kind: x.type === "out" ? "call_out" : "call_in", occurredAt: x.occurredAt,
        durationMin: x.durationSec > 0 ? Math.max(1, Math.round(x.durationSec / 60)) : null,
        channel: x.number, notes: x.notes, externalId: x.externalId,
      })
      .onConflictDoUpdate({ target: [schema.interactions.userId, schema.interactions.externalId], set: { notes: x.notes } })
      .returning({ id: schema.interactions.id });
    // Los adjuntos de esa llamada pasan también a la ficha
    const [ins] = inserted;
    if (ins) {
      await db.update(schema.interactionAttachments).set({ interactionId: ins.id, unknownCallId: null })
        .where(eq(schema.interactionAttachments.unknownCallId, x.id));
    }
    await db.delete(u).where(eq(u.id, x.id));
  }
  return mine.length;
}
