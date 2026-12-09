"""
Imágenes de la ficha de Google Play de Agendario Lite → docs/google-play/imagenes/
Antes:  haber sacado las capturas del manual (deja los datos de ejemplo cargados) y `cd lite && npm run build`.
  python3 docs/google-play/hacer.py
"""
import base64, io, json, os, re, sys, threading, http.server
from PIL import Image
from playwright.sync_api import sync_playwright

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, "../manual-lite/guiones"))
import capturas as C

SAL = os.path.join(AQUI, "imagenes"); CRUDAS = "/tmp/play-crudas"
os.makedirs(SAL, exist_ok=True); os.makedirs(CRUDAS, exist_ok=True)
carla = json.load(open(C.IDS))["C"]["Carla Montes"]

# (nombre, ruta, preparación, título)
PANTALLAS = [
    ("contactos", "/", None, "Tu agenda,<br>en tu móvil y solo tuya"),
    ("ficha", f"/contacts/{carla}", None, "Cada persona,<br>con todo lo suyo"),
    ("fechas", "/upcoming", None, "Que no se te vuelva<br>a pasar un cumpleaños"),
    ("regalos", "/gifts", None, "Ideas de regalo<br>siempre a mano"),
    ("apuntes", f"/contacts/{carla}", C.pestana("Apuntes"), "Apunta lo que<br>hablasteis"),
    ("avisos", "/reminders", None, "Avisos para<br>no olvidarte de nadie"),
    ("copias", "/settings?tab=copias", None, "Copias cifradas,<br>donde tú quieras"),
    ("oscuro", "/", None, "Sin cuentas<br>ni anuncios"),
]
TABLET = ["contactos", "ficha", "fechas", "regalos"]
# Las tablets, en horizontal: se ven la lista y la ficha a la vez
FORMATOS = {"movil": (412, 892, 2.625), "tablet7": (960, 600, 2), "tablet10": (1280, 800, 2),
            # Plegables: pantalla interior 1:1 y 4:3, y exterior plegada 10:16
            "plegable11": (800, 800, 2), "plegable43": (1024, 768, 2), "plegable1016": (360, 576, 3)}
# Qué pantallas se sacan en cada formato (el móvil, todas)
LISTA = {"tablet7": TABLET, "tablet10": TABLET, "plegable11": ["contactos", "fechas"],
         "plegable43": ["contactos", "ficha", "regalos"], "plegable1016": ["contactos", "ficha", "fechas"]}


def capturar(p):
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 4181), C.Estatico)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    for formato, (ancho, alto, esc) in FORMATOS.items():
        for tema in ("light", "dark"):
            lista = [x for x in PANTALLAS if (x[0] == "oscuro") == (tema == "dark") and (formato == "movil" or x[0] in LISTA[formato])]
            if not lista: continue
            c, pg = C.abrir(p, tema, ancho, alto, esc)
            for nombre, ruta, antes, _ in lista:
                pg.goto(C.URL + "/"); pg.wait_for_timeout(2600)
                C.ir(pg, ruta, 1900)
                if formato not in ("movil", "plegable1016") and nombre == "contactos":
                    pg.get_by_text("Ana Ruiz").first.click(); pg.wait_for_timeout(1500)
                    pg.evaluate("document.querySelectorAll('*').forEach(e => { if (e.scrollTop) e.scrollTop = 0 }); window.scrollTo(0, 0)"); pg.wait_for_timeout(700)
                if antes: antes(pg); pg.wait_for_timeout(900)
                if nombre != "contactos": pg.add_style_tag(content=".lg-accessory{display:none!important}")
                pg.wait_for_timeout(300)
                pg.screenshot(path=f"{CRUDAS}/{formato}-{nombre}.png"); print("·", formato, nombre)
            c.close()


def uri(ruta):
    return "data:image/png;base64," + base64.b64encode(open(ruta, "rb").read()).decode()


FUENTE = 'font-family:Inter,system-ui,sans-serif'


def pintar(b, html, ancho, alto, destino, alfa=False):
    pg = b.new_page(viewport={"width": ancho, "height": alto})
    pg.set_content(f"<!doctype html><meta charset=utf-8><style>*{{box-sizing:border-box;margin:0;padding:0}}body{{width:{ancho}px;height:{alto}px;overflow:hidden;{FUENTE}}}</style>{html}")
    pg.wait_for_timeout(300)
    png = pg.screenshot(omit_background=alfa); pg.close()
    Image.open(io.BytesIO(png)).convert("RGBA" if alfa else "RGB").save(destino, optimize=True)


def componer(b):
    svg = open(os.path.join(AQUI, "../../apps/web/src/assets/lite-icono.svg")).read()
    # Icono de la tienda: cuadrado entero (Google redondea las esquinas)
    pintar(b, svg.replace('rx="22"', 'rx="0"').replace("<svg ", '<svg width="512" height="512" ', 1), 512, 512, f"{SAL}/icono-512.png", alfa=True)
    fondo = "background:linear-gradient(160deg,#4a2114 0%,#7c2d12 52%,#c2410c 100%)"
    icono = svg.replace("<svg ", '<svg width="124" height="124" ', 1)
    pintar(b, f"""<div style="{fondo};width:1024px;height:500px;position:relative;color:#fff">
<div style="position:absolute;left:70px;top:82px;width:600px">{icono}
<div style="font-size:62px;font-weight:800;letter-spacing:-.02em;margin-top:20px">Agendario Lite</div>
<div style="font-size:31px;font-weight:600;line-height:1.35;margin-top:10px;color:#ffe6d9">Tu agenda, en tu móvil.<br><span style="color:#fbbf24">Y solo tuya.</span></div></div>
<img src="{uri(f'{CRUDAS}/movil-ficha.png')}" style="position:absolute;right:70px;top:62px;width:270px;border:9px solid #1d0f0a;border-radius:42px;transform:rotate(7deg)">
</div>""", 1024, 500, f"{SAL}/cabecera-1024x500.png")
    medidas = {"movil": (1080, 1920), "tablet7": (1920, 1200), "tablet10": (2560, 1600),
               "plegable11": (1600, 1600), "plegable43": (2048, 1536), "plegable1016": (1080, 1728)}
    for i, (nombre, _, _, titulo) in enumerate(PANTALLAS, 1):
        for formato, (w, h) in medidas.items():
            cruda = f"{CRUDAS}/{formato}-{nombre}.png"
            if not os.path.exists(cruda): continue
            im = Image.open(cruda); alargada = w >= h
            texto = titulo.replace("<br>", " ") if alargada else titulo
            arriba = round(h * (.15 if alargada else .19)); letra = round(h * .056 if alargada else w * .066)
            ancho_img = min(round((h - arriba - round(h * .045)) * im.width / im.height), round(w * .9))
            borde = round(min(w, h) * .013)
            pintar(b, f"""<div style="{fondo};width:{w}px;height:{h}px;text-align:center">
<div style="height:{arriba}px;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:{letra}px;line-height:1.2;letter-spacing:-.02em;padding:0 40px">{texto}</div>
<img src="{uri(cruda)}" style="width:{ancho_img}px;border:{borde}px solid #1d0f0a;border-radius:{borde * 4}px;display:block;margin:0 auto"></div>""",
                   w, h, f"{SAL}/{formato}-{i:02d}-{nombre}.png")


with sync_playwright() as p:
    capturar(p)
    b = p.chromium.launch(); componer(b); b.close()
print(len(os.listdir(SAL)), "imágenes")
