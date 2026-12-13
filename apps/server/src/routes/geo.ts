import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { APP_VERSION, firstUrlIn, isGoogleMapsLink, parseGoogleMapsUrl, socialLink, type GeoSuggestion, type SocialLink } from "@agendario/shared";
import { config } from "../config.js";
import { requireAuth, type AppEnv } from "../lib/auth.js";

/**
 * Buscador de direcciones. El navegador pregunta a nuestro servidor y este a Photon
 * (geocodificador de OpenStreetMap): así se respeta su uso razonable (caché y un ritmo
 * máximo) y, si algún día se usa un servicio con clave, la clave no sale del servidor.
 */

type PhotonFeature = {
  geometry: { coordinates: [number, number] };
  properties: Record<string, string | undefined>;
};

const cache = new Map<string, { at: number; data: GeoSuggestion[] }>();
const CACHE_MS = 24 * 3600_000;
const CACHE_MAX = 500;
let lastCall = 0;

/** Reparte un resultado de Photon en los campos de una dirección. */
export function toSuggestion(f: PhotonFeature): GeoSuggestion | null {
  const p = f.properties;
  const [lon, lat] = f.geometry?.coordinates ?? [];
  if (typeof lat !== "number" || typeof lon !== "number") return null;
  const isStreetLike = ["house", "street"].includes(p.type ?? "") || !!p.housenumber;
  const streetName = p.street ?? (isStreetLike ? p.name : undefined) ?? "";
  const street = [streetName, p.housenumber].filter(Boolean).join(", ");
  // Un lugar con nombre (empresa, edificio…) que no es la calle: se antepone
  const place = p.name && p.name !== streetName && p.name !== p.city && p.type !== "street" ? p.name : "";
  const city = p.city ?? p.town ?? p.village ?? p.locality ?? p.district ?? (["city", "town", "village"].includes(p.type ?? "") ? p.name : "") ?? "";
  // En España la provincia viene en «county» y la comunidad en «state»
  const region = (p.countrycode === "ES" ? p.county ?? p.state : p.state ?? p.county) ?? "";
  const s: GeoSuggestion = {
    label: "",
    street: street || place,
    city,
    region,
    postalCode: p.postcode ?? "",
    country: p.country ?? "",
    lat,
    lon,
  };
  s.label = [place && street ? place : "", s.street, [s.postalCode, s.city].filter(Boolean).join(" "), s.region !== s.city ? s.region : "", s.country]
    .filter(Boolean)
    .join(", ");
  return s;
}

/** Quita lo que un buscador de calles no entiende: piso, puerta, escalera, bloque… */
export function withoutFlat(q: string) {
  return q
    .replace(/\b\d{1,2}\s*[º°ª]\s*[-/]?\s*(?:[a-z]\b|izq\w*|dcha?\w*|derecha)?/gi, " ")
    .replace(/(?<![\p{L}])(?:piso|planta|puerta|pta|portal|escalera|esc|bloque|bl|bajo|ático|atico|entresuelo|local)(?![\p{L}])\.?(?:\s*(?:\d+\w?|[a-z](?![\p{L}])|izq\w*|dcha?\w*|derecha))?/giu, " ")
    .replace(/(?<![\p{L}])(?:izquierda|izqda|izq|derecha|dcha)(?![\p{L}])\.?/giu, " ")
    .replace(/\s+/g, " ")
    .replace(/\s*(?:,\s*)+/g, ", ")
    .replace(/^[,\s]+|[,\s]+$/g, "");
}
/** Sin números sueltos de portal (se conservan los códigos postales). */
const withoutNumber = (q: string) =>
  q.replace(/(?<![\p{L}\d])(?:n[º°o]\.?\s*)?\d{1,4}(?:\s*(?:-|bis)\s*\d{0,4})?(?![\p{L}\d])/giu, " ").replace(/\s+/g, " ").replace(/\s*(?:,\s*)+/g, ", ").replace(/^[,\s]+|[,\s]+$/g, "");

