/**
 * Paquete completo de un contacto, para el espacio privado (beta 3.0).
 *
 * «Hacer privado» no puede perder nada: `buildBundle` junta todo lo que cuelga del contacto (fila, fechas, relaciones,
 * ideas y regalos recibidos, apuntes y llamadas, avisos, citas, etiquetas, preferencias, historial…) con los ficheros
 * (foto, portada, imágenes de regalos, adjuntos); la web lo cifra y lo guarda. `purgeForVault` lo borra del todo.
 * `restoreBundle` lo devuelve con **las mismas ids** (así las referencias de otros contactos siguen valiendo).
 *
 * Lo compartido con otras personas (citas, regalos recibidos, avisos) sigue existiendo para ellas: del contacto
 * solo se guarda y se recompone su parte (el vínculo). Lo que es solo suyo se guarda y se devuelve entero.
 * No se guardan los enlaces de sincronización con Gmail, Fastmail o CardDAV: al volver, se sincroniza como nuevo.
 */
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { getTableColumns, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { config } from "../config.js";
import { db, schema as s } from "../db/index.js";
import { attachmentsDir } from "./attachments.js";

type Row = Record<string, unknown>;
type Files = Record<string, string>; // nombre de fichero → base64

export interface ContactBundle {
  v: 1;
  contactId: string;
  at: string;
  /** Filas por tabla (JSON; las fechas viajan como texto ISO) */
  rows: Record<string, Row[]>;
  /** Ficheros: foto/portada/imágenes (carpeta photos) y adjuntos (carpeta attachments) */
  photos: Files;
  attachments: Files;
  /** Cosas de otras filas que había que tocar y se recomponen al volver */
  links: {
    orgLinkedBy: string[];
    guestIds: string[];
    giftPrimary: string[];
    remindersReassigned: { id: string; others: string[] }[];
    remindersWasOther: string[];
    personalEvents: string[];
  };
  /** Recuento para mostrar a la persona (no hace falta para volver) */
  counts: Record<string, number>;
}

const photosDir = () => join(config.dataDir, "photos");

/** Todos los ficheros de una foto (todas las medidas) tienen su clave al principio del nombre. */
async function readPhotoFiles(key: string, into: Files) {
  const names = await readdir(photosDir()).catch(() => [] as string[]);
  for (const n of names) {
    if (n === key || n.startsWith(`${key}.`) || n.startsWith(`${key}_`)) into[n] = (await readFile(join(photosDir(), n))).toString("base64");
  }
}
async function readAttachmentFiles(fileKey: string, into: Files) {
  const names = await readdir(attachmentsDir()).catch(() => [] as string[]);
  for (const n of names) {
    if (n === fileKey || n.startsWith(`${fileKey}.`) || n.startsWith(`${fileKey}_`)) into[n] = (await readFile(join(attachmentsDir(), n))).toString("base64");
  }
}

async function removePhotoFiles(key: string) {
  const names = await readdir(photosDir()).catch(() => [] as string[]);
  for (const n of names) if (n === key || n.startsWith(`${key}.`) || n.startsWith(`${key}_`)) await rm(join(photosDir(), n), { force: true });
}
async function removeAttachmentFiles(fileKey: string) {
  const names = await readdir(attachmentsDir()).catch(() => [] as string[]);
  for (const n of names) if (n === fileKey || n.startsWith(`${fileKey}.`) || n.startsWith(`${fileKey}_`)) await rm(join(attachmentsDir(), n), { force: true });
}

// ---------- Tablas que cuelgan del contacto con una columna `contactId` ----------
type Simple = { name: string; table: PgTable; col: SQL | any };
const SIMPLE: Simple[] = [
  { name: "important_dates", table: s.importantDates, col: s.importantDates.contactId },
  { name: "gift_ideas", table: s.giftIdeas, col: s.giftIdeas.contactId },
  { name: "contact_tags", table: s.contactTags, col: s.contactTags.contactId },
  { name: "contact_item_tags", table: s.contactItemTags, col: s.contactItemTags.contactId },
  { name: "contact_history", table: s.contactHistory, col: s.contactHistory.contactId },
  { name: "interactions", table: s.interactions, col: s.interactions.contactId },
  { name: "contact_prefs", table: s.contactPrefs, col: s.contactPrefs.contactId },
  { name: "contact_favorites", table: s.contactFavorites, col: s.contactFavorites.contactId },
  { name: "contact_tastes", table: s.contactTastes, col: s.contactTastes.contactId },
  { name: "project_contacts", table: s.projectContacts, col: s.projectContacts.contactId },
];

const iso = (v: unknown): unknown => (v instanceof Date ? v.toISOString() : v);
/** Una fila lista para JSON (las fechas ya van en texto por JSON.stringify; aquí solo se copia) */
const plain = (r: Row): Row => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, iso(v)]));

