/**
 * iCalendar mínimo (RFC 5545) para las citas: crea un evento y, al modificarlo, lo edita sobre el que ya hay
 * en el servidor (así no se pierde lo que se haya añadido desde Fastmail u otra aplicación de calendario).
 * Las horas se escriben siempre en UTC; los días completos, como fecha.
 */

/** Zona horaria que se supone en las horas «flotantes» (sin zona) que vienen de fuera. */
export const FLOATING_TZ = "Europe/Madrid";

// ---------- Texto ----------

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const unesc = (s: string) => s.replace(/\\n/gi, "\n").replace(/\\([;,\\])/g, "$1");

/** Divide una línea larga en trozos de 75 octetos como máximo (continuación con un espacio). */
function fold(line: string): string {
  if (Buffer.byteLength(line) <= 75) return line;
  const out: string[] = [];
  let cur = "";
  let limit = 75;
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > limit) {
      out.push(cur);
      cur = ch;
      limit = 74; // el espacio inicial de la continuación cuenta
    } else cur += ch;
  }
  out.push(cur);
  return out.join("\r\n ");
}

/** Líneas del fichero ya desdobladas. */
function unfold(ics: string): string[] {
  const out: string[] = [];
  for (const raw of ics.split(/\r?\n/)) {
    if ((raw.startsWith(" ") || raw.startsWith("\t")) && out.length) out[out.length - 1] += raw.slice(1);
    else if (raw !== "") out.push(raw);
  }
  return out;
}

// ---------- Fechas ----------

const pad = (n: number, w = 2) => String(n).padStart(w, "0");
const utcStamp = (d: Date) => `${pad(d.getUTCFullYear(), 4)}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
const dayStamp = (d: Date) => `${pad(d.getUTCFullYear(), 4)}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;

/** Diferencia (ms) entre la hora de pared de una zona y UTC en un instante. */
function tzOffset(ts: number, tz: string): number {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const p = Object.fromEntries(f.formatToParts(new Date(ts)).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second));
  return asUtc - Math.floor(ts / 1000) * 1000;
}

/** Hora de pared en una zona → instante UTC. */
export function zonedToUtc(y: number, mo: number, d: number, h: number, mi: number, s: number, tz: string): Date {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  let t = guess - tzOffset(guess, tz);
  t = guess - tzOffset(t, tz); // segunda pasada: cambios de hora cerca del instante
  return new Date(t);
}

interface Prop {
  name: string;
  params: Record<string, string>;
  value: string;
}

function parseProp(line: string): Prop | null {
  // Nombre;PARAM=valor;PARAM="valor:con:dos puntos":valor
  let inQ = false;
  let colon = -1;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') inQ = !inQ;
    else if (c === ":" && !inQ) { colon = i; break; }
  }
  if (colon < 0) return null;
  const head = line.slice(0, colon);
  const value = line.slice(colon + 1);
  const parts: string[] = [];
  let cur = "";
  inQ = false;
  for (const c of head) {
    if (c === '"') inQ = !inQ;
    if (c === ";" && !inQ) { parts.push(cur); cur = ""; } else cur += c;
  }
  parts.push(cur);
  const params: Record<string, string> = {};
  for (const x of parts.slice(1)) {
    const eq = x.indexOf("=");
    if (eq > 0) params[x.slice(0, eq).toUpperCase()] = x.slice(eq + 1).replace(/^"|"$/g, "");
  }
  return { name: parts[0]!.toUpperCase(), params, value };
}

/** DTSTART/DTEND → instante (y si es de día completo). */
function parseWhen(p: Prop): { at: Date; allDay: boolean } | null {
  const v = p.value.trim();
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(v);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (m[4] === undefined || p.params.VALUE === "DATE") return { at: new Date(Date.UTC(y, mo - 1, d)), allDay: true };
  const [h, mi, s] = [Number(m[4]), Number(m[5]), Number(m[6] ?? 0)];
  if (m[7]) return { at: new Date(Date.UTC(y, mo - 1, d, h, mi, s)), allDay: false };
  let tz = p.params.TZID || FLOATING_TZ;
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); } catch { tz = FLOATING_TZ; } // zona con nombre propio de Windows u otra desconocida
  return { at: zonedToUtc(y, mo, d, h, mi, s, tz), allDay: false };
}

