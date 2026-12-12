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
import { encryptItem, vaultSession, type MoveSrc, type PrivateItem, type PrivateKind } from "./vault";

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

/** Contacto entero: sus datos, fechas, ideas de regalo y apuntes. Las citas, avisos, relaciones, fotos y etiquetas no se pasan. */
export async function moveContactToVault(contactId: string, level: 1 | 2) {
  const c = await api.get<ContactDetail>(`/contacts/${contactId}`);
  const src: MoveSrc = {
    t: "contact",
    input: pick(c as unknown as Obj, keys(contactInputSchema)),
    dates: c.importantDates.map((d) => (dateSrc(d) as { input: Obj }).input),
    ideas: c.giftIdeas.map((g) => (giftSrc(g) as { input: Obj }).input),
    notes: c.interactions.map((n) => (interactionSrc(n) as { input: Obj }).input),
  };
  await moveToVault(null, src, level, async () => {
    await api.del(`/contacts/${contactId}`);
    await api.del(`/trash/${contactId}`); // fuera de la papelera: no queda copia en claro
  }, c.displayName);
}

/** Devuelve a normal un elemento privado que venía de uno que ya existía. */
export async function restoreFromVault(rowId: string, item: PrivateItem) {
  const src = item.src;
  if (!src) throw new Error("Este elemento se creó dentro del espacio privado y no tiene versión normal");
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
}