/** Convierte de nuevo en `Date` lo que la columna espera como fecha (las columnas `date` van como texto). */
function revive(table: PgTable, row: Row): Row {
  const cols = getTableColumns(table) as Record<string, { dataType: string; columnType: string }>;
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) {
    const c = cols[k];
    out[k] = c && c.dataType === "date" && c.columnType !== "PgDateString" && typeof v === "string" ? new Date(v) : v;
  }
  return out;
}
async function insertRows(table: PgTable, rows: Row[]) {
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200).map((r) => revive(table, r));
    if (chunk.length) await db.insert(table).values(chunk as never).onConflictDoNothing();
  }
}

/** Reúne todo lo del contacto. No cambia nada en el servidor. */
export async function buildBundle(userId: string, id: string): Promise<ContactBundle> {
  const [contact] = await db.select().from(s.contacts).where(and(eq(s.contacts.id, id), eq(s.contacts.ownerId, userId)));
  if (!contact) throw new Error("Contacto no encontrado");
  const rows: Record<string, Row[]> = { contacts: [plain(contact as Row)] };
  const photos: Files = {};
  const attachments: Files = {};
  const counts: Record<string, number> = {};

  for (const t of SIMPLE) {
    const r = (await db.select().from(t.table).where(eq(t.col, id))) as Row[];
    rows[t.name] = r.map(plain);
    counts[t.name] = r.length;
  }

  // Relaciones en los dos sentidos
  const rel = await db.select().from(s.relationships).where(or(eq(s.relationships.contactId, id), eq(s.relationships.relatedContactId, id)));
  rows.relationships = rel.map((r) => plain(r as Row));
  counts.relationships = rel.length;

  // Apuntes y llamadas: adjuntos
  const inter = rows.interactions!.map((r) => r.id as string);
  const att: Row[] = [];
  if (inter.length) att.push(...((await db.select().from(s.interactionAttachments).where(inArray(s.interactionAttachments.interactionId, inter))) as Row[]));

  // Regalos recibidos: los suyos (solo de él) enteros; los compartidos, solo el vínculo
  const giftLinks = await db.select().from(s.giftReceivedContacts).where(eq(s.giftReceivedContacts.contactId, id));
  rows.gift_received_contacts = giftLinks.map((r) => plain(r as Row));
  const giftIds = giftLinks.map((g) => g.giftId);
  rows.gifts_received = [];
  const giftPrimary: string[] = [];
  if (giftIds.length) {
    const all = await db.select().from(s.giftReceivedContacts).where(inArray(s.giftReceivedContacts.giftId, giftIds));
    const gifts = await db.select().from(s.giftsReceived).where(inArray(s.giftsReceived.id, giftIds));
    for (const g of gifts) {
      const others = all.filter((a) => a.giftId === g.id && a.contactId !== id).length;
      if (g.contactId === id) giftPrimary.push(g.id);
      if (others === 0) rows.gifts_received.push(plain(g as Row));
    }
  }
  counts.gifts_received = giftLinks.length;

  // Enlaces con Gmail y con Fastmail/CardDAV: no se avisa a nadie; se recuerdan para retomarlos al volver
  rows.gmail_links = ((await db.select().from(s.gmailLinks).where(eq(s.gmailLinks.contactId, id))) as Row[]).map(plain);
  rows.sync_links = ((await db.select().from(s.syncLinks).where(eq(s.syncLinks.contactId, id))) as Row[]).map(plain);

  // Citas: las que son solo suyas, enteras (con adjuntos); las compartidas, solo el vínculo
  const apLinks = await db.select().from(s.appointmentContacts).where(eq(s.appointmentContacts.contactId, id));
  rows.appointment_contacts = apLinks.map((r) => plain(r as Row));
  rows.appointments = [];
  const soleAppointments: string[] = [];
  if (apLinks.length) {
    const apIds = apLinks.map((a) => a.appointmentId);
    const all = await db.select().from(s.appointmentContacts).where(inArray(s.appointmentContacts.appointmentId, apIds));
    const aps = await db.select().from(s.appointments).where(inArray(s.appointments.id, apIds));
    for (const a of aps) {
      if (all.filter((x) => x.appointmentId === a.id && x.contactId !== id).length === 0) {
        rows.appointments.push(plain(a as Row));
        soleAppointments.push(a.id);
      }
    }
    if (soleAppointments.length) att.push(...((await db.select().from(s.interactionAttachments).where(inArray(s.interactionAttachments.appointmentId, soleAppointments))) as Row[]));
  }
  counts.appointments = apLinks.length;
  rows.interaction_attachments = att.map(plain);
  counts.attachments = att.length;
  for (const a of att) await readAttachmentFiles(String(a.fileKey), attachments);

  // Avisos: los suyos y los que comparte con otros
  const mine = await db.select().from(s.reminders).where(eq(s.reminders.contactId, id));
  const asOther = await db.select().from(s.reminders).where(sql`${id}::uuid = ANY(${s.reminders.otherContactIds})`);
  rows.reminders = mine.map((r) => plain(r as Row));
  counts.reminders = mine.length + asOther.length;

  // Efemérides y otras filas que lo nombran dentro de una lista
  const pe = await db.select({ id: s.personalEvents.id, contactIds: s.personalEvents.contactIds }).from(s.personalEvents).where(eq(s.personalEvents.userId, userId));
  const personalEvents = pe.filter((p) => (p.contactIds ?? []).includes(id)).map((p) => p.id);

  const orgLinkedBy = (await db.select({ id: s.contacts.id }).from(s.contacts).where(eq(s.contacts.organizationContactId, id))).map((x) => x.id);
  const guestIds = (await db.select({ id: s.wishGuests.id }).from(s.wishGuests).where(eq(s.wishGuests.contactId, id))).map((x) => x.id);

  // Ficheros: foto, portada e imágenes de ideas y regalos
  const keys = new Set<string>();
  if (contact.photoKey) keys.add(contact.photoKey);
  if (contact.coverKey) keys.add(contact.coverKey);
  for (const g of rows.gift_ideas!) if (g.imageKey) keys.add(String(g.imageKey));
  for (const g of rows.gifts_received!) if (g.imageKey) keys.add(String(g.imageKey));
  for (const k of keys) await readPhotoFiles(k, photos);
  counts.files = Object.keys(photos).length + Object.keys(attachments).length;

  return {
    v: 1,
    contactId: id,
    at: new Date().toISOString(),
    rows,
    photos,
    attachments,
    links: {
      orgLinkedBy,
      guestIds,
      giftPrimary,
      remindersReassigned: mine.filter((r) => r.otherContactIds.length > 0).map((r) => ({ id: r.id, others: r.otherContactIds })),
      remindersWasOther: asOther.map((r) => r.id),
      personalEvents,
    },
    counts,
  };
}