/** La localidad escrita: lo último separado por comas (sin «España») o el código postal. */
function localityOf(q: string) {
  const parts = q.split(",").map((x) => x.trim()).filter((x) => x && !/^(españa|spain)$/i.test(x));
  if (parts.length > 1) return parts[parts.length - 1]!;
  const cp = /\b\d{5}\b/.exec(q)?.[0];
  if (cp) return cp;
  const words = (parts[0] ?? "").split(/\s+/);
  return words.length > 2 ? words[words.length - 1]! : "";
}

async function photon(q: string): Promise<GeoSuggestion[]> {
  const key = q.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;

  // Como mucho una consulta por segundo al servicio externo
  const wait = Math.max(0, lastCall + 1000 - Date.now());
  lastCall = Date.now() + wait;
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));

  const url = new URL(`${config.geocoderUrl}/api`);
  url.searchParams.set("q", q);
  url.searchParams.set("limit", "8");
  const [lat, lon] = config.geocoderBias.split(",").map((x) => Number(x.trim()));
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    url.searchParams.set("lat", String(lat));
    url.searchParams.set("lon", String(lon));
    url.searchParams.set("zoom", "6");
    url.searchParams.set("location_bias_scale", "0.3");
  }
  let features: PhotonFeature[];
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": `Agendario/${APP_VERSION} (autoalojado)`, Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    features = ((await res.json()) as { features?: PhotonFeature[] }).features ?? [];
  } catch (e) {
    console.warn("Buscador de direcciones:", (e as Error).message);
    // No es un 502-504: la web y la app lo tomarían por «el servidor no responde»
    throw new HTTPException(424, { message: "El buscador de direcciones no responde. Inténtalo de nuevo en un momento." });
  }
  const seen = new Set<string>();
  const data = features
    .map(toSuggestion)
    .filter((s): s is GeoSuggestion => !!s && !!(s.street || s.city))
    .filter((s) => (seen.has(s.label) ? false : (seen.add(s.label), true)))
    .slice(0, 6);
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), data });
  return data;
}

/**
 * Busca lo escrito y, si no sale nada, va quitando detalle: sin piso ni puerta, sin número de portal
 * y, al final, solo la localidad (para poder poner la chincheta a mano en la zona).
 */
export async function searchAddress(q: string): Promise<GeoSuggestion[]> {
  let data = await photon(q);
  if (data.length) return data;
  const clean = withoutFlat(q);
  if (clean.length >= 3 && clean !== q) {
    data = await photon(clean);
    if (data.length) return data;
  }
  const noNumber = withoutNumber(clean);
  if (noNumber.length >= 3 && noNumber !== clean) {
    data = await photon(noNumber);
    if (data.length) return data.map((s) => ({ ...s, approx: "similar" as const }));
  }
  const locality = localityOf(noNumber);
  if (locality.length >= 3 && locality !== noNumber) {
    data = await photon(locality);
    if (data.length) return data.slice(0, 3).map((s) => ({ ...s, approx: "locality" as const }));
  }
  return [];
}

// ---------- Enlaces compartidos (Google Maps y redes sociales) ----------

