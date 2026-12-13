/**
 * Contacto privado completo (beta.8): se ve y se edita en su propia ficha, dentro de la lista de contactos.
 * La ficha entera vive cifrada en un bloque (`vault_blobs`, el «paquete» que arma el servidor al hacerlo privado).
 * Aquí se descifra, se edita en memoria y se vuelve a cifrar al guardar. El servidor nunca ve nada en claro.
 */
import { contactInputSchema, giftIdeaInputSchema, importantDateInputSchema, interactionInputSchema } from "@agendario/shared";
import { api } from "./api";
import { decryptBlob, encryptBlob, encryptItem, vaultSession, type PrivateItem } from "./vault";

type Obj = Record<string, unknown>;
export type Bundle = {
  v: 1;
  contactId: string;
  at: string;
  rows: Record<string, Obj[]>;
  photos: Record<string, string>;
  attachments: Record<string, string>;
  links: Obj;
  counts: Record<string, number>;
};
type Row = { id: string; item: PrivateItem };
type ContactSrc = Extract<NonNullable<PrivateItem["src"]>, { t: "contact" }>;

const keys = (s: { shape: Obj }) => Object.keys(s.shape);
const pick = (o: Obj, ks: string[]): Obj => Object.fromEntries(ks.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
const contactSrc = (row: Row): ContactSrc => {
  if (row.item.src?.t !== "contact") throw new Error("No es un contacto privado");
  return row.item.src;
};

/** ¿Tiene la ficha completa cifrada aparte (beta.5 en adelante)? Si no, se trabaja solo con el resumen. */
export const hasBundle = (row: Row) => !!contactSrc(row).blobId;

export async function loadBundle(row: Row): Promise<Bundle> {
  const s = vaultSession()?.opened;
  if (!s) throw new Error("Vuelve a entrar en el espacio privado");
  const src = contactSrc(row);
  if (src.blobId) {
    const { data } = await api.get<{ data: string }>(`/vault/blobs/${src.blobId}`);
    const text = await decryptBlob(s, data);
    if (!text) throw new Error("No se ha podido descifrar la ficha (¿clave de otro nivel?)");
    const b = JSON.parse(text) as Bundle;
    for (const k of ["contacts", "important_dates", "gift_ideas", "interactions"]) b.rows[k] ??= [];
    return b;
  }
  // Contactos pasados a privado antes de la beta.5: solo se guardó el resumen
  const id = crypto.randomUUID();
  const withId = (o: Obj) => ({ id: crypto.randomUUID(), contactId: id, ...o });
  return {
    v: 1, contactId: id, at: row.item.at,
    rows: {
      contacts: [{ id, ...src.input }],
      important_dates: src.dates.map(withId),
      gift_ideas: src.ideas.map(withId),
      interactions: src.notes.map(withId),
    },
    photos: {}, attachments: {}, links: {}, counts: {},
  };
}

const recount = (b: Bundle) => {
  const c = { ...b.counts };
  for (const k of ["important_dates", "gift_ideas", "interactions"]) c[k] = b.rows[k]?.length ?? 0;
  return c;
};

/** Cifra y guarda la ficha editada y actualiza el resumen que usa la lista. */
export async function saveBundle(row: Row, b: Bundle) {
  const s = vaultSession()?.opened;
  if (!s) throw new Error("Vuelve a entrar en el espacio privado");
  const src = contactSrc(row);
  const level = row.item.level;
  b.counts = recount(b);
  const c = b.rows.contacts![0]!;
  const rows = (k: string, schema: { shape: Obj }) => (b.rows[k] ?? []).map((r) => pick(r, keys(schema)));
  const next: PrivateItem = {
    ...row.item,
    title: String(c.displayName ?? row.item.title),
    text: String(c.organization ?? ""),
    at: new Date().toISOString(),
    src: {
      ...src,
      input: pick(c, keys(contactInputSchema)),
      dates: rows("important_dates", importantDateInputSchema),
      ideas: rows("gift_ideas", giftIdeaInputSchema),
      notes: rows("interactions", interactionInputSchema),
      counts: b.counts,
    },
  };
  // Primero el bloque grande y luego el resumen: si algo falla a medias, el resumen antiguo sigue siendo válido
  if (src.blobId) await api.put(`/vault/blobs/${src.blobId}`, { data: await encryptBlob(s, level, JSON.stringify(b)) });
  await api.put(`/vault/items/${row.id}`, { blob: await encryptItem(s, next) });
  return next;
}

/** Fila nueva de la ficha (fecha, idea de regalo o apunte) con lo que pide la base de datos al volver a normal. */
export function newRow(b: Bundle, fields: Obj): Obj {
  const c = b.rows.contacts![0]!;
  return { id: crypto.randomUUID(), contactId: c.id, userId: c.ownerId, ...fields };
}

export const photoOf = (b: Bundle): string | null => {
  const key = b.rows.contacts?.[0]?.photoKey;
  if (typeof key !== "string" || !key) return null;
  const names = Object.keys(b.photos).filter((n) => n === key || n.startsWith(`${key}.`) || n.startsWith(`${key}_`));
  const name = names.find((n) => !/(_thumb|_orig)\./.test(n)) ?? names[0];
  if (!name) return null;
  const ext = name.split(".").pop()?.toLowerCase();
  const mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : ext === "gif" ? "image/gif" : "image/jpeg";
  return `data:${mime};base64,${b.photos[name]}`;
};