/**
 * Borra del todo el contacto y todo lo suyo (sin papelera): quita sus nombres de lo compartido, borra las citas que
 * eran solo suyas (también en el calendario), la fila (con todo lo que cuelga en cascada) y los ficheros.
 * Solo debe llamarse después de que la web haya guardado el paquete cifrado.
 */
export async function purgeForVault(userId: string, id: string) {
  const [contact] = await db.select().from(s.contacts).where(and(eq(s.contacts.id, id), eq(s.contacts.ownerId, userId)));
  if (!contact) throw new Error("Contacto no encontrado");
  const bundle = await buildBundle(userId, id); // para saber qué ficheros y qué compartido hay

  // Avisos: el que tiene a otros se queda con ellos; el resto, solo se le quita a él
  for (const r of bundle.links.remindersReassigned) {
    await db.update(s.reminders).set({ contactId: r.others[0]!, otherContactIds: r.others.slice(1) }).where(eq(s.reminders.id, r.id));
  }
  for (const rid of bundle.links.remindersWasOther) {
    await db.update(s.reminders).set({ otherContactIds: sql`array_remove(${s.reminders.otherContactIds}, ${id}::uuid)` }).where(eq(s.reminders.id, rid));
  }
  for (const pid of bundle.links.personalEvents) {
    await db.update(s.personalEvents).set({ contactIds: sql`COALESCE((SELECT jsonb_agg(x) FROM jsonb_array_elements(${s.personalEvents.contactIds}) x WHERE x <> to_jsonb(${id}::text)), '[]'::jsonb)` }).where(eq(s.personalEvents.id, pid));
  }
  // Citas solo suyas: se borran SOLO en Agendario (el evento del calendario externo no se toca)
  const soleIds = bundle.rows.appointments!.map((a) => String(a.id));
  if (soleIds.length) await db.delete(s.appointments).where(inArray(s.appointments.id, soleIds));
  // Gmail: se olvida el enlace (la copia en Google se queda como está)
  await db.delete(s.gmailLinks).where(eq(s.gmailLinks.contactId, id));
  // Fastmail/CardDAV: las fichas se ignoran mientras sea privado, para que no se vuelvan a traer
  const ignores = bundle.rows.sync_links!.map((l) => ({ accountId: String(l.accountId), href: String(l.href) }));
  if (ignores.length) await db.insert(s.syncIgnored).values(ignores).onConflictDoNothing();

  const keys = new Set<string>();
  for (const f of Object.keys(bundle.photos)) keys.add(f.replace(/(_thumb|_orig)?\.(jpg|png)$/, ""));
  const fileKeys = bundle.rows.interaction_attachments!.map((a) => String(a.fileKey));

  await db.delete(s.contacts).where(and(eq(s.contacts.id, id), eq(s.contacts.ownerId, userId)));
  for (const k of keys) await removePhotoFiles(k);
  for (const k of fileKeys) await removeAttachmentFiles(k);
}

