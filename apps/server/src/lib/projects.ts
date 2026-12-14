import { and, asc, count, desc, eq, inArray, isNull, max, sql } from "drizzle-orm";
import { visibleLevel } from "./privacy.js";
import { HTTPException } from "hono/http-exception";
import type { Project, ProjectDetail, ProjectNote, ProjectPerson, RecentNote } from "@agendario/shared";
import { db, schema } from "../db/index.js";
import { canReadSql } from "./access.js";
import { toAppointments } from "./appointments.js";
import { attachmentsFor } from "./attachments.js";
import { toInteraction } from "./personal.js";
import { remindersOf } from "./reminders.js";

/** Proyectos: bitácora personal donde se juntan citas, llamadas, apuntes y notas sueltas. */

const p = schema.projects;
const pc = schema.projectContacts;
const pn = schema.projectNotes;
const c = schema.contacts;
const i = schema.interactions;
const a = schema.appointments;
const r = schema.reminders;

type Row = typeof p.$inferSelect;

export async function projectRow(userId: string, id: string): Promise<Row> {
  const [row] = await db.select().from(p).where(and(eq(p.id, id), eq(p.userId, userId)));
  if (!row) throw new HTTPException(404, { message: "Proyecto no encontrado" });
  return row;
}

/** Para enlazar una cita, llamada o aviso: el proyecto tiene que ser del usuario. */
export async function checkProject(userId: string, projectId: string | null | undefined) {
  if (projectId) await projectRow(userId, projectId);
}

export async function addParticipants(userId: string, projectId: string, contactIds: string[]) {
  const ids = [...new Set(contactIds)];
  if (!ids.length) return;
  const ok = await db.select({ id: c.id }).from(c).where(and(inArray(c.id, ids), canReadSql(userId), isNull(c.deletedAt)));
  if (ok.length !== ids.length) throw new HTTPException(404, { message: "Alguno de los contactos no existe" });
  await db.insert(pc).values(ids.map((contactId) => ({ projectId, contactId }))).onConflictDoNothing();
}

export const toNote = (x: typeof pn.$inferSelect): ProjectNote => ({
  id: x.id, text: x.text, occurredAt: x.occurredAt.toISOString(), createdAt: x.createdAt.toISOString(),
});

/** Añade a cada proyecto sus participantes y el resumen de su bitácora. */
async function toProjects(userId: string, rows: Row[]): Promise<Project[]> {
  if (!rows.length) return [];
  const ids = rows.map((x) => x.id);
  const now = new Date().toISOString();
  const [links, calls, appts, notes, pending] = await Promise.all([
    db.select({ projectId: pc.projectId, id: c.id, displayName: c.displayName, photoKey: c.photoKey, updatedAt: c.updatedAt })
      .from(pc).innerJoin(c, eq(c.id, pc.contactId))
      .where(and(inArray(pc.projectId, ids), isNull(c.deletedAt), visibleLevel(c.privateLevel))).orderBy(asc(c.displayName)),
    db.select({ id: i.projectId, n: count(), last: max(i.occurredAt) }).from(i)
      .innerJoin(c, eq(c.id, i.contactId))
      .where(and(eq(i.userId, userId), inArray(i.projectId, ids), isNull(c.deletedAt), visibleLevel(c.privateLevel), visibleLevel(i.privateLevel))).groupBy(i.projectId),
    // Las citas futuras cuentan, pero «lo último» es lo que ya ha pasado
    db.select({ id: a.projectId, n: count(), last: sql<string | null>`max(${a.startsAt}) FILTER (WHERE ${a.startsAt} <= ${now}::timestamptz)` }).from(a)
      .where(and(eq(a.userId, userId), inArray(a.projectId, ids), isNull(a.deletedAt), visibleLevel(a.privateLevel))).groupBy(a.projectId),
    db.select({ id: pn.projectId, n: count(), last: max(pn.occurredAt) }).from(pn).where(inArray(pn.projectId, ids)).groupBy(pn.projectId),
    db.select({ id: r.projectId, n: count() }).from(r).where(and(eq(r.userId, userId), inArray(r.projectId, ids), isNull(r.doneAt))).groupBy(r.projectId),
  ]);
  return rows.map((x) => {
    const stats = [calls, appts, notes].map((g) => g.find((v) => v.id === x.id)).filter((v) => !!v);
    const lasts = stats.map((v) => (v.last ? new Date(v.last).getTime() : 0)).filter(Boolean);
    return {
      id: x.id, name: x.name, description: x.description, color: x.color as Project["color"], emoji: x.emoji || null,
      closedAt: x.closedAt?.toISOString() ?? null, createdAt: x.createdAt.toISOString(),
      participants: links.filter((l) => l.projectId === x.id).map((l): ProjectPerson => ({ id: l.id, displayName: l.displayName, hasPhoto: !!l.photoKey, updatedAt: l.updatedAt.toISOString() })),
      entries: stats.reduce((n, v) => n + Number(v.n), 0),
      lastAt: lasts.length ? new Date(Math.max(...lasts)).toISOString() : null,
      pending: Number(pending.find((v) => v.id === x.id)?.n ?? 0),
    };
  });
}

/** Primero los abiertos, y dentro de ellos los de actividad más reciente. */
export async function listProjects(userId: string): Promise<Project[]> {
  const rows = await db.select().from(p).where(eq(p.userId, userId)).orderBy(desc(p.createdAt)).limit(500);
  const list = await toProjects(userId, rows);
  const when = (x: Project) => x.lastAt ?? x.createdAt;
  return list.sort((x, y) => Number(!!x.closedAt) - Number(!!y.closedAt) || when(y).localeCompare(when(x)));
}

export async function projectDetail(userId: string, id: string): Promise<ProjectDetail> {
  const row = await projectRow(userId, id);
  const [base] = await toProjects(userId, [row]);
  const [notes, calls, appts, reminders] = await Promise.all([
    db.select().from(pn).where(eq(pn.projectId, id)).orderBy(desc(pn.occurredAt)).limit(2000),
    db.select({ it: i, name: c.displayName, photo: c.photoKey, updatedAt: c.updatedAt }).from(i)
      .innerJoin(c, eq(c.id, i.contactId))
      .where(and(eq(i.userId, userId), eq(i.projectId, id), isNull(c.deletedAt), visibleLevel(c.privateLevel), visibleLevel(i.privateLevel))).orderBy(desc(i.occurredAt)).limit(2000),
    db.select().from(a).where(and(eq(a.userId, userId), eq(a.projectId, id), isNull(a.deletedAt), visibleLevel(a.privateLevel))).orderBy(desc(a.startsAt)).limit(1000),
    remindersOf(userId, { projectId: id }),
  ]);
  const atts = await attachmentsFor(calls.map((x) => x.it.id));
  return {
    ...base!,
    notes: notes.map(toNote),
    interactions: calls.map((x): RecentNote => ({
      ...toInteraction(x.it, atts.get(x.it.id)), contactName: x.name, contactHasPhoto: !!x.photo, contactUpdatedAt: x.updatedAt.toISOString(),
    })),
    appointments: await toAppointments(appts),
    reminders,
  };
}
