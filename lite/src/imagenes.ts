/**
 * Sin servidor, una etiqueta <img src="/api/…/photo"> no llega a ningún sitio. Aquí se vigila la página y a cada
 * imagen de la agenda se le pone la que devuelve el «servidor» de dentro del móvil. Las de las listas, al verse.
 */
type Pedir = (url: string) => Promise<Response>;

const ES_NUESTRA = /^\/api\/.*\/(photo|cover|image|icon|thumb)\b/;
const VACIA = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const SIN = "data:,";
const hechas = new Map<string, Promise<string>>();

export function servirImagenes(pedir: Pedir) {
  const direccion = (url: string) => {
    let p = hechas.get(url);
    if (!p) {
      // Sin imagen: una dirección que falle, para que quien la pinta lo sepa (y pueda poner otra cosa)
      p = pedir(url).then(async (r) => (r.ok && r.status !== 204 ? URL.createObjectURL(await r.blob()) : SIN)).catch(() => SIN);
      // Solo se recuerdan las que llevan versión: las demás pueden cambiar
      if (/[?&]v=/.test(url)) hechas.set(url, p);
      void p.then((u) => { if (u === SIN) hechas.delete(url); });
    }
    return p;
  };
  const poner = async (img: HTMLImageElement, url: string) => {
    const real = await direccion(url);
    if (img.dataset.api === url) img.src = real;
  };
  const alVerse = new IntersectionObserver((entradas) => {
    for (const e of entradas) {
      if (!e.isIntersecting) continue;
      const img = e.target as HTMLImageElement;
      alVerse.unobserve(img);
      if (img.dataset.api) void poner(img, img.dataset.api);
    }
  }, { rootMargin: "400px" });

  const mirar = (img: HTMLImageElement) => {
    const url = img.getAttribute("src");
    if (!url || !ES_NUESTRA.test(url)) return;
    img.removeAttribute("srcset"); // con una sola versión basta: la grande
    img.dataset.api = url.includes("/cover") ? url.replace("size=thumb", "size=full") : url;
    img.src = VACIA;
    if (img.loading === "lazy") alVerse.observe(img);
    else void poner(img, img.dataset.api);
  };

  new MutationObserver((cambios) => {
    for (const c of cambios) {
      if (c.type === "attributes") {
        if (c.target instanceof HTMLImageElement) mirar(c.target);
        continue;
      }
      for (const n of c.addedNodes) {
        if (n instanceof HTMLImageElement) mirar(n);
        else if (n instanceof Element) n.querySelectorAll("img").forEach(mirar);
      }
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["src"] });
}
