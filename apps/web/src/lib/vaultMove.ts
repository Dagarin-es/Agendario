/**
 * Pasar elementos que ya existen al espacio privado (y devolverlos a normal).
 * Se hace con las mismas rutas de siempre: primero se guarda cifrado, y solo si eso sale bien se borra el original
 * (así una avería a mitad no pierde nada). Las fotos y los adjuntos no se pasan.
 */
import {
  appointmentInputSchema, contactInputSchema, giftIdeaInputSchema, importantDateInputSchema, interactionInputSchema,
  type ContactDetail,
} from "@agendario/shared";
import { api } from "./api";
import { decryptBlob, encryptBlob, encryptItem, vaultSession, type MoveSrc, type PrivateItem, type PrivateKind } from "./vault";

type Obj = Record<string, unknown>;
const keys = (s: { shape: Obj }) => Object.keys(s.shape);
const pick = (o: Obj, ks: string[]): Obj => Object.fromEntries(ks.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));

export const interactionSrc = (it: object): MoveSrc => ({ t: "interaction", input: pick(it as Obj, keys(interactionInputSchema)) });
export const giftSrc = (it: object): MoveSrc => ({ t: "gift", input: pick(it as Obj, keys(giftIdeaInputSchema)) });
export const dateSrc = (it: object): MoveSrc => ({ t: "date", input: pick(it as Obj, keys(importantDateInputSchema)) });
export function appointmentSrc(a: object): MoveSrc {
  const o = a as Obj;
  const input = pick(o, keys(appointmentInputSchema));
  const contacts = o.contacts as { id: string }[] | undefined;
  input.contactIds = contacts?.map((c) => c.id) ?? (o.contactIds as string[] | undefined) ?? [];
  const cal = o.calendar as Obj | null | undefined;
  input.calendar = cal && cal.accountId && cal.url ? { accountId: cal.accountId, url: cal.url, name: cal.name ?? "" } : null;
  return { t: "appointment", input };
}

const day = (s: unknown) => (typeof s === "string" ? s.slice(0, 10) : undefined);
const str = (v: unknown) => (typeof v === "string" ? v : "");

export function describeSrc(src: MoveSrc, name = ""): { kind: PrivateKind; title: string; text: string; date?: string } {
  const i = src.t === "contact" ? src.input : src.input;
  switch (src.t) {
    case "interaction": {
      const notes = str(i.notes);
      const call = str(i.kind).startsWith("call");
      return { kind: "nota", title: notes.split("\n")[0]?.slice(0, 80) || (call ? "Llamada" : "Apunte"), text: notes, date: day(i.occurredAt) };
    }
    case "gift": return { kind: "regalo", title: str(i.title), text: [str(i.notes), str(i.url)].filter(Boolean).join("\n") };
    case "appointment": return { kind: "cita", title: str(i.title), text: [str(i.locationText), str(i.notes)].filter(Boolean).join("\n"), date: day(i.startsAt) };
    case "date": return { kind: "fecha", title: str(i.label), text: "", date: str(i.date) };
    case "contact": return { kind: "contacto", title: name || str(i.displayName), text: str(i.organization) };
  }
}

/** Guarda un elemento nuevo directamente cifrado (no existe en claro en ningún momento). */
export async function storePrivate(contact: string | null, src: MoveSrc, level: 1 | 2) {
  return store(contact, src, level);
}

async function store(contact: string | null, src: MoveSrc, level: 1 | 2, name?: string) {
  const s = vaultSession()?.opened;
  if (!s) throw new Error("Vuelve a entrar en el espacio privado");
  const d = describeSrc(src, name);
  const item: PrivateItem = { v: 1, contact, kind: d.kind, title: d.title, text: d.text, date: d.date, level, at: new Date().toISOString(), src };
  const { id } = await api.post<{ id: string }>("/vault/items", { blob: await encryptItem(s, item) });
  return id;
}

/** Guarda cifrado y, si sale bien, borra el original con `remove`. Si el borrado falla, deshace. */
export async function moveToVault(contact: string | null, src: MoveSrc, level: 1 | 2, remove: () => Promise<unknown>, name?: string) {
  const id = await store(contact, src, level, name);
  try {
    await remove();
  } catch (e) {
    await api.del(`/vault/items/${id}`).catch(() => undefined);
    throw e;
  }
}

export type ContactBundleInfo = { counts: Record<string, number> };

