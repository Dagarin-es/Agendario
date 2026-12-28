/**
 * Sustituye a apps/server/src/lib/siteicon: la foto del perfil (redes) o el icono de la web, pedidos con la
 * red del móvil. No hay disco del servidor: se recuerdan mientras la app está abierta.
 */
import { fetchLimited, linkPreview } from "../../../apps/server/src/lib/linkpreview";

interface Icono { data: Uint8Array; type: string }

const REDES = /(^|\.)(instagram\.com|x\.com|twitter\.com|facebook\.com|linkedin\.com|tiktok\.com|youtube\.com|github\.com|threads\.net|threads\.com|t\.me|bsky\.app)$/i;
const esPerfil = (u: URL) => (REDES.test(u.hostname) && u.pathname.replace(/\/+$/, "") !== "") || /^\/@[\w.-]+\/?$/.test(u.pathname);

/** A PNG de 64 px; si Android no sabe leer la imagen (un SVG, por ejemplo) falla y se prueba la siguiente. */
async function bajar(url: string, recortar = false): Promise<Icono> {
  const r = await fetchLimited(url, 3 * 1024 * 1024, "image/avif,image/webp,image/png,image/*");
  const img = await createImageBitmap(new Blob([new Uint8Array(r.body)]));
  const lienzo = document.createElement("canvas");
  lienzo.width = lienzo.height = 64;
  const escala = (recortar ? Math.max : Math.min)(64 / img.width, 64 / img.height);
  lienzo.getContext("2d")!.drawImage(img, (64 - img.width * escala) / 2, (64 - img.height * escala) / 2, img.width * escala, img.height * escala);
  img.close();
  const png = await new Promise<Blob>((ok, ko) => lienzo.toBlob((b) => (b ? ok(b) : ko(new Error("sin imagen"))), "image/png"));
  return { data: new Uint8Array(await png.arrayBuffer()), type: "image/png" };
}

/** Los iconos que declara la página, primero el grande (apple-touch-icon). */
function declarados(html: string, base: URL): string[] {
  const hallados: { href: string; nota: number }[] = [];
  for (const [etiqueta] of html.matchAll(/<link\b[^>]*>/gi)) {
    const rel = etiqueta.match(/\srel=["']?([^"'>]+)/i)?.[1]?.toLowerCase() ?? "";
    if (!/(^|\s)(icon|apple-touch-icon|apple-touch-icon-precomposed)(\s|$)/.test(rel)) continue;
    const href = etiqueta.match(/\shref=["']([^"']+)["']/i)?.[1];
    if (!href || href.startsWith("data:")) continue;
    const lado = Number(etiqueta.match(/\ssizes=["']?(\d+)x/i)?.[1] ?? 0);
    try { hallados.push({ href: new URL(href.replace(/&amp;/g, "&"), base).toString(), nota: rel.includes("apple") ? 1000 : lado }); } catch { /* enlace roto */ }
  }
  return hallados.sort((a, b) => b.nota - a.nota).map((h) => h.href);
}

async function buscar(url: URL): Promise<Icono | null> {
  if (esPerfil(url)) {
    try {
      const p = await linkPreview(url.toString());
      if (p.image) return await bajar(p.image, true);
    } catch { /* la red no deja leer el perfil: icono de la red */ }
  }
  const raiz = new URL("/", url);
  const candidatos: string[] = [];
  try {
    const pagina = await fetchLimited(raiz.toString(), 1024 * 1024, "text/html,application/xhtml+xml");
    candidatos.push(...declarados(new TextDecoder().decode(new Uint8Array(pagina.body)), pagina.url).slice(0, 3), new URL("/favicon.ico", pagina.url).toString());
  } catch { /* sin portada: queda /favicon.ico */ }
  candidatos.push(new URL("/favicon.ico", raiz).toString());
  for (const c of new Set(candidatos)) {
    try { return await bajar(c); } catch { /* el siguiente */ }
  }
  return null;
}

const recordados = new Map<string, Promise<Icono | null>>();

export function siteIcon(raw: string): Promise<Icono | null> {
  const url = new URL(raw);
  if (url.protocol !== "http:" && url.protocol !== "https:") return Promise.resolve(null);
  const clave = esPerfil(url) ? `${url.host}${url.pathname}` : url.host;
  let job = recordados.get(clave);
  if (!job) {
    job = buscar(url).catch(() => null);
    recordados.set(clave, job);
    void job.then((i) => i || recordados.delete(clave)); // sin conexión ahora: se volverá a intentar
  }
  return job;
}
