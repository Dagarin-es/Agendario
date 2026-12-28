/**
 * Cliente CalDAV mínimo (RFC 4791) para guardar las citas en Fastmail u otro calendario:
 * descubrimiento de calendarios, listado con ETags, lectura en bloque, PUT y DELETE.
 * Reutiliza la petición con autenticación básica del cliente CardDAV.
 */
import { XMLParser } from "fast-xml-parser";
import type { CalendarInfo } from "@agendario/shared";
import { dav, DavError, escapeXml, firstHref, parseMultistatus, text, type DavAuth, type Prop } from "./carddav.js";

export interface RemoteEvent {
  href: string;
  etag: string;
  data?: string;
}

/** Igual que el lector de CardDAV, pero con atributos (hace falta para saber qué componentes admite cada calendario). */
const xmlAttr = new XMLParser({ removeNSPrefix: true, ignoreAttributes: false, attributeNamePrefix: "@_", parseTagValue: false, isArray: (n) => n === "response" || n === "propstat" || n === "href" || n === "comp" });

async function propfind(url: string, auth: DavAuth, depth: "0" | "1", props: string) {
  const body = `<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:cs="http://calendarserver.org/ns/" xmlns:ic="http://apple.com/ns/ical/"><d:prop>${props}</d:prop></d:propfind>`;
  const { res, url: final } = await dav("PROPFIND", url, auth, { body, depth });
  if (res.status === 404) throw new DavError("No existe esa dirección en el servidor.", 404);
  if (res.status !== 207) throw new DavError(`El servidor no parece CalDAV (respuesta ${res.status}).`, res.status);
  return { raw: await res.text(), base: final };
}

const isCalendar = (p: Prop) => {
  const rt = p.resourcetype;
  return !!rt && typeof rt === "object" && "calendar" in (rt as object);
};

/** «#RRGGBBAA», «#RGB» o «rgb(…)» → «#rrggbb» (o nada si no se entiende). */
export function normColor(v: string | undefined | null): string | undefined {
  const t = (v ?? "").trim();
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(t);
  if (!m) return undefined;
  const h = m[1]!.toLowerCase();
  return "#" + (h.length === 3 ? h.split("").map((x) => x + x).join("") : h.slice(0, 6));
}

/** Calendarios de eventos de la cuenta a partir de la dirección del servidor. */
export async function discoverCalendars(serverUrl: string, auth: DavAuth): Promise<CalendarInfo[]> {
  const base = new URL(serverUrl.includes("://") ? serverUrl : `https://${serverUrl}`);
  const starts = [base.toString(), new URL("/.well-known/caldav", base).toString()];
  let principal: string | null = null;
  for (const start of starts) {
    try {
      const { raw, base: b } = await propfind(start, auth, "0", "<d:current-user-principal/><d:resourcetype/>");
      const [r] = parseMultistatus(raw, b);
      if (!r) continue;
      principal = firstHref(r.props["current-user-principal"]);
      if (principal) { principal = new URL(principal, r.href).toString(); break; }
    } catch (e) {
      if ((e as DavError).status === 401 || (e as DavError).status === 403) throw e;
    }
  }
  if (!principal) throw new DavError("No se ha encontrado la cuenta de calendario en ese servidor.");
  const { raw: pr, base: pb } = await propfind(principal, auth, "0", "<c:calendar-home-set/>");
  const [p] = parseMultistatus(pr, pb);
  const homeHref = firstHref(p?.props["calendar-home-set"]);
  if (!homeHref) throw new DavError("La cuenta no tiene calendarios.");
  const home = new URL(homeHref, principal).toString();
  const { raw, base: hb } = await propfind(home, auth, "1", "<d:resourcetype/><d:displayname/><c:supported-calendar-component-set/><ic:calendar-color/>");
  const doc = xmlAttr.parse(raw) as { multistatus?: { response?: { href?: string[]; propstat?: { status?: string; prop?: Prop }[] }[] } };
  const out: CalendarInfo[] = [];
  for (const r of doc.multistatus?.response ?? []) {
    const href = r.href?.[0];
    if (!href) continue;
    const props: Prop = {};
    for (const ps of r.propstat ?? []) if (!ps.status || / 200 /.test(ps.status)) Object.assign(props, ps.prop ?? {});
    if (!isCalendar(props)) continue;
    // Se descartan las listas de tareas (solo VTODO); si no dice nada, se acepta
    const set = props["supported-calendar-component-set"] as { comp?: { "@_name"?: string }[] } | undefined;
    const comps = set?.comp?.map((c) => String(c["@_name"] ?? "").toUpperCase()) ?? [];
    if (comps.length && !comps.includes("VEVENT")) continue;
    const url = new URL(String(href).trim(), hb).toString();
    out.push({ url, name: text(props.displayname) || decodeURIComponent(url.replace(/\/$/, "").split("/").pop() ?? "Calendario"), color: normColor(text(props["calendar-color"])) });
  }
  if (!out.length) throw new DavError("La cuenta no tiene calendarios de eventos.");
  return out;
}