/**
 * Devuelve el contacto con todo lo suyo y las mismas ids. Lo que ya no se puede recomponer (una relación con un
 * contacto que ya no existe, una cita compartida que se borró…) se cuenta en `skipped`.
 */
export async function restoreBundle(userId: string, b: ContactBundle): Promise<{ restored: number; skipped: string[] }> {
  if (b?.v !== 1) throw new Error("Paquete no válido");
  const id = b.contactId;
  const skipped: string[] = [];
  const [exists] = await db.select({ id: s.contacts.id }).from(s.contacts).where(eq(s.contacts.id, id));
  if (exists) throw new Error("Ese contacto ya existe");
  const mine = (b.rows.contacts ?? [])[0];
  if (!mine || mine.ownerId !== userId) throw new Error("El paquete no es de este usuario");

  // Ficheros
  await mkdir(photosDir(), { recursive: true });
  await mkdir(attachmentsDir(), { recursive: true });
  for (const [name, data] of Object.entries(b.photos ?? {})) await writeFile(join(photosDir(), basename(name)), Buffer.from(data, "base64"));
  for (const [name, data] of Object.entries(b.attachments ?? {})) await writeFile(join(attachmentsDir(), basename(name)), Buffer.from(data, "base64"));

  // La empresa enlazada puede haber desaparecido
  const row = { ...mine, deletedAt: null } as Row;
  if (row.organizationContactId) {
    const [org] = await db.select({ id: s.contacts.id }).from(s.contacts).where(eq(s.contacts.id, String(row.organizationContactId)));
    if (!org) row.organizationContactId = null;
  }
  await insertRows(s.contacts, [row]);

  const existing = async (ids: string[]) => new Set((ids.length ? await db.select({ id: s.contacts.id }).from(s.contacts).where(and(inArray(s.contacts.id, ids), eq(s.contacts.ownerId, userId))) : []).map((x) => x.id));

  for (const t of SIMPLE) {
    if (t.name === "project_contacts") {
      const projIds = (b.rows.project_contacts ?? []).map((r) => String(r.projectId));
      const have = new Set((projIds.length ? await db.select({ id: s.projects.id }).from(s.projects).where(inArray(s.projects.id, projIds)) : []).map((x) => x.id));
      const keep = (b.rows.project_contacts ?? []).filter((r) => have.has(String(r.projectId)));
      if (keep.length < projIds.length) skipped.push("proyectos que ya no existen");
      await insertRows(t.table, keep);
      continue;
    }
    // Las etiquetas pueden haberse borrado mientras tanto
    if (t.name === "contact_tags" || t.name === "contact_item_tags") {
      const tagIds = (b.rows[t.name] ?? []).map((r) => String(r.tagId));
      const have = new Set((tagIds.length ? await db.select({ id: s.tags.id }).from(s.tags).where(inArray(s.tags.id, tagIds)) : []).map((x) => x.id));
      const keep = (b.rows[t.name] ?? []).filter((r) => have.has(String(r.tagId)));
      if (keep.length < tagIds.length) skipped.push("etiquetas que ya no existen");
      await insertRows(t.table, keep);
      continue;
    }
    await insertRows(t.table, b.rows[t.name] ?? []);
  }

  // Relaciones: solo con contactos que existan
  const relRows = b.rows.relationships ?? [];
  const others = await existing([...new Set(relRows.flatMap((r) => [String(r.contactId), String(r.relatedContactId)]).filter((x) => x !== id))]);
  const relKeep = relRows.filter((r) => [String(r.contactId), String(r.relatedContactId)].every((x) => x === id || others.has(x)));
  if (relKeep.length < relRows.length) skipped.push(`${relRows.length - relKeep.length} relación(es) con contactos que ya no existen`);
  await insertRows(s.relationships, relKeep);

  // Adjuntos de apuntes (los de citas, después de recrear la cita)
  const att = b.rows.interaction_attachments ?? [];
  await insertRows(s.interactionAttachments, att.filter((a) => a.interactionId));

  // Regalos recibidos: los enteros primero; los compartidos solo si el regalo sigue existiendo
  await insertRows(s.giftsReceived, b.rows.gifts_received ?? []);
  const links = b.rows.gift_received_contacts ?? [];
  const giftIds = links.map((l) => String(l.giftId));
  const haveGift = new Set((giftIds.length ? await db.select({ id: s.giftsReceived.id }).from(s.giftsReceived).where(inArray(s.giftsReceived.id, giftIds)) : []).map((x) => x.id));
  await insertRows(s.giftReceivedContacts, links.filter((l) => haveGift.has(String(l.giftId))));
  if (links.length > haveGift.size) skipped.push("regalos recibidos compartidos que ya no existen");
  if (b.links.giftPrimary.length) await db.update(s.giftsReceived).set({ contactId: id }).where(inArray(s.giftsReceived.id, b.links.giftPrimary));

  // Citas: enteras las suyas; las compartidas, solo se vuelve a enlazar si la cita sigue
  await insertRows(s.appointments, b.rows.appointments ?? []);
  await insertRows(s.interactionAttachments, att.filter((a) => a.appointmentId));
  const apl = b.rows.appointment_contacts ?? [];
  const apIds = apl.map((l) => String(l.appointmentId));
  const haveAp = new Set((apIds.length ? await db.select({ id: s.appointments.id }).from(s.appointments).where(inArray(s.appointments.id, apIds)) : []).map((x) => x.id));
  await insertRows(s.appointmentContacts, apl.filter((l) => haveAp.has(String(l.appointmentId))));
  if (apl.length > haveAp.size) skipped.push("citas compartidas que ya no existen");

  // Avisos: se vuelven a poner los suyos y se recompone lo compartido; Todoist se enlaza de nuevo por su cuenta
  const rem = (b.rows.reminders ?? []).filter((r) => !b.links.remindersReassigned.some((x) => x.id === r.id));
  await insertRows(s.reminders, rem);
  for (const r of b.links.remindersReassigned) await db.update(s.reminders).set({ contactId: id, otherContactIds: r.others }).where(eq(s.reminders.id, r.id));
  for (const rid of b.links.remindersWasOther) await db.update(s.reminders).set({ otherContactIds: sql`array_append(${s.reminders.otherContactIds}, ${id}::uuid)` }).where(and(eq(s.reminders.id, rid), sql`NOT (${id}::uuid = ANY(${s.reminders.otherContactIds}))`));
  for (const pid of b.links.personalEvents) {
    await db.update(s.personalEvents).set({ contactIds: sql`${s.personalEvents.contactIds} || to_jsonb(${id}::text)` }).where(and(eq(s.personalEvents.id, pid), sql`NOT (${s.personalEvents.contactIds} @> to_jsonb(${id}::text))`));
  }
  // Otros contactos que lo tenían de empresa, e invitados de listas de deseos
  if (b.links.orgLinkedBy.length) await db.update(s.contacts).set({ organizationContactId: id }).where(and(inArray(s.contacts.id, b.links.orgLinkedBy), sql`${s.contacts.organizationContactId} IS NULL`));
  if (b.links.guestIds.length) await db.update(s.wishGuests).set({ contactId: id }).where(inArray(s.wishGuests.id, b.links.guestIds));

  // Enlaces con Gmail y Fastmail/CardDAV: se retoman (sin duplicar) y se dejan de ignorar las fichas
  const gl = b.rows.gmail_links ?? [];
  await insertRows(s.gmailLinks, gl.filter((l) => l.userId === userId));
  const sl = b.rows.sync_links ?? [];
  const accIds = [...new Set(sl.map((l) => String(l.accountId)))];
  const haveAcc = new Set((accIds.length ? await db.select({ id: s.syncAccounts.id }).from(s.syncAccounts).where(inArray(s.syncAccounts.id, accIds)) : []).map((x) => x.id));
  const slKeep = sl.filter((l) => haveAcc.has(String(l.accountId)));
  await insertRows(s.syncLinks, slKeep);
  for (const l of sl) await db.delete(s.syncIgnored).where(and(eq(s.syncIgnored.accountId, String(l.accountId)), eq(s.syncIgnored.href, String(l.href))));

  return { restored: Object.values(b.rows).reduce((n, r) => n + r.length, 0), skipped };
}