/** Duración de iCalendar («PT1H30M», «P1D») en milisegundos. */
function parseDuration(v: string): number | null {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v.trim());
  if (!m) return null;
  const ms = ((Number(m[2] ?? 0) * 7 + Number(m[3] ?? 0)) * 86400 + Number(m[4] ?? 0) * 3600 + Number(m[5] ?? 0) * 60 + Number(m[6] ?? 0)) * 1000;
  return m[1] === "-" ? -ms : ms;
}

// ---------- Leer ----------

export interface ParsedEvent {
  uid: string;
  summary: string;
  description: string;
  location: string;
  lat: number | null;
  lon: number | null;
  startsAt: Date;
  endsAt: Date;
  allDay: boolean;
  /** Minutos de antelación de la primera alarma sencilla («-PT15M»); nulo si no hay */
  alarmMin: number | null;
  lastModified: Date | null;
  recurring: boolean;
  /** Invitados con correo (sin los que no lo tienen) */
  attendees: { email: string; name: string }[];
}

/** Líneas del evento principal (sin las repeticiones modificadas), con las alarmas aparte. */
function masterLines(lines: string[]): { before: string[]; event: string[]; after: string[] } | null {
  let start = -1;
  let end = -1;
  let depth = 0;
  for (let i = 0; i < lines.length; i++) {
    const u = lines[i]!.toUpperCase();
    if (u === "BEGIN:VEVENT" && depth === 0) {
      // ¿Es una repetición modificada? Se mira antes de aceptarla
      let j = i + 1;
      let isOverride = false;
      for (; j < lines.length && lines[j]!.toUpperCase() !== "END:VEVENT"; j++) if (lines[j]!.toUpperCase().startsWith("RECURRENCE-ID")) isOverride = true;
      if (isOverride) { i = j; continue; }
      start = i;
      depth = 1;
    } else if (u === "END:VEVENT" && depth === 1) { end = i; break; }
  }
  if (start < 0 || end < 0) return null;
  return { before: lines.slice(0, start), event: lines.slice(start + 1, end), after: lines.slice(end + 1) };
}

export function parseEvent(ics: string): ParsedEvent | null {
  const m = masterLines(unfold(ics));
  if (!m) return null;
  let uid = "", summary = "", description = "", location = "";
  let lat: number | null = null, lon: number | null = null;
  let dtstart: Prop | undefined, dtend: Prop | undefined, duration: number | null = null;
  let alarmMin: number | null = null;
  let lastModified: Date | null = null;
  let recurring = false;
  const attendees: { email: string; name: string }[] = [];
  let inAlarm = false;
  for (const line of m.event) {
    const u = line.toUpperCase();
    if (u === "BEGIN:VALARM") { inAlarm = true; continue; }
    if (u === "END:VALARM") { inAlarm = false; continue; }
    const p = parseProp(line);
    if (!p) continue;
    if (inAlarm) {
      if (p.name === "TRIGGER" && alarmMin === null && (p.params.RELATED ?? "START") === "START" && !p.params.VALUE?.includes("DATE")) {
        const d = parseDuration(p.value);
        if (d !== null && d <= 0) alarmMin = Math.round(-d / 60000);
      }
      continue;
    }
    switch (p.name) {
      case "UID": uid = p.value.trim(); break;
      case "SUMMARY": summary = unesc(p.value); break;
      case "DESCRIPTION": description = unesc(p.value); break;
      case "LOCATION": location = unesc(p.value); break;
      case "GEO": { const [a, b] = p.value.split(";").map(Number); if (Number.isFinite(a) && Number.isFinite(b)) { lat = a!; lon = b!; } break; }
      case "DTSTART": dtstart = p; break;
      case "DTEND": dtend = p; break;
      case "DURATION": duration = parseDuration(p.value); break;
      case "RRULE": case "RDATE": recurring = true; break;
      case "ATTENDEE": { const mm = /^mailto:(.+)$/i.exec(p.value.trim()); if (mm) attendees.push({ email: mm[1]!.trim().toLowerCase(), name: unesc(p.params.CN ?? "") }); break; }
      case "LAST-MODIFIED": { const w = parseWhen(p); if (w) lastModified = w.at; break; }
    }
  }
  const a = dtstart && parseWhen(dtstart);
  if (!uid || !a) return null;
  let endsAt: Date;
  const b = dtend && parseWhen(dtend);
  if (b) endsAt = b.at;
  else if (duration !== null) endsAt = new Date(a.at.getTime() + duration);
  else endsAt = a.allDay ? new Date(a.at.getTime() + 86400000) : a.at;
  if (endsAt.getTime() < a.at.getTime()) endsAt = a.at;
  return { uid, summary, description, location, lat, lon, startsAt: a.at, endsAt, allDay: a.allDay, alarmMin, lastModified, recurring, attendees };
}