/** Eventos del calendario con su ETag (sin descargarlos). */
export async function listEvents(calUrl: string, auth: DavAuth): Promise<RemoteEvent[]> {
  const { raw, base } = await propfind(calUrl, auth, "1", "<d:getetag/><d:resourcetype/><d:getcontenttype/>");
  const self = new URL(calUrl).pathname.replace(/\/?$/, "/");
  return parseMultistatus(raw, base)
    .filter((r) => new URL(r.href).pathname.replace(/\/?$/, "/") !== self && !(r.props.resourcetype && typeof r.props.resourcetype === "object" && "collection" in (r.props.resourcetype as object)))
    .filter((r) => { const ct = text(r.props.getcontenttype); return !ct || ct.includes("calendar") || r.href.endsWith(".ics"); })
    .map((r) => ({ href: r.href, etag: text(r.props.getetag) }));
}

/** Descarga varios eventos de una vez (calendar-multiget), en bloques. */
export async function fetchEvents(calUrl: string, auth: DavAuth, hrefs: string[]): Promise<RemoteEvent[]> {
  const out: RemoteEvent[] = [];
  for (let i = 0; i < hrefs.length; i += 50) {
    const chunk = hrefs.slice(i, i + 50);
    const body = `<?xml version="1.0" encoding="utf-8"?><c:calendar-multiget xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><d:getetag/><c:calendar-data/></d:prop>${chunk
      .map((h) => `<d:href>${escapeXml(new URL(h, calUrl).pathname)}</d:href>`).join("")}</c:calendar-multiget>`;
    const { res, url } = await dav("REPORT", calUrl, auth, { body, depth: "1" });
    if (res.status !== 207) throw new DavError(`No se han podido leer los eventos (respuesta ${res.status}).`, res.status);
    for (const r of parseMultistatus(await res.text(), url)) {
      const data = text(r.props["calendar-data"]);
      if (data) out.push({ href: r.href, etag: text(r.props.getetag), data });
    }
  }
  return out;
}

/** Crea o actualiza un evento. Devuelve el ETag nuevo si el servidor lo da. */
export async function putEvent(href: string, auth: DavAuth, ics: string, match: { etag?: string; create?: boolean }) {
  const headers: Record<string, string> = { "Content-Type": "text/calendar; charset=utf-8" };
  if (match.create) headers["If-None-Match"] = "*";
  else if (match.etag) headers["If-Match"] = match.etag;
  const { res } = await dav("PUT", href, auth, { body: ics, headers });
  if (res.status === 412) throw new DavError("El evento ha cambiado en el calendario mientras se enviaba.", 412);
  if (res.status >= 300) throw new DavError(`El calendario no ha aceptado el evento (respuesta ${res.status}): ${(await res.text()).slice(0, 200)}`, res.status);
  return res.headers.get("etag") ?? "";
}

export async function deleteEvent(href: string, auth: DavAuth, etag?: string) {
  const { res } = await dav("DELETE", href, auth, { headers: etag ? { "If-Match": etag } : {} });
  if (res.status === 404 || res.status === 410) return;
  if (res.status === 412) throw new DavError("El evento ha cambiado en el calendario.", 412);
  if (res.status >= 300) throw new DavError(`No se ha podido borrar en el calendario (respuesta ${res.status}).`, res.status);
}

/** Un evento suelto con su ETag (para leerlo tras un conflicto o tras un PUT sin ETag). */
export async function getEvent(href: string, auth: DavAuth): Promise<RemoteEvent | null> {
  const { res } = await dav("GET", href, auth, {});
  if (res.status === 404 || res.status === 410) return null;
  if (res.status >= 300) throw new DavError(`No se ha podido leer el evento (respuesta ${res.status}).`, res.status);
  return { href, etag: res.headers.get("etag") ?? "", data: await res.text() };
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");

/** Eventos que caen entre dos fechas, con sus datos (calendar-query con filtro de fechas). */
export async function listRange(calUrl: string, auth: DavAuth, from: Date, to: Date, expand = false): Promise<RemoteEvent[]> {
  // Con «expand» el servidor devuelve cada repetición como un evento suelto dentro del rango (para la vista de calendario)
  const data = expand ? `<c:calendar-data><c:expand start="${stamp(from)}" end="${stamp(to)}"/></c:calendar-data>` : "<c:calendar-data/>";
  const body = `<?xml version="1.0" encoding="utf-8"?><c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><d:getetag/>${data}</d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"><c:time-range start="${stamp(from)}" end="${stamp(to)}"/></c:comp-filter></c:comp-filter></c:filter></c:calendar-query>`;
  const { res, url } = await dav("REPORT", calUrl, auth, { body, depth: "1" });
  if (res.status !== 207) throw new DavError(`No se han podido leer los eventos (respuesta ${res.status}).`, res.status);
  const out: RemoteEvent[] = [];
  for (const r of parseMultistatus(await res.text(), url)) {
    const data = text(r.props["calendar-data"]);
    if (data) out.push({ href: r.href, etag: text(r.props.getetag), data });
  }
  return out;
}
