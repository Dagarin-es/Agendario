import { and, eq } from "drizzle-orm";
import type { SyncAllResult } from "@agendario/shared";
import { db, schema } from "../db/index.js";
import { syncCalendarAccount } from "./appointments.js";
import { loadAccounts, runSync as runGmail } from "./gmail.js";
import { isRunning, runSync as runContacts } from "./sync.js";
import { loadTodoist, pullUser, pushExisting } from "./todoist.js";

const inFlight = new Set<string>();

/**
 * 2.7.0 · «Sincronizar todo ahora»: lanza, una detrás de otra, todas las vías que el usuario tiene configuradas
 * (contactos por CardDAV/Fastmail, cuentas de Gmail, calendarios y Todoist) y devuelve el resultado de cada una.
 * Un fallo en una vía no impide las demás. No se solapa con otra pasada del mismo usuario.
 */
export async function syncAllNow(userId: string): Promise<SyncAllResult[]> {
  if (inFlight.has(userId)) throw new Error("Ya se está sincronizando todo");
  inFlight.add(userId);
  const out: SyncAllResult[] = [];
  const step = async (channel: SyncAllResult["channel"], name: string, fn: () => Promise<string | void>) => {
    try {
      const detail = await fn();
      out.push({ channel, name, ok: true, detail: detail || "" });
    } catch (e) {
      out.push({ channel, name, ok: false, detail: (e as Error).message.slice(0, 300) });
    }
  };
  try {
    // 1. Contactos: Fastmail y CardDAV
    const sa = schema.syncAccounts;
    for (const a of await db.select().from(sa).where(eq(sa.userId, userId)).orderBy(sa.createdAt)) {
      await step("contacts", a.name, async () => {
        if (isRunning(a.id)) return "Ya se estaba sincronizando; se ha dejado como estaba";
        const s = await runContacts(a.id);
        const n = Object.values(s as unknown as Record<string, unknown>).filter((v) => typeof v === "number") as number[];
        return n.some((x) => x > 0) ? "Hay cambios aplicados" : "Sin cambios";
      });
    }
    // 2. Gmail
    for (const g of await loadAccounts(userId)) {
      if (!g.refreshToken) continue;
      await step("gmail", g.email || "Cuenta de Google", async () => {
        const res = await runGmail({ userId, accId: g.id }, true);
        if (res === null) return "Ya se estaba sincronizando; se ha dejado como estaba";
        const r = res as { created?: number; updated?: number; deleted?: number } | undefined;
        return r && (r.created || r.updated || r.deleted) ? `${r.created ?? 0} nuevos, ${r.updated ?? 0} cambiados, ${r.deleted ?? 0} borrados` : "Sin cambios";
      });
    }
    // 3. Calendarios
    const ca = schema.calendarAccounts;
    for (const c of await db.select().from(ca).where(and(eq(ca.userId, userId), eq(ca.enabled, true)))) {
      await step("calendar", (c as { name?: string }).name || (c as { email?: string }).email || "Calendario", async () => {
        await syncCalendarAccount(c.id);
        const [row] = await db.select().from(ca).where(eq(ca.id, c.id));
        if (row?.lastStatus === "error") throw new Error(row.lastError || "Error al sincronizar el calendario");
      });
    }
    // 4. Todoist
    const td = await loadTodoist(userId);
    if (td?.token) {
      await step("todoist", "Todoist", async () => {
        const sent = await pushExisting(userId);
        const changed = await pullUser(userId);
        return sent || changed ? `${sent} enviados, ${changed} cambiados` : "Sin cambios";
      });
    }
    return out;
  } finally {
    inFlight.delete(userId);
  }
}