// ---------- Repeticiones (vista de calendario) ----------

const DAY_CODES = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

interface Rule { freq: string; interval: number; count: number | null; until: Date | null; byDay: { n: number; day: number }[]; byMonthDay: number[] }

function parseRule(v: string): Rule | null {
  const m: Record<string, string> = {};
  for (const part of v.split(";")) { const i = part.indexOf("="); if (i > 0) m[part.slice(0, i).toUpperCase()] = part.slice(i + 1); }
  if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(m.FREQ ?? "")) return null;
  const until = m.UNTIL ? parseWhen({ name: "UNTIL", params: {}, value: m.UNTIL })?.at ?? null : null;
  const byDay = (m.BYDAY ?? "").split(",").filter(Boolean).flatMap((x) => {
    const mm = /^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/i.exec(x.trim());
    return mm ? [{ n: Number(mm[1] ?? 0), day: DAY_CODES.indexOf(mm[2]!.toUpperCase()) }] : [];
  });
  return { freq: m.FREQ!, interval: Math.max(1, Number(m.INTERVAL ?? 1) || 1), count: m.COUNT ? Number(m.COUNT) || null : null, until, byDay, byMonthDay: (m.BYMONTHDAY ?? "").split(",").map(Number).filter((n) => n && Math.abs(n) <= 31) };
}

/** Fechas (año, mes 0-11, día) en que cae la repetición, por orden, a partir de la del evento. Hasta `stop` (inclusive). */
function* ruleDates(r: Rule, start: { y: number; m: number; d: number }, stop: number): Generator<[number, number, number]> {
  const startMs = Date.UTC(start.y, start.m, start.d);
  const dow = new Date(startMs).getUTCDay();
  const ymd = (ms: number): [number, number, number] => { const x = new Date(ms); return [x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()]; };
  for (let k = 0; k < 6000; k++) {
    if (r.freq === "DAILY") {
      const ms = startMs + k * r.interval * 86_400_000;
      if (ms > stop) return;
      yield ymd(ms);
    } else if (r.freq === "WEEKLY") {
      const monday = startMs - ((dow + 6) % 7) * 86_400_000 + k * r.interval * 7 * 86_400_000;
      if (monday > stop) return;
      const days = (r.byDay.length ? r.byDay.map((x) => x.day) : [dow]).map((d) => (d + 6) % 7).sort((a, b) => a - b);
      for (const off of days) { const ms = monday + off * 86_400_000; if (ms >= startMs && ms <= stop) yield ymd(ms); }
    } else if (r.freq === "MONTHLY") {
      const first = Date.UTC(start.y, start.m + k * r.interval, 1);
      if (first > stop) return;
      const y = new Date(first).getUTCFullYear();
      const mo = new Date(first).getUTCMonth();
      const len = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
      const days = new Set<number>();
      if (r.byDay.length) {
        for (const bd of r.byDay) {
          const all = Array.from({ length: len }, (_, i) => i + 1).filter((d) => new Date(Date.UTC(y, mo, d)).getUTCDay() === bd.day);
          if (!bd.n) all.forEach((d) => days.add(d));
          else { const pick = bd.n > 0 ? all[bd.n - 1] : all[all.length + bd.n]; if (pick) days.add(pick); }
        }
      } else if (r.byMonthDay.length) for (const n of r.byMonthDay) { const d = n > 0 ? n : len + n + 1; if (d >= 1 && d <= len) days.add(d); }
      else if (start.d <= len) days.add(start.d);
      for (const d of [...days].sort((a, b) => a - b)) { const ms = Date.UTC(y, mo, d); if (ms >= startMs && ms <= stop) yield [y, mo, d]; }
    } else {
      const y = start.y + k * r.interval;
      if (Date.UTC(y, 0, 1) > stop) return;
      if (new Date(Date.UTC(y, start.m, start.d)).getUTCMonth() !== start.m) continue; // 29 de febrero
      const ms = Date.UTC(y, start.m, start.d);
      if (ms >= startMs && ms <= stop) yield [y, start.m, start.d];
    }
  }
}

