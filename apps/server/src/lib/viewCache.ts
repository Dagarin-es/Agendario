import type { CalendarViewEvent } from "@agendario/shared";

/** Caché corta en memoria de lo leído de los calendarios para la vista de calendario (no se guarda nada en la base de datos). */
export const eventCache = new Map<string, { at: number; events: Omit<CalendarViewEvent, "calendarKey">[] }>();

/** Olvida lo leído (de un usuario o, sin argumento, de todos): al crear, mover o borrar una cita, para no enseñar lo que ya no está. */
export function bustViewCache(userId?: string) {
  for (const k of eventCache.keys()) if (!userId || k.startsWith(`${userId}|`)) eventCache.delete(k);
}
