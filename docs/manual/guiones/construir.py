"""
Genera el PDF del manual a partir de portada.html, estilo.css y temas/*.html.
El índice, la numeración de capítulos y páginas, la versión y la fecha salen solos.
  python3 construir.py [salida.pdf]
Necesita Playwright (Chromium o Chrome, variable CHROME), pypdf y las fuentes Inter y Noto Color Emoji
(apt install -y fonts-inter fonts-noto-color-emoji).
"""
import os, re, sys, glob, datetime, tempfile, html, shutil
from playwright.sync_api import sync_playwright
from pypdf import PdfReader, PdfWriter
from PIL import Image, ImageDraw

MANUAL = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
RAIZ = os.path.abspath(os.path.join(MANUAL, "../.."))
SALIDA = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(RAIZ, "apps/web/public/manual/Agendario-Manual.pdf")
VERSION = re.search(r'APP_VERSION\s*=\s*"([^"]+)"', open(os.path.join(RAIZ, "packages/shared/src/index.ts")).read()).group(1)
MESES = "Enero Febrero Marzo Abril Mayo Junio Julio Agosto Septiembre Octubre Noviembre Diciembre".split()
hoy = datetime.date.today()
FECHA = f"{MESES[hoy.month - 1]} de {hoy.year}"


# Vista Previa del Mac no pinta bien las esquinas recortadas, los bordes translúcidos ni las transparencias
# del PDF: por eso las capturas llevan el marco dibujado dentro de la propia imagen y la portada va como una sola imagen.
HORNO = os.path.join(MANUAL, "_img")
RECORTES = {"alto": 1180 / 760, "medio": 1180 / 560, "bajo": 1180 / 420}


def enmarcar(ruta, clases):
    """Copia de la captura, recortada si toca, con esquinas redondeadas y borde (sobre blanco, sin transparencias)."""
    im = Image.open(os.path.join(MANUAL, ruta)).convert("RGB")
    for clase, razon in RECORTES.items():
        if "w" in clases and clase in clases and im.height > im.width / razon:
            im = im.crop((0, 0, im.width, round(im.width / razon)))
    movil = "m" in clases
    radio = round(im.width * (13 / 138 if movil else 8 / 499))
    borde = max(2, round(im.width / (138 if movil else 499) * .7))
    color = (214, 214, 223) if movil else (219, 224, 238)
    k = 3  # se dibuja al triple y se reduce, para que la curva quede suave
    grande = (im.width * k, im.height * k)
    def mascara(m):
        x = Image.new("L", grande, 0)
        ImageDraw.Draw(x).rounded_rectangle((m, m, grande[0] - 1 - m, grande[1] - 1 - m), (radio * k) - m, fill=255)
        return x.resize(im.size, Image.LANCZOS)
    marco = Image.composite(Image.new("RGB", im.size, color), Image.new("RGB", im.size, "white"), mascara(0))
    fin = Image.composite(im, marco, mascara(borde * k))
    nombre = os.path.splitext(os.path.basename(ruta))[0] + "-" + "-".join(clases) + ".jpg"
    fin.save(os.path.join(HORNO, nombre), quality=88, optimize=True, subsampling=0)
    return "_img/" + nombre


def hornear(t):
    os.makedirs(HORNO, exist_ok=True)
    def figura(m):
        clases = m.group(1).split()
        return re.sub(r'src="(img/[^"]+)"', lambda i: f'src="{enmarcar(i.group(1), clases)}"', m.group(0))
    return re.sub(r'<figure class="([^"]*)".*?</figure>', figura, t, flags=re.S)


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
        cuerpo.append(f'<section class="tema">{hornear(t)}</section>')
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
        # La portada se fotografía y se mete como imagen: así se ve igual en cualquier lector
        hoja = b.new_page(viewport={"width": 794, "height": 1122}, device_scale_factor=3)
        tmp = os.path.join(MANUAL, "_montaje.html")
        open(tmp, "w").write(portada)
        try:
            hoja.goto("file://" + tmp, wait_until="load")
            hoja.evaluate("document.fonts.ready")
            os.makedirs(HORNO, exist_ok=True)
            hoja.screenshot(path=os.path.join(HORNO, "portada.jpg"), type="jpeg", quality=90)
        finally:
            os.remove(tmp)
            hoja.close()
        imprimir(pg, '<!doctype html><meta charset="utf-8"><style>@page{size:A4;margin:0}body{margin:0}img{display:block;width:210mm;height:296.8mm}</style><img src="_img/portada.jpg">', f"{t}/portada.pdf", page_ranges="1")
        # Dos pasadas: la primera para saber en qué página cae cada apartado
        paginas = {}
        for _ in range(2):
            imprimir(pg, documento(cuerpo, indice, paginas), f"{t}/cuerpo.pdf")
            r = PdfReader(f"{t}/cuerpo.pdf")
            paginas = {k.lstrip("/"): r.get_destination_page_number(d) + 2 for k, d in r.named_destinations.items()}
        total = len(r.pages)
        pies = "".join(f'<div class="p"><span>Agendario · Manual {VERSION}</span><span>{i + 2}</span></div>' for i in range(total))
        imprimir(pg, f'<!doctype html><meta charset="utf-8"><style>@page{{size:A4;margin:0}}body{{margin:0;font-family:"Inter Display",Inter,sans-serif;font-size:8.2pt;color:#5b5f77}}.p{{height:296.8mm;position:relative;break-after:page}}.p:last-child{{break-after:auto}}span{{position:absolute;bottom:9mm}}span:first-child{{left:17mm}}span:last-child{{right:17mm}}</style>{pies}', f"{t}/pies.pdf")
        b.close()
    shutil.rmtree(HORNO, ignore_errors=True)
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
    w.add_metadata({"/Title": f"Agendario · Manual de instalación y uso {VERSION}", "/Author": "Agendario"})
    w.compress_identical_objects()
    os.makedirs(os.path.dirname(SALIDA), exist_ok=True)
    w.write(SALIDA)
    print(f"{SALIDA} · {len(w.pages)} páginas · {os.path.getsize(SALIDA) / 1e6:.1f} MB · versión {VERSION}")


if __name__ == "__main__":
    main()