/**
 * Eventos de un fichero que caen entre dos fechas, uno por cada repetición.
 * Vale tanto si el servidor ya expandió las repeticiones (cada una llega como un VEVENT con RECURRENCE-ID)
 * como si no: entonces se expanden aquí las repeticiones sencillas (diaria, semanal, mensual y anual, con INTERVAL, COUNT,
 * UNTIL, BYDAY y BYMONTHDAY; EXDATE y las repeticiones modificadas se respetan).
 */
export function expandRange(ics: string, from: Date, to: Date): ParsedEvent[] {
  const lines = unfold(ics);
  const blocks: string[][] = [];
  let cur: string[] | null = null;
  for (const l of lines) {
    const u = l.toUpperCase();
    if (u === "BEGIN:VEVENT") cur = [];
    else if (u === "END:VEVENT" && cur) { blocks.push(cur); cur = null; } else if (cur) cur.push(l);
  }
  const mini = (body: string[]) => parseEvent(["BEGIN:VCALENDAR", "BEGIN:VEVENT", ...body, "END:VEVENT", "END:VCALENDAR"].join("\r\n"));
  const inside = (p: ParsedEvent) => (p.endsAt.getTime() > p.startsAt.getTime() ? p.endsAt.getTime() > from.getTime() && p.startsAt.getTime() < to.getTime() : p.startsAt.getTime() >= from.getTime() && p.startsAt.getTime() < to.getTime());
  const out: ParsedEvent[] = [];
  const overridden = new Map<string, Set<number>>();
  const masters: { body: string[]; p: ParsedEvent }[] = [];
  for (const body of blocks) {
    if (body.some((x) => /^STATUS:CANCELLED/i.test(x))) { const rid = body.map(parseProp).find((q) => q?.name === "RECURRENCE-ID"); const u = body.map(parseProp).find((q) => q?.name === "UID"); const w = rid && parseWhen(rid); if (w && u) { const set = overridden.get(u.value.trim()) ?? new Set(); set.add(w.at.getTime()); overridden.set(u.value.trim(), set); } continue; }
    const props = body.map(parseProp);
    const rid = props.find((q) => q?.name === "RECURRENCE-ID");
    const p = mini(body.filter((x) => !/^RECURRENCE-ID/i.test(x)));
    if (!p) continue;
    if (rid) {
      const w = parseWhen(rid);
      if (w) { const set = overridden.get(p.uid) ?? new Set(); set.add(w.at.getTime()); overridden.set(p.uid, set); }
      if (inside(p)) out.push(p);
    } else if (!p.recurring) { if (inside(p)) out.push(p); } else masters.push({ body, p });
  }
  for (const { body, p } of masters) {
    const props = body.map(parseProp).filter((q): q is Prop => !!q);
    const rule = parseRule(props.find((q) => q.name === "RRULE")?.value ?? "");
    if (!rule) { if (inside(p)) out.push(p); continue; }
    const dt = props.find((q) => q.name === "DTSTART")!;
    const when = parseWhen(dt)!;
    const ex = new Set<number>();
    for (const q of props.filter((x) => x.name === "EXDATE")) for (const v of q.value.split(",")) { const w = parseWhen({ ...q, value: v }); if (w) ex.add(w.at.getTime()); }
    const skip = overridden.get(p.uid);
    const utc = when.allDay || /Z$/i.test(dt.value.trim());
    let tz = dt.params.TZID || FLOATING_TZ;
    try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); } catch { tz = FLOATING_TZ; }
    const wall = utc ? when.at : new Date(when.at.getTime() + tzOffset(when.at.getTime(), tz));
    const start = { y: wall.getUTCFullYear(), m: wall.getUTCMonth(), d: wall.getUTCDate() };
    const hms = [wall.getUTCHours(), wall.getUTCMinutes(), wall.getUTCSeconds()] as const;
    const dur = p.endsAt.getTime() - p.startsAt.getTime();
    const stop = Math.min(to.getTime() + 86_400_000, rule.until ? rule.until.getTime() + 86_400_000 : Infinity);
    let n = 0;
    let emitted = 0;
    for (const [y, mo, d] of ruleDates(rule, start, stop)) {
      if (rule.count !== null && n >= rule.count) break;
      n++;
      const at = when.allDay ? new Date(Date.UTC(y, mo, d)) : utc ? new Date(Date.UTC(y, mo, d, ...hms)) : zonedToUtc(y, mo + 1, d, hms[0], hms[1], hms[2], tz);
      if (rule.until && at.getTime() > rule.until.getTime()) break;
      if (ex.has(at.getTime()) || skip?.has(at.getTime())) continue;
      const occ = { ...p, startsAt: at, endsAt: new Date(at.getTime() + dur) };
      if (inside(occ) && emitted++ < 400) out.push(occ);
    }
  }
  return out;
}