/** Lo que tiene el contacto (sin cambiar nada), para decírselo a la persona antes de confirmar. */
export const bundleOf = (contactId: string) => api.get<ContactBundleInfo & Record<string, unknown>>(`/contacts/${contactId}/vault-bundle`);

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** «3 fechas, 2 ideas de regalo, 1 foto…» a partir de los recuentos del paquete */
export function describeCounts(b: ContactBundleInfo & Record<string, unknown>): string {
  const c = b.counts;
  const photos = Object.keys((b.photos as Record<string, string>) ?? {}).filter((n) => !/(_thumb|_orig)\./.test(n)).length;
  const parts = [
    c.important_dates && plural(c.important_dates, "fecha importante", "fechas importantes"),
    c.gift_ideas && plural(c.gift_ideas, "idea de regalo", "ideas de regalo"),
    c.gifts_received && plural(c.gifts_received, "regalo recibido", "regalos recibidos"),
    c.interactions && plural(c.interactions, "llamada o apunte", "llamadas y apuntes"),
    c.appointments && plural(c.appointments, "cita", "citas"),
    c.reminders && plural(c.reminders, "aviso", "avisos"),
    c.relationships && plural(c.relationships, "relación", "relaciones"),
    c.contact_tags && plural(c.contact_tags, "etiqueta", "etiquetas"),
    c.contact_history && plural(c.contact_history, "entrada del historial", "entradas del historial"),
    photos && plural(photos, "foto o imagen", "fotos o imágenes"),
    c.attachments && plural(c.attachments, "archivo adjunto", "archivos adjuntos"),
  ].filter(Boolean);
  return parts.length ? parts.join(", ") : "solo los datos del contacto";
}

/**
 * Contacto entero, sin perder nada: el servidor reúne toda su ficha (fechas, regalos, apuntes, citas, avisos, relaciones,
 * etiquetas, historial, fotos y adjuntos), la web la cifra y la guarda, y solo después se borra del todo del servidor.
 */
export async function moveContactToVault(contactId: string, level: 1 | 2, known?: ContactBundleInfo & Record<string, unknown>) {
  const s = vaultSession()?.opened;
  if (!s) throw new Error("Vuelve a entrar en el espacio privado");
  const c = await api.get<ContactDetail>(`/contacts/${contactId}`);
  const bundle = known ?? (await bundleOf(contactId));
  const { id: blobId } = await api.post<{ id: string }>("/vault/blobs", { data: await encryptBlob(s, level, JSON.stringify(bundle)) });
  const src: MoveSrc = {
    t: "contact",
    input: pick(c as unknown as Obj, keys(contactInputSchema)),
    dates: c.importantDates.map((d) => (dateSrc(d) as { input: Obj }).input),
    ideas: c.giftIdeas.map((g) => (giftSrc(g) as { input: Obj }).input),
    notes: c.interactions.map((n) => (interactionSrc(n) as { input: Obj }).input),
    blobId,
    counts: bundle.counts,
  };
  let itemId: string;
  try {
    itemId = await store(null, src, level, c.displayName);
  } catch (e) {
    await api.del(`/vault/blobs/${blobId}`).catch(() => undefined);
    throw e;
  }
  try {
    return await api.post<{ ok: boolean; syncFailed: string[] }>(`/contacts/${contactId}/vault-purge`, {});
  } catch (e) {
    await api.del(`/vault/items/${itemId}`).catch(() => undefined);
    await api.del(`/vault/blobs/${blobId}`).catch(() => undefined);
    throw e;
  }
}

/** Devuelve a normal un elemento privado que venía de uno que ya existía. */
export async function restoreFromVault(rowId: string, item: PrivateItem) {
  const src = item.src;
  if (!src) throw new Error("Este elemento se creó dentro del espacio privado y no tiene versión normal");
  if (src.t === "contact" && src.blobId) {
    // Ficha completa: vuelve con las mismas ids, fotos, citas, avisos e historial
    const s2 = vaultSession()?.opened;
    if (!s2) throw new Error("Vuelve a entrar en el espacio privado");
    const { data } = await api.get<{ data: string }>(`/vault/blobs/${src.blobId}`);
    const text = await decryptBlob(s2, data);
    if (!text) throw new Error("No se ha podido descifrar la ficha (¿clave de otro nivel?)");
    const res = await api.post<{ restored: number; skipped: string[] }>("/contacts/vault-restore", { bundle: JSON.parse(text) });
    await api.del(`/vault/items/${rowId}`);
    await api.del(`/vault/blobs/${src.blobId}`).catch(() => undefined);
    return res.skipped;
  }
  if (src.t === "contact") {
    const created = await api.post<{ id: string }>("/contacts", src.input);
    for (const d of src.dates) await api.post(`/contacts/${created.id}/dates`, d);
    for (const g of src.ideas) await api.post(`/contacts/${created.id}/gift-ideas`, g);
    for (const n of src.notes) await api.post(`/contacts/${created.id}/interactions`, n);
  } else if (src.t === "appointment") {
    await api.post("/appointments", src.input);
  } else {
    if (!item.contact) throw new Error("Falta el contacto de este elemento");
    const path = { interaction: "interactions", gift: "gift-ideas", date: "dates" }[src.t];
    await api.post(`/contacts/${item.contact}/${path}`, src.input);
  }
  await api.del(`/vault/items/${rowId}`);
  return [] as string[];
}
