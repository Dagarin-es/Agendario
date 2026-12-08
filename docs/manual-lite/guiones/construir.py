"""
Genera el PDF del manual a partir de portada.html, estilo.css y temas/*.html.
El índice, la numeración de capítulos y páginas, la versión y la fecha salen solos.
  python3 construir.py [salida.pdf]
Necesita Playwright (Chromium o Chrome, variable CHROME), pypdf y las fuentes Inter y Noto Color Emoji
(apt install -y fonts-inter fonts-noto-color-emoji).
"""
import os, re, sys, glob, datetime, tempfile, html
from playwright.sync_api import sync_playwright
from pypdf import PdfReader, PdfWriter

MANUAL = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
RAIZ = os.path.abspath(os.path.join(MANUAL, "../.."))
SALIDA = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(MANUAL, "Agendario-Lite-Manual.pdf")
VERSION = re.search(r'LITE_VERSION\s*=\s*"([^"]+)"', open(os.path.join(RAIZ, "apps/web/src/lib/platform.ts")).read()).group(1)
MESES = "Enero Febrero Marzo Abril Mayo Junio Julio Agosto Septiembre Octubre Noviembre Diciembre".split()
hoy = datetime.date.today()
FECHA = f"{MESES[hoy.month - 1]} de {hoy.year}"


def preparar():
    """Une los temas, numera los capítulos, pone anclas y devuelve (cuerpo, índice)."""
    cuerpo, indice = [], []
    for f in sorted(glob.glob(os.path.join(MANUAL, "temas/*.html"))):
        n = int(os.path.basename(f).split("-")[0])  # el número de capítulo es el del nombre del fichero
        t = open(f).read()
        subs = []
        def h1(m):
            return f'<h1 id="t{n}"><span class="n">{n}</span>{m.group(1)}</h1>'
        def h2(m):
            ancla = f"t{n}-{len(subs) + 1}"
            subs.append((ancla, m.group(2)))
            return f'<h2{m.group(1)} id="{ancla}">{m.group(2)}</h2>'
        titulo = re.search(r"<h1>(.*?)</h1>", t, re.S).group(1)
        t = re.sub(r"<h1>(.*?)</h1>", h1, t, flags=re.S)
        t = re.sub(r"<h2([^>]*)>(.*?)</h2>", h2, t, flags=re.S)
        cuerpo.append(f'<section class="tema">{t}</section>')
        limpio = lambda s: re.sub(r"<span class=\"et[^>]*>.*?</span>|<[^>]+>", "", s).strip()
        indice.append((n, limpio(titulo), [(a, limpio(s)) for a, s in subs]))
    return "".join(cuerpo), indice


def documento(cuerpo, indice, paginas):
    linea = lambda ancla, texto: f'<a href="#{ancla}">{texto}</a><i></i><span>{paginas.get(ancla, "00")}</span>'
    bloques = "".join(
        f'<div class="bloque"><div class="t">{linea(f"t{n}", f"{n} · {titulo}")}</div>' + "".join(f'<div class="s">{linea(a, s)}</div>' for a, s in subs) + "</div>"
        for n, titulo, subs in indice)
    return f'<!doctype html><html lang="es"><head><meta charset="utf-8"><link rel="stylesheet" href="estilo.css"></head><body><div class="indice"><h1>Índice</h1><div class="col">{bloques}</div></div>{cuerpo}</body></html>'


def imprimir(pg, texto, destino, **mas):
    # El HTML se escribe junto a las fuentes para que las rutas de imágenes y estilos funcionen
    tmp = os.path.join(MANUAL, "_montaje.html")
    open(tmp, "w").write(texto)
    try:
        pg.goto("file://" + tmp, wait_until="load")
        pg.evaluate("document.fonts.ready")
        rotas = pg.evaluate("[...document.images].filter(i=>!i.naturalWidth).map(i=>i.getAttribute('src'))")
        if rotas:
            sys.exit("Faltan imágenes: " + ", ".join(rotas))
        pg.pdf(path=destino, prefer_css_page_size=True, print_background=True, **mas)
    finally:
        os.remove(tmp)


def main():
    t = tempfile.mkdtemp()
    cuerpo, indice = preparar()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME") or None)
        pg = b.new_page()
        portada = open(os.path.join(MANUAL, "portada.html")).read().replace("{VERSION}", VERSION).replace("{FECHA}", FECHA)
        imprimir(pg, portada, f"{t}/portada.pdf", page_ranges="1")
        # Dos pasadas: la primera para saber en qué página cae cada apartado
        paginas = {}
        for _ in range(2):
            imprimir(pg, documento(cuerpo, indice, paginas), f"{t}/cuerpo.pdf")
            r = PdfReader(f"{t}/cuerpo.pdf")
            paginas = {k.lstrip("/"): r.get_destination_page_number(d) + 2 for k, d in r.named_destinations.items()}
        total = len(r.pages)
        pies = "".join(f'<div class="p"><span>Agendario Lite · Manual {VERSION}</span><span>{i + 2}</span></div>' for i in range(total))
        imprimir(pg, f'<!doctype html><meta charset="utf-8"><style>@page{{size:A4;margin:0}}body{{margin:0;font-family:"Inter Display",Inter,sans-serif;font-size:8.2pt;color:#5b5f77}}.p{{height:296.8mm;position:relative;break-after:page}}.p:last-child{{break-after:auto}}span{{position:absolute;bottom:9mm}}span:first-child{{left:17mm}}span:last-child{{right:17mm}}</style>{pies}', f"{t}/pies.pdf")
        b.close()
    w = PdfWriter()
    w.append(f"{t}/portada.pdf", import_outline=False)
    w.append(f"{t}/cuerpo.pdf", import_outline=False)
    pies = PdfReader(f"{t}/pies.pdf").pages
    for i in range(total):
        w.pages[i + 1].merge_page(pies[i])
    for n, titulo, subs in indice:
        padre = w.add_outline_item(f"{n} · {titulo}", paginas[f"t{n}"] - 1)
        for a, s in subs:
            w.add_outline_item(s, paginas[a] - 1, parent=padre)
    for pagina in w.pages:
        pagina.compress_content_streams()
    w.add_metadata({"/Title": f"Agendario Lite · Manual de instalación y uso {VERSION}", "/Author": "Agendario Lite"})
    w.compress_identical_objects()
    os.makedirs(os.path.dirname(SALIDA), exist_ok=True)
    w.write(SALIDA)
    print(f"{SALIDA} · {len(w.pages)} páginas · {os.path.getsize(SALIDA) / 1e6:.1f} MB · versión {VERSION}")


if __name__ == "__main__":
    main()
