/**
 * Modo sin conexión: copia de las fichas en el dispositivo (IndexedDB) y cola de cambios.
 * Si el servidor no responde, la app enseña lo guardado y los cambios permitidos se envían al volver.
 */
import { createStore, get, set } from "idb-keyval";
import type { ContactDetail } from "@agendario/shared";

const store = createStore("agendario-offline", "data");

export interface QueuedChange {
  id: string;
  method: string;
  path: string;
  body?: unknown;
  at: string;
  label: string;
  /** Id provisional de lo creado sin conexión (para poder editarlo o borrarlo antes de enviarlo) */
  localId?: string;
}

/** Cambio hecho sin conexión que el servidor no ha aceptado al volver (se guarda para avisar, no se pierde en silencio). */
export interface FailedChange extends QueuedChange {
  reason: string;
  failedAt: string;
}

export interface State {
  offline: boolean;
  pending: number;
  failed: number;
  snapshotAt: string | null;
}

let state: State = { offline: typeof navigator !== "undefined" && !navigator.onLine, pending: 0, failed: 0, snapshotAt: null };
const listeners = new Set<(s: State) => void>();
const emit = () => listeners.forEach((l) => l(state));
export const getOfflineState = () => state;
export function onOfflineState(fn: (s: State) => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
export function setOffline(v: boolean) {
  if (state.offline !== v) {
    state = { ...state, offline: v };
    emit();
  }
}

// ---------- Copia de las fichas ----------

let details: Map<string, ContactDetail> | null = null;
let loading: Promise<Map<string, ContactDetail>> | null = null;

async function loadDetails() {
  if (details) return details;
  loading ??= (async () => {
    const snap = await get<{ at: string; details: ContactDetail[] }>("snapshot", store).catch(() => undefined);
    details = new Map((snap?.details ?? []).map((d) => [d.id, d]));
    state = { ...state, snapshotAt: snap?.at ?? null };
    emit();
    return details;
  })();
  return loading;
}

export async function saveSnapshot(snap: { at: string; details: ContactDetail[] }) {
  await set("snapshot", snap, store);
  details = new Map(snap.details.map((d) => [d.id, d]));
  state = { ...state, snapshotAt: snap.at };
  emit();
}

/** Una ficha recién descargada con conexión se pone al día en la copia local (así una ficha nueva o cambiada ya se puede editar sin conexión). */
let persistTimer: ReturnType<typeof setTimeout> | undefined;
export async function upsertDetail(detail: ContactDetail) {
  if (!detail || typeof detail.id !== "string") return;
  const d = await loadDetails();
  d.set(detail.id, detail);
  clearTimeout(persistTimer);
  persistTimer = setTimeout(async () => {
    const snap = await get<{ at: string; details: ContactDetail[] }>("snapshot", store).catch(() => undefined);
    await set("snapshot", { at: snap?.at ?? new Date().toISOString(), details: [...d.values()] }, store).catch(() => undefined);
  }, 3000);
}

export async function snapshotAge(): Promise<number> {
  await loadDetails();
  return state.snapshotAt ? Date.now() - new Date(state.snapshotAt).getTime() : Infinity;
}

const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Respuesta guardada para una petición GET, si la hay. */
/** Lista de tus etiquetas (para elegirlas sin conexión). Se guarda cada vez que se descarga con conexión. */
export async function saveTagsCache(tags: unknown) {
  await set("tags", tags, store).catch(() => undefined);
}

export async function offlineGet(path: string): Promise<unknown> {
  const [p, qs] = path.split("?");
  if (p === "/tags") return get("tags", store).catch(() => undefined);
  const m = p!.match(/^\/contacts\/([0-9a-f-]{36})$/);
  const d = await loadDetails();
  if (m) return d.get(m[1]!);
  if (p === "/contacts" && d.size) {
    const params = new URLSearchParams(qs ?? "");
    const q = norm(params.get("q") ?? "");
    const tag = params.get("tag");
    return [...d.values()].map((c) => ({ ...c, webs: c.urls })).filter((c) => {
      if (tag && !c.tags.some((t) => t.id === tag)) return false;
      if (!q) return true;
      const hay = norm([c.displayName, c.organization, c.nickname, ...c.phones.map((x) => x.value), ...c.emails.map((x) => x.value)].filter(Boolean).join(" "));
      if (q.split(/\s+/).every((w) => hay.includes(w))) return true;
      // Teléfono sin espacios/guiones (como en el servidor)
      const digits = q.replace(/\D/g, "").replace(/^00/, "");
      return digits.length >= 3 && c.phones.some((x) => x.value.replace(/\D/g, "").includes(digits));
    });
  }
  return undefined;
}

/** Aplica un cambio en cola a la copia local (para verlo sin conexión). Devuelve lo creado, si es un alta. */
async function applyLocally(c: QueuedChange, localId?: string): Promise<unknown> {
  const d = await loadDetails();
  const now = new Date().toISOString();
  const body = (c.body ?? {}) as Record<string, any>;
  const upd = (id: string, fn: (x: ContactDetail) => Partial<ContactDetail>) => { const x = d.get(id); if (x) d.set(id, { ...x, ...fn(x) }); };
  const each = (fn: (x: ContactDetail) => Partial<ContactDetail> | null) => { for (const [id, x] of d) { const r = fn(x); if (r) d.set(id, { ...x, ...r }); } };
  let made: unknown = {};
  let m: RegExpMatchArray | null;
  if ((m = c.path.match(/^\/contacts\/([0-9a-f-]{36})$/)) && c.method === "PATCH") upd(m[1]!, () => body as Partial<ContactDetail>);
  else if ((m = c.path.match(/^\/contacts\/([0-9a-f-]{36})\/tags$/)) && c.method === "PUT") {
    // Etiquetas del contacto: se buscan en la lista guardada y en las de las demás fichas
    const known = new Map<string, any>();
    for (const x of d.values()) for (const t of x.tags) known.set(t.id, t);
    for (const t of ((await get<any[]>("tags", store).catch(() => undefined)) ?? [])) known.set(t.id, { id: t.id, name: t.name, color: t.color });
    const ids = (body.tagIds ?? []) as string[];
    upd(m[1]!, () => ({ tags: ids.map((id) => known.get(id)).filter(Boolean) as ContactDetail["tags"] }));
  }
  else if ((m = c.path.match(/^\/contacts\/([0-9a-f-]{36})\/tastes$/))) upd(m[1]!, () => ({ tastes: c.body as ContactDetail["tastes"] }));
  else if ((m = c.path.match(/^\/contacts\/([0-9a-f-]{36})\/favorite$/))) { upd(m[1]!, () => ({ favorite: !!body.favorite })); made = { favorite: !!body.favorite }; }
  else if ((m = c.path.match(/^\/contacts\/([0-9a-f-]{36})\/prefs$/))) upd(m[1]!, () => ({ prefs: body as ContactDetail["prefs"] }));
  else if ((m = c.path.match(/^\/contacts\/([0-9a-f-]{36})\/interactions$/)) && c.method === "POST") {
    const it = { durationMin: null, channel: "", notes: "", projectId: null, ...body, id: localId!, contactId: m[1]!, createdAt: now, attachments: [] } as unknown as ContactDetail["interactions"][number];
    upd(m[1]!, (x) => ({ interactions: [it, ...x.interactions].sort((p, q) => q.occurredAt.localeCompare(p.occurredAt)) }));
    made = it;
  } else if ((m = c.path.match(/^\/interactions\/([0-9a-f-]{36})$/))) {
    const id = m[1]!;
    each((x) => (x.interactions.some((i) => i.id === id)
      ? { interactions: c.method === "DELETE" ? x.interactions.filter((i) => i.id !== id) : x.interactions.map((i) => (i.id === id ? { ...i, ...body } : i)).sort((p, q) => q.occurredAt.localeCompare(p.occurredAt)) }
      : null));
  } else if ((m = c.path.match(/^\/contacts\/([0-9a-f-]{36})\/gift-ideas$/))) {
    const g = { notes: "", url: null, priceCents: null, status: "idea", given: false, givenAt: null, occasion: null, eventKey: null, eventLabel: "", ...body, id: localId!, contactId: m[1]!, createdAt: now, imageKey: null } as unknown as ContactDetail["giftIdeas"][number];
    upd(m[1]!, (x) => ({ giftIdeas: [g, ...x.giftIdeas] }));
    made = g;
  } else if ((m = c.path.match(/^\/gift-ideas\/([0-9a-f-]{36})$/))) {
    const id = m[1]!;
    each((x) => (x.giftIdeas.some((i) => i.id === id)
      ? { giftIdeas: c.method === "DELETE" ? x.giftIdeas.filter((i) => i.id !== id) : x.giftIdeas.map((i) => (i.id === id ? { ...i, ...body } : i)) }
      : null));
  } else if ((m = c.path.match(/^\/contacts\/([0-9a-f-]{36})\/gifts-received$/))) {
    const x0 = d.get(m[1]!);
    const g = { receivedAt: null, occasion: null, notes: "", rating: null, ...body, id: localId!, imageKey: null, contactId: m[1]!, contacts: x0 ? [{ id: x0.id, displayName: x0.displayName, hasPhoto: false, updatedAt: x0.updatedAt }] : [] } as unknown as ContactDetail["giftsReceived"][number];
    upd(m[1]!, (x) => ({ giftsReceived: [g, ...x.giftsReceived] }));
    made = g;
  }
  // La copia con los cambios se guarda, para que sobreviva a cerrar la app
  const snap = await get<{ at: string; details: ContactDetail[] }>("snapshot", store).catch(() => undefined);
  if (snap) await set("snapshot", { at: snap.at, details: [...d.values()] }, store).catch(() => undefined);
  return made;
}

// ---------- Cola de cambios ----------

/** Identificador único; crypto.randomUUID solo existe en contextos seguros (https), y la app puede no serlo. */
function uuid(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  const b = new Uint8Array(16);
  if (c && typeof c.getRandomValues === "function") c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}


/** Cambios que se pueden guardar sin conexión (los demás piden conexión). */
const QUEUEABLE: [string, RegExp, string][] = [
  ["PATCH", /^\/contacts\/[0-9a-f-]{36}$/, "Cambios en un contacto"],
  ["PUT", /^\/contacts\/[0-9a-f-]{36}\/prefs$/, "Preferencias de un contacto"],
  ["PUT", /^\/contacts\/[0-9a-f-]{36}\/favorite$/, "Favorito"],
  ["PUT", /^\/contacts\/[0-9a-f-]{36}\/tastes$/, "Gustos"],
  ["PUT", /^\/contacts\/[0-9a-f-]{36}\/tags$/, "Etiquetas de un contacto"],
  ["POST", /^\/contacts\/[0-9a-f-]{36}\/interactions$/, "Llamada o apunte"],
  ["PATCH", /^\/interactions\/[0-9a-f-]{36}$/, "Llamada o apunte"],
  ["DELETE", /^\/interactions\/[0-9a-f-]{36}$/, "Borrar una llamada o apunte"],
  ["POST", /^\/contacts\/[0-9a-f-]{36}\/gift-ideas$/, "Idea de regalo"],
  ["PATCH", /^\/gift-ideas\/[0-9a-f-]{36}$/, "Idea de regalo"],
  ["DELETE", /^\/gift-ideas\/[0-9a-f-]{36}$/, "Borrar una idea de regalo"],
  ["POST", /^\/contacts\/[0-9a-f-]{36}\/gifts-received$/, "Regalo recibido"],
];

export function queueLabel(method: string, path: string): string | null {
  const hit = QUEUEABLE.find(([m, re]) => m === method && re.test(path));
  return hit ? hit[2] : null;
}

export async function getQueue(): Promise<QueuedChange[]> {
  return (await get<QueuedChange[]>("queue", store).catch(() => undefined)) ?? [];
}
async function saveQueue(q: QueuedChange[]) {
  await set("queue", q, store);
  state = { ...state, pending: q.length };
  emit();
}

export async function enqueue(method: string, path: string, body: unknown, label: string): Promise<unknown> {
  const q = await getQueue();
  const target = path.match(/^\/(?:interactions|gift-ideas)\/([0-9a-f-]{36})$/)?.[1];
  const own = target ? q.find((x) => x.localId === target) : undefined;
  if (own) {
    // Se edita o borra algo creado sin conexión que aún no se ha enviado: se cambia el alta, no se añade otro cambio
    const c: QueuedChange = { id: uuid(), method, path, body, at: own.at, label };
    if (method === "DELETE") await saveQueue(q.filter((x) => x !== own));
    else await saveQueue(q.map((x) => (x === own ? { ...x, body: { ...(x.body as object), ...(body as object) } } : x)));
    return applyLocally(c);
  }
  const creates = method === "POST" && /\/(interactions|gift-ideas|gifts-received)$/.test(path);
  const localId = creates ? uuid() : undefined;
  const c: QueuedChange = { id: uuid(), method, path, body, at: new Date().toISOString(), label, ...(localId ? { localId } : {}) };
  await saveQueue([...q, c]);
  return applyLocally(c, localId);
}

/** Envía la cola en orden; se para en el primer fallo de red. Devuelve cuántos se enviaron.
 *  Lo que el servidor rechaza no bloquea la cola ni se pierde: pasa a la lista de «no enviados» con su motivo. */
let flushing: Promise<number> | null = null;
export function flushQueue(send: (c: QueuedChange) => Promise<"ok" | "network" | { rejected: string }>): Promise<number> {
  // Un solo envío a la vez: si ya hay uno en marcha, se espera a ese (así nada se manda dos veces)
  flushing ??= flushNow(send).finally(() => { flushing = null; });
  return flushing;
}
async function flushNow(send: (c: QueuedChange) => Promise<"ok" | "network" | { rejected: string }>): Promise<number> {
  let q = await getQueue();
  let sent = 0;
  while (q.length) {
    const c = q[0]!;
    const r = await send(c);
    if (r === "network") break;
    if (typeof r === "object") await saveFailed([...(await getFailed()), { ...c, reason: r.rejected, failedAt: new Date().toISOString() }]);
    q = q.slice(1);
    sent++;
    await saveQueue(q);
  }
  return sent;
}

export async function getFailed(): Promise<FailedChange[]> {
  return (await get<FailedChange[]>("failed", store).catch(() => undefined)) ?? [];
}
async function saveFailed(f: FailedChange[]) {
  await set("failed", f, store);
  state = { ...state, failed: f.length };
  emit();
}
/** Quita de la lista de «no enviados» uno (por id) o todos. */
export async function dismissFailed(id?: string) {
  await saveFailed(id ? (await getFailed()).filter((c) => c.id !== id) : []);
}

export async function initOfflineState() {
  const q = await getQueue();
  state = { ...state, pending: q.length, failed: (await getFailed()).length };
  await loadDetails();
}
