/**
 * Icono de una web o red social para la ficha: la foto del perfil si la red la deja leer y, si no,
 * el icono de la propia web. Lo descarga el servidor (con las mismas protecciones que las vistas
 * previas), sin servicios de terceros, y lo guarda en DATA_DIR/icons para no volver a pedirlo.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { config } from "../config.js";
import { fetchLimited, linkPreview } from "./linkpreview.js";

export interface SiteIcon {
  data: Buffer;
  type: "image/png" | "image/x-icon";
}

const dir = () => join(config.dataDir, "icons");
const DAY = 86_400_000;
const KEEP = 30 * DAY;
const MAX = 3 * 1024 * 1024;

/** Redes en las que la imagen de la página de un perfil suele ser la foto de ese perfil. */
const SOCIAL = /(^|\.)(instagram\.com|x\.com|twitter\.com|facebook\.com|linkedin\.com|tiktok\.com|youtube\.com|github\.com|threads\.net|threads\.com|t\.me|bsky\.app)$/i;
const isProfile = (u: URL) => (SOCIAL.test(u.hostname) && u.pathname.replace(/\/+$/, "") !== "") || /^\/@[\w.-]+\/?$/.test(u.pathname);

/** Imagen convertida a PNG cuadrado de 64 px; los .ico se devuelven tal cual (el navegador los sabe pintar). */
async function toIcon(body: Buffer, cover: boolean): Promise<SiteIcon> {
  if (body.length > 6 && body.readUInt32LE(0) === 0x00010000 && body.readUInt16LE(4) > 0) {
    if (body.length > 400 * 1024) throw new Error("Icono demasiado grande");
    return { data: body, type: "image/x-icon" };
  }
  const data = await sharp(body, { failOn: "error" })
    .rotate()
    .resize(64, 64, cover ? { fit: "cover" } : { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  return { data, type: "image/png" };
}

async function download(url: string, cover = false) {
  const r = await fetchLimited(url, MAX, "image/avif,image/webp,image/png,image/svg+xml,image/*");
  return toIcon(r.body, cover);
}

/** Enlaces de icono que declara la página, de mejor a peor. */
function declaredIcons(html: string, base: URL): string[] {
  const found: { href: string; score: number }[] = [];
  for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
    const rel = tag.match(/\srel=["']?([^"'>]+)/i)?.[1]?.toLowerCase() ?? "";
    if (!/(^|\s)(icon|apple-touch-icon|apple-touch-icon-precomposed)(\s|$)/.test(rel)) continue;
    const href = tag.match(/\shref=["']([^"']+)["']/i)?.[1] ?? tag.match(/\shref=([^\s>]+)/i)?.[1];
    if (!href || href.startsWith("data:")) continue;
    const size = Number(tag.match(/\ssizes=["']?(\d+)x/i)?.[1] ?? 0);
    const score = rel.includes("apple") ? 1000 : size >= 48 ? 500 + Math.min(size, 400) : size;
    try {
      found.push({ href: new URL(href.replace(/&amp;/g, "&"), base).toString(), score });
    } catch {
      /* enlace roto */
    }
  }
  return found.sort((a, b) => b.score - a.score).map((f) => f.href);
}

async function find(url: URL): Promise<SiteIcon | null> {
  if (isProfile(url)) {
    try {
      const p = await linkPreview(url.toString());
      if (p.image) return await download(p.image, true);
    } catch {
      /* la red no deja leer el perfil: icono de la red */
    }
  }
  const root = new URL("/", url);
  let candidates: string[] = [];
  try {
    const page = await fetchLimited(root.toString(), 1024 * 1024, "text/html,application/xhtml+xml");
    candidates = declaredIcons(page.body.toString("utf8"), page.url).slice(0, 3);
    candidates.push(new URL("/favicon.ico", page.url).toString());
  } catch {
    candidates = [];
  }
  candidates.push(new URL("/favicon.ico", root).toString());
  for (const c of [...new Set(candidates)]) {
    try {
      return await download(c);
    } catch {
      /* se prueba el siguiente */
    }
  }
  return null;
}

const pending = new Map<string, Promise<SiteIcon | null>>();

export async function siteIcon(raw: string): Promise<SiteIcon | null> {
  const url = new URL(raw);
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  // Un perfil tiene su propia foto; el resto de páginas comparten el icono de la web
  const id = createHash("sha256").update(isProfile(url) ? `${url.host}${url.pathname}` : url.host).digest("hex").slice(0, 32);
  const base = join(dir(), id);
  for (const [ext, type] of [["png", "image/png"], ["ico", "image/x-icon"], ["none", null]] as const) {
    const s = await stat(`${base}.${ext}`).catch(() => null);
    if (!s || Date.now() - s.mtimeMs > (type ? KEEP : DAY)) continue;
    return type ? { data: await readFile(`${base}.${ext}`), type } : null;
  }
  let job = pending.get(id);
  if (!job) {
    job = (async () => {
      const icon = await find(url).catch(() => null);
      await mkdir(dir(), { recursive: true });
      await writeFile(`${base}.${icon ? (icon.type === "image/png" ? "png" : "ico") : "none"}`, icon?.data ?? "");
      return icon;
    })().finally(() => pending.delete(id));
    pending.set(id, job);
  }
  return job;
}
