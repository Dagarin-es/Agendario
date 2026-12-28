/** Lite no envía las citas a ningún calendario: nada de esto se llega a usar. */
const no = async (..._a: unknown[]): Promise<never> => { throw new Error("Sin calendarios en Lite"); };
export { no as discoverCalendars, no as listEvents, no as fetchEvents, no as putEvent, no as deleteEvent, no as getEvent, no as listRange, no as claimEvent, no as viewRange };
