import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Address } from "@agendario/shared";
import { db, schema } from "../db/index.js";
import { recordHistory } from "./history.js";

/**
 * Direcciones enlazadas a la de la empresa (1.9.0). El contacto guarda una copia completa (así la
 * ven igual la sincronización, la exportación y el modo sin conexión) y aquí se mantiene al día:
 * - si la empresa cambia la dirección (o su nombre), se copia;
 * - si ya no existe la dirección o la empresa, o el contacto cambia de empresa, se queda la última
 *   como una dirección normal.
 */
const c = schema.contacts;

const FIELDS = ["street", "city", "region", "postalCode", "country", "lat", "lon"] as const;
const place = (a: Address) => [a.street, a.postalCode, a.city].join("|").toLowerCase().replace(/\s+/g, " ").trim();

/** Cómo debe quedar cada dirección de un contacto según su empresa (null = nada que cambiar). */
export function resolveLinked(
  addresses: Address[],
  organizationContactId: string | null,
  company: { id: string; displayName: string; addresses: Address[] } | undefined,
): Address[] | null {
  let changed = false;
  const out = addresses.map((a) => {
    if (!a.from) return a;
    const valid = company && company.id === a.from.contactId && organizationContactId === company.id;
    // La dirección de origen: por su identificador y, si se ha perdido (p. ej. al combinar), por la calle
    const src = valid ? (company.addresses.find((x) => x.id === a.from!.addressId && !x.from) ?? company.addresses.find((x) => !x.from && place(x) === place(a))) : undefined;
    if (!src?.id) {
      changed = true;
      const { from: _gone, ...plain } = a;
      return plain as Address;
    }
    const next: Address = { ...a, from: { contactId: company!.id, addressId: src.id, name: company!.displayName } };
    for (const f of FIELDS) (next as Record<string, unknown>)[f] = src[f] ?? (f === "lat" || f === "lon" ? null : "");
    const differs =
      FIELDS.some((f) => (next[f] ?? null) !== (a[f] ?? (f === "lat" || f === "lon" ? null : ""))) ||
      next.from!.addressId !== a.from.addressId ||
      next.from!.name !== a.from.name;
    if (differs) changed = true;
    return differs ? next : a;
  });
  return changed ? out : null;
}

let running: Promise<void> | null = null;
let again = false;

/** Repasa todos los contactos con alguna dirección enlazada (son pocos) y corrige los que hayan quedado atrás. */
export function refreshLinkedAddresses(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await pass();
    } while (again);
  })().finally(() => (running = null));
  return running;
}

async function pass() {
  const rows = await db
    .select()
    .from(c)
    .where(and(isNull(c.deletedAt), sql`jsonb_path_exists(${c.addresses}, '$[*].from.contactId')`));
  if (!rows.length) return;
  const ids = [...new Set(rows.flatMap((r) => r.addresses.map((a) => a.from?.contactId).filter((x): x is string => !!x)))];
  const companies = await db.select().from(c).where(and(inArray(c.id, ids), isNull(c.deletedAt)));
  for (const before of rows) {
    const company = companies.find((x) => x.id === before.organizationContactId && x.ownerId === before.ownerId && x.id !== before.id);
    const next = resolveLinked(before.addresses, before.organizationContactId, company);
    if (!next) continue;
    const [after] = await db
      .update(c)
      .set({ addresses: next, updatedAt: new Date(), revision: sql`${c.revision} + 1` })
      .where(and(eq(c.id, before.id), eq(c.revision, before.revision)))
      .returning();
    // Si alguien ha cambiado el contacto entretanto, se repite la pasada
    if (!after) {
      again = true;
      continue;
    }
    await recordHistory(db, { contactId: before.id, userId: null, action: "update", before, after, meta: { auto: "Dirección enlazada a la empresa actualizada" } });
  }
}
