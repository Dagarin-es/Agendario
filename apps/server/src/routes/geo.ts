import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { APP_VERSION, type GeoSuggestion } from "@agendario/shared";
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

export const geoRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get("/config", (ctx) => ctx.json({ enabled: config.geocoderEnabled }))
  .get("/search", zValidator("query", z.object({ q: z.string().trim().min(3).max(200) })), async (ctx) => {
    if (!config.geocoderEnabled) throw new HTTPException(404, { message: "El buscador de direcciones está desactivado" });
    return ctx.json(await searchAddress(ctx.req.valid("query").q));
  });