// ---------- Escribir ----------

export interface EventData {
  uid: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  allDay: boolean;
  location: string;
  lat: number | null;
  lon: number | null;
  /** Descripción completa tal y como va al calendario (notas + «Con: …») */
  description: string;
  reminderMin: number | null;
}

const MANAGED = new Set(["SUMMARY", "DTSTART", "DTEND", "DURATION", "LOCATION", "GEO", "DESCRIPTION", "DTSTAMP", "LAST-MODIFIED", "SEQUENCE", "X-APPLE-STRUCTURED-LOCATION"]);

function managedLines(e: EventData, sequence: number): string[] {
  const now = new Date();
  const out = [`DTSTAMP:${utcStamp(now)}`, `LAST-MODIFIED:${utcStamp(now)}`, `SEQUENCE:${sequence}`, `SUMMARY:${esc(e.title)}`];
  if (e.allDay) {
    out.push(`DTSTART;VALUE=DATE:${dayStamp(e.startsAt)}`, `DTEND;VALUE=DATE:${dayStamp(e.endsAt)}`);
  } else {
    out.push(`DTSTART:${utcStamp(e.startsAt)}`, `DTEND:${utcStamp(e.endsAt)}`);
  }
  if (e.location) out.push(`LOCATION:${esc(e.location)}`);
  if (e.lat !== null && e.lon !== null) out.push(`GEO:${e.lat};${e.lon}`);
  if (e.description) out.push(`DESCRIPTION:${esc(e.description)}`);
  return out;
}

function alarmLines(e: EventData): string[] {
  if (e.reminderMin === null) return [];
  return ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, `TRIGGER:${e.reminderMin === 0 ? "PT0S" : `-PT${e.reminderMin}M`}`, "END:VALARM"];
}

const join = (lines: string[]) => lines.map(fold).join("\r\n") + "\r\n";

/** Evento nuevo. */
export function buildEvent(e: EventData): string {
  return join([
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Agendario//Citas//ES", "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT", `UID:${e.uid}`, `CREATED:${utcStamp(new Date())}`, ...managedLines(e, 0), ...alarmLines(e), "END:VEVENT",
    "END:VCALENDAR",
  ]);
}

/** Evento existente con los datos nuevos: se cambia solo lo que gestiona Agendario y se respeta lo demás. */
export function updateEvent(existing: string, e: EventData): string {
  const lines = unfold(existing);
  const m = masterLines(lines);
  if (!m) return buildEvent(e);
  let sequence = 0;
  const kept: string[] = [];
  let inAlarm = false;
  for (const line of m.event) {
    const u = line.toUpperCase();
    if (u === "BEGIN:VALARM") { inAlarm = true; continue; }
    if (u === "END:VALARM") { inAlarm = false; continue; }
    if (inAlarm) continue; // las alarmas las gestiona Agendario
    const p = parseProp(line);
    if (p?.name === "SEQUENCE") sequence = Number(p.value) || 0;
    if (p && MANAGED.has(p.name)) continue;
    kept.push(line);
  }
  return join([...m.before, "BEGIN:VEVENT", ...kept, ...managedLines(e, sequence + 1), ...alarmLines(e), "END:VEVENT", ...m.after]);
}