/** Búsqueda inversa de Photon: la dirección que corresponde a unas coordenadas. */
async function photonReverse(lat: number, lon: number): Promise<GeoSuggestion | null> {
  const key = `rev:${lat.toFixed(5)},${lon.toFixed(5)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data[0] ?? null;
  const wait = Math.max(0, lastCall + 1000 - Date.now());
  lastCall = Date.now() + wait;
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  const url = new URL(`${config.geocoderUrl}/reverse`);
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lon));
  url.searchParams.set("limit", "1");
  try {
    const res = await fetch(url, { headers: { "User-Agent": `Agendario/${APP_VERSION} (autoalojado)`, Accept: "application/json" }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const f = ((await res.json()) as { features?: PhotonFeature[] }).features?.[0];
    const sug = f ? toSuggestion(f) : null;
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
    cache.set(key, { at: Date.now(), data: sug ? [sug] : [] });
    return sug;
  } catch (e) {
    console.warn("Búsqueda inversa de direcciones:", (e as Error).message);
    return null;
  }
}

/**
 * Sitios a los que se puede ir al seguir un enlace corto. Es una lista cerrada: el servidor no abre nada más
 * (así no se puede usar para llegar a la red interna). Solo se leen las cabeceras de redirección.
 */
const FOLLOW_HOSTS = [
  "maps.app.goo.gl", "goo.gl", "g.co", "share.google", "google.com", "google.es", "maps.google.com", "consent.google.com",
  "vm.tiktok.com", "vt.tiktok.com", "tiktok.com", "fb.me", "facebook.com", "lnkd.in", "linkedin.com", "t.co", "x.com", "twitter.com", "instagram.com",
];
const followable = (host: string) => { const h = host.toLowerCase(); return FOLLOW_HOSTS.some((d) => h === d || h.endsWith(`.${d}`)) || /^(www\.|maps\.|consent\.)?google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(h); };

/** Sigue un enlace corto (como mucho 6 saltos) y devuelve la dirección final. Si algo falla, devuelve la de partida. */
export async function followShortLink(start: string): Promise<string> {
  let cur = start;
  for (let i = 0; i < 6; i++) {
    let u: URL;
    try { u = new URL(cur); } catch { return cur; }
    if (u.protocol !== "https:" || !followable(u.hostname)) return cur;
    // La pantalla de consentimiento de Google lleva la dirección buscada en «continue»
    if (u.hostname.startsWith("consent.google.")) {
      const next = u.searchParams.get("continue");
      if (!next) return cur;
      cur = next;
      continue;
    }
    try {
      const res = await fetch(u, { redirect: "manual", method: "GET", headers: { "User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126 Mobile Safari/537.36", "Accept-Language": "es-ES,es;q=0.9" }, signal: AbortSignal.timeout(6000) });
      void res.body?.cancel().catch(() => undefined);
      const loc = res.headers.get("location");
      if (res.status < 300 || res.status >= 400 || !loc) return cur;
      cur = new URL(loc, u).toString();
    } catch {
      return cur;
    }
  }
  return cur;
}


/** Abreviaturas de vía que Google escribe en los nombres de lugar («C. Quitapenas» → «Calle Quitapenas»). */
const VIAS: [RegExp, string][] = [
  [/^C\.?\s+/i, "Calle "], [/^Cl\.?\s+/i, "Calle "], [/^Av\.?\s+|^Avda\.?\s+/i, "Avenida "], [/^Pl\.?\s+|^Pza\.?\s+/i, "Plaza "],
  [/^Ctra\.?\s+/i, "Carretera "], [/^Pso\.?\s+|^P\.º\s+/i, "Paseo "], [/^Cam\.?\s+/i, "Camino "], [/^Urb\.?\s+/i, "Urbanización "], [/^Trav\.?\s+|^Tr\.?\s+/i, "Travesía "],
];

/**
 * Del nombre de un lugar de Google Maps («C. Quitapenas, 121, Málaga-Este, 29017 Málaga») saca varias búsquedas posibles,
 * de la más completa a la más sencilla: con la vía desabreviada, solo calle + número + localidad, y el texto tal cual.
 */
export function placeQueries(name: string): string[] {
  const parts = name.split(",").map((x) => x.trim()).filter(Boolean);
  const out: string[] = [];
  if (parts.length >= 2) {
    let street = parts[0]!;
    for (const [re, to] of VIAS) if (re.test(street)) { street = street.replace(re, to); break; }
    const hasNumber = /^\d+[A-Za-z]?(?:\s*-\s*\d+)?$/.test(parts[1] ?? "");
    const number = hasNumber ? parts[1]! : "";
    const last = parts[parts.length - 1]!.replace(/^\d{5}\s*/, "").trim();
    if (last && last !== street) out.push(`${street}${number ? " " + number : ""}, ${last}`);
    out.push(`${street}${number ? " " + number : ""}`);
  }
  out.push(name);
  return [...new Set(out)];
}

/** Lee la página de un lugar de Google Maps buscando sus coordenadas (cuando el enlace solo trae un identificador). */
async function coordsFromPage(url: string): Promise<{ lat: number; lon: number } | null> {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || !followable(u.hostname)) return null;
    const res = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36", "Accept-Language": "es-ES,es;q=0.9", Cookie: "CONSENT=YES+cb; SOCS=CAESEwgDEgk0ODE3Nzk3MjQaAmVzIAEaBgiA_LyaBg" }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 600_000);
    const m = /center=(-?\d+(?:\.\d+)?)(?:%2C|,)(-?\d+(?:\.\d+)?)/.exec(html) ?? /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(html) ?? /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(html);
    if (!m) return null;
    const lat = Number(m[1]), lon = Number(m[2]);
    return lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180 ? { lat, lon } : null;
  } catch { return null; }
}

export const geoRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get("/config", (ctx) => ctx.json({ enabled: config.geocoderEnabled }))
  .get("/search", zValidator("query", z.object({ q: z.string().trim().min(3).max(200) })), async (ctx) => {
    if (!config.geocoderEnabled) throw new HTTPException(404, { message: "El buscador de direcciones está desactivado" });
    return ctx.json(await searchAddress(ctx.req.valid("query").q));
  })
  // Compartir desde Google Maps: nombre, coordenadas y dirección de un enlace (corto o largo)
  .post("/from-link", zValidator("json", z.object({ text: z.string().trim().min(5).max(2000) })), async (ctx) => {
    const { text } = ctx.req.valid("json");
    if (!isGoogleMapsLink(text)) throw new HTTPException(400, { message: "Eso no parece un enlace de Google Maps." });
    const link = firstUrlIn(text)!;
    const full = await followShortLink(link);
    const info = parseGoogleMapsUrl(full);
    // Enlaces de la app (solo nombre e identificador del lugar, sin coordenadas): se lee la página del lugar
    if (info.lat == null && /^https:\/\/(www\.)?google\.[a-z.]+\/maps\//.test(full)) {
      const c = await coordsFromPage(full);
      if (c) { info.lat = c.lat; info.lon = c.lon; }
    }
    // Lo que acompaña al enlace en el texto compartido (suele ser el nombre y la dirección escritos)
    const hint = text.replace(link, "").replace(/\s*\n\s*/g, ", ").replace(/^[,\s]+|[,\s]+$/g, "").slice(0, 200);
    let suggestion: GeoSuggestion | null = null;
    if (config.geocoderEnabled) {
      if (info.lat != null && info.lon != null) suggestion = await photonReverse(info.lat, info.lon);
      if (!suggestion) {
        // Con el nombre del lugar (que suele ser su dirección) se prueban varias búsquedas, de la más completa a la más simple
        for (const q of placeQueries(hint || info.query || info.name)) {
          if (q.length < 3) continue;
          suggestion = (await searchAddress(q))[0] ?? null;
          if (suggestion) break;
        }
      }
    }
    // Las coordenadas del enlace mandan; si no hay, las de la dirección encontrada
    const lat = info.lat ?? suggestion?.lat ?? null;
    const lon = info.lon ?? suggestion?.lon ?? null;
    if (suggestion && info.lat != null && info.lon != null) { suggestion = { ...suggestion, lat: info.lat, lon: info.lon }; }
    return ctx.json({ name: info.name || hint.split(",")[0]?.trim() || "", lat, lon, hint, suggestion, link: full });
  })
  // Compartir un perfil de red social: enlace limpio (si es corto, se sigue antes)
  .post("/social", zValidator("json", z.object({ text: z.string().trim().min(5).max(2000) })), async (ctx) => {
    const { text } = ctx.req.valid("json");
    const link = firstUrlIn(text);
    let sl: SocialLink | null = link ? socialLink(link) : null;
    if (!sl) throw new HTTPException(400, { message: "Eso no parece un enlace de Instagram, Facebook, LinkedIn, X o TikTok." });
    if (sl.needsResolve) {
      const full = await followShortLink(link!);
      sl = socialLink(full) ?? sl;
    }
    return ctx.json(sl);
  });
