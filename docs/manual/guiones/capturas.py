"""
Capturas del manual (docs/manual/img/*.jpg). Necesita el servidor en el 3002 (con la web y la app compiladas)
y los datos de datos.py. La app Android se imita sirviendo apps/web/dist-app en http://localhost (puerto 80).
Lo de servicios externos (Gmail, Todoist, buscador de direcciones, una tienda) se simula en el navegador.
  python3 capturas.py primero        → pantallas de primer arranque (base de datos vacía)
  python3 capturas.py                → todas las demás
  python3 capturas.py ficha lista    → solo las que se llamen así (para retocar una)
"""
import os, io, sys, json, threading, http.server, datetime
from playwright.sync_api import sync_playwright
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, "../../.."))
IMG = os.path.join(AQUI, "..", "img")
S = "http://localhost:3002"
A = "http://localhost"
DIST_APP = os.path.join(RAIZ, "apps/web/dist-app")


class Estatico(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=DIST_APP, **k)
    def do_GET(s):
        if not os.path.isfile(DIST_APP + s.path.split("?")[0]): s.path = "/index.html"
        return super().do_GET()
    def log_message(*a): pass


def servir_app():
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 80), Estatico)
    threading.Thread(target=srv.serve_forever, daemon=True).start()


# ---------- Lo que se simula ----------
ESTADO_LLAMADAS = {"enabled": True, "permission": True, "lastSyncAt": 1796490000000, "lastAdded": 3, "lastError": "", "batteryOptimized": False, "notify": True,
                   "notifyAllowed": True, "unknownNotify": True, "overlay": True, "overlayAllowed": True, "ongoing": True, "since": 1790000000000, "lastRead": 12, "lastUnmatched": 1, "lastSkipped": 0}
PLUGIN = """window.Capacitor={PluginHeaders:[{name:"CallLog",methods:["getStatus","configure","setReminders","setUpcoming","syncNow","noteDial","setNotify","setOptions"].map(n=>({name:n,rtype:"promise"}))}],nativePromise:(p,m)=>Promise.resolve(%s)};""" % json.dumps(ESTADO_LLAMADAS)
AHORA = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def simular(ctx, ids):
    def responde(ruta, cuerpo):
        ruta.fulfill(status=200, content_type="application/json", body=json.dumps(cuerpo), headers={"Access-Control-Allow-Origin": A, "Access-Control-Allow-Credentials": "true"})
    def api(patron, cuerpo):
        ctx.route(patron, lambda r: r.fallback() if r.request.method != "GET" else responde(r, cuerpo))
    T = ids.get("T", {})
    cuenta = {"id": "main", "email": "contactos.daniel@gmail.com", "connected": True, "tagIds": [T.get("tra", "")], "linked": 6, "lastSyncAt": AHORA, "lastError": None,
              "lastResult": {"created": 0, "updated": 1, "deleted": 0}, "running": False, "photosAt": AHORA, "photosAdded": 2, "photosError": None}
    api("**/api/gmail", {"appConfigured": True, "appClientId": "1234-ejemplo.apps.googleusercontent.com", "accounts": [cuenta], **{k: v for k, v in cuenta.items() if k != "id"}})
    api("**/api/todoist", {"connected": True, "projectId": "1", "projectName": "Bandeja de entrada", "label": "agendario", "phoneAlerts": True, "publicUrl": "https://agendario.midominio.es", "lastSyncAt": AHORA, "lastError": None})
    api("**/api/todoist/projects", [{"id": "1", "name": "Bandeja de entrada", "inbox": True}])
    api("**/api/geo/config", {"enabled": True})
    api("**/api/geo/search**", [
        {"label": "Calle Larios 5, 29005 Málaga, España", "street": "Calle Larios 5", "city": "Málaga", "region": "Málaga", "postalCode": "29005", "country": "España", "lat": 36.7201, "lon": -4.4215},
        {"label": "Calle Marqués de Larios, 29015 Málaga, España", "street": "Calle Marqués de Larios", "city": "Málaga", "region": "Málaga", "postalCode": "29015", "country": "España", "lat": 36.7195, "lon": -4.4216}])
    api("**/api/link-preview?**", {"url": "https://tienda.example/prismaticos", "title": "Prismáticos compactos 8×25", "image": "https://tienda.example/prismaticos.jpg", "priceCents": 4290})
    foto = Image.new("RGB", (400, 400), (224, 231, 255))
    from PIL import ImageDraw
    d = ImageDraw.Draw(foto)
    for x in (70, 220):
        d.rounded_rectangle((x, 100, x + 110, 300), 40, fill=(67, 56, 202)); d.ellipse((x + 5, 240, x + 105, 330), fill=(49, 46, 129))
    d.rectangle((170, 160, 230, 210), fill=(99, 102, 241))
    b = io.BytesIO(); foto.save(b, "JPEG"); jpg = b.getvalue()
    ctx.route("**/api/link-preview/image**", lambda r: r.fulfill(status=200, content_type="image/jpeg", body=jpg))
    ctx.route("**/api/link-preview/icon**", lambda r: r.fulfill(status=204, body=""))


# ---------- Utilidades ----------
SOLO = [a for a in sys.argv[1:] if a != "primero"]
fallos = []


def guardar(png, nombre, ancho):
    im = Image.open(io.BytesIO(png)).convert("RGB")
    im = im.resize((ancho, round(im.height * ancho / im.width)), Image.LANCZOS)
    im.save(f"{IMG}/{nombre}.jpg", quality=82, optimize=True, progressive=True)


def foto(pg, base, nombre, url=None, antes=None, ancho=600, recorte=None, espera=1600):
    if SOLO and nombre not in SOLO:
        return
    try:
        if url is not None:
            pg.goto(base + url); pg.wait_for_timeout(espera)
        if antes:
            antes(pg); pg.wait_for_timeout(900)
        # El aviso de duplicados taparía parte de muchas pantallas: solo se deja donde se explica
        if nombre.startswith("app-") and nombre not in ("app-lista", "app-duplicados"):
            pg.add_style_tag(content=".lg-accessory{display:none!important}"); pg.wait_for_timeout(100)
        guardar(pg.screenshot(clip=recorte) if recorte else pg.screenshot(), nombre, ancho)
        print("·", nombre)
    except Exception as e:
        fallos.append(f"{nombre}: {str(e)[:200]}")
        print("✗", nombre)


def bajar(texto, margen=90):
    def f(pg):
        pg.get_by_text(texto, exact=False).first.evaluate(f"e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-{margen})")
    return f


def pulsar(nombre, exacto=False):
    def f(pg):
        pg.get_by_role("button", name=nombre, exact=exacto).first.click()
    return f


def movil(br, tema="light", w=390, h=844, token=True, ids=None):
    c = br.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, color_scheme=tema, locale="es-ES", timezone_id="Europe/Madrid", has_touch=True, is_mobile=True)
    guion = PLUGIN
    if token:
        r = c.request.post(S + "/api/auth/login", data={"email": "demo@ejemplo.com", "password": "demo-password-123"}, headers={"Origin": A, "X-Agendario-Client": "app"})
        guion += f"localStorage.setItem('agendario.server','{S}');localStorage.setItem('agendario.token','{r.json()['token']}');"
    c.add_init_script(guion)
    if ids: simular(c, ids)
    return c


def escritorio(br, tema="light", ids=None, entrar=True, h=760):
    c = br.new_context(viewport={"width": 1180, "height": h}, device_scale_factor=1.5, color_scheme=tema, locale="es-ES", timezone_id="Europe/Madrid")
    if entrar:
        c.request.post(S + "/api/auth/login", data={"email": "demo@ejemplo.com", "password": "demo-password-123"}, headers={"Origin": S})
    if ids: simular(c, ids)
    return c


# ---------- Primer arranque (base de datos vacía) ----------
def primero(br):
    w = escritorio(br, entrar=False, h=700); p = w.new_page()
    foto(p, S, "web-primer-arranque", "/", ancho=1100)
    m = movil(br, token=False); p = m.new_page()
    foto(p, A, "app-servidor", "/", ancho=500)


# ---------- Todo lo demás ----------
def resto(br):
    ids = json.load(open(os.environ.get("IDS", "/tmp/agendario-manual-ids.json")))
    C = ids["C"]; carla = C["Carla Montes"]

    # --- App ---
    anon = movil(br, token=False); anon.add_init_script(f"localStorage.setItem('agendario.server','{S}')")
    foto(anon.new_page(), A, "app-entrar", "/", ancho=500)
    m = movil(br, ids=ids); p = m.new_page()
    p.on("pageerror", lambda e: fallos.append("error en la app: " + str(e)[:150]))
    ficha = f"/contacts/{carla}"
    foto(p, A, "app-lista", "/")
    foto(p, A, "app-menu", "/?menu=1")
    def buscar(pg):
        pg.get_by_role("button", name="Buscar", exact=True).last.click(); pg.wait_for_timeout(600); pg.keyboard.type("mar")
    foto(p, A, "app-buscar", "/", buscar)
    def mantener(pg):
        nombre = pg.get_by_text("Ana Ruiz", exact=True).first
        caja = nombre.bounding_box()
        pg.mouse.move(34, caja["y"] + 14); pg.mouse.down(); pg.wait_for_timeout(1300); pg.mouse.up(); pg.wait_for_timeout(400)
    foto(p, A, "app-seleccion", "/", mantener)
    foto(p, A, "app-ficha", ficha)
    foto(p, A, "app-ficha-bajada", ficha, lambda pg: pg.evaluate("window.scrollTo(0,430)"))
    foto(p, A, "app-ficha-regalos", ficha, lambda pg: pg.get_by_role("heading", name="Regalos").first.evaluate("e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-110)"))
    def llamadas(pg):
        # 3.0.0 · una sola «Línea de tiempo» (lo pasado arriba, línea HOY y lo próximo debajo)
        pg.get_by_text("Línea de tiempo").first.evaluate("e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-110)")
        pg.wait_for_timeout(500)
        t = pg.get_by_role("button", name="Todo")
        if not t.count() or not pg.locator(".max-h-\\[60vh\\]").count():
            pg.get_by_text("Línea de tiempo").first.click(); pg.wait_for_timeout(600)
            pg.get_by_text("Línea de tiempo").first.evaluate("e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-110)")
            pg.wait_for_timeout(400)
    foto(p, A, "app-ficha-llamadas", ficha, llamadas)
    def citas_vista(vista):
        def f(pg):
            pg.get_by_text("Ver más", exact=False).first.click(); pg.wait_for_timeout(700)
            if vista != "Lista":
                pg.get_by_role("tab", name=vista).click(); pg.wait_for_timeout(700)
        return f
    foto(p, A, "app-citas-lista", "/upcoming?vista=citas", citas_vista("Lista"))
    foto(p, A, "app-citas-semana", "/upcoming?vista=citas", citas_vista("Semana"))
    foto(p, A, "app-citas-mes", "/upcoming?vista=citas", citas_vista("Mes"))
    foto(p, A, "app-antes-llamar", ficha, lambda pg: pg.locator("main").get_by_text("Llamar", exact=True).first.click())
    foto(p, A, "app-compartir-contacto", ficha, lambda pg: pg.locator("main").get_by_role("button", name="Compartir").first.click())
    def direccion(pg):
        pg.get_by_role("button", name="Añadir dirección").first.click(); pg.wait_for_timeout(600)
        pg.locator("[role=dialog] input").first.fill("calle larios 5 malaga"); pg.locator("[role=dialog]").get_by_role("button", name="Buscar").click(); pg.wait_for_timeout(900)
    foto(p, A, "app-direccion", ficha, direccion)
    foto(p, A, "app-editar", ficha + "/edit")
    foto(p, A, "app-etiquetas", "/tags")
    foto(p, A, "app-etiqueta-hoja", "/tags", lambda pg: pg.locator("main").get_by_text("Familia", exact=True).first.click())
    foto(p, A, "app-avisos", "/reminders")
    foto(p, A, "app-aviso-nuevo", "/reminders", pulsar("+ Aviso"))
    foto(p, A, "app-anotar", f"{ficha}/llamada/{ids['llamada']}")
    foto(p, A, "app-notas", "/notes")
    foto(p, A, "app-fechas", "/upcoming")
    foto(p, A, "app-efemerides", "/upcoming?vista=efemerides")
    foto(p, A, "app-efemeride", "/upcoming?vista=efemerides", lambda pg: pg.get_by_text("Primer viaje juntos").first.click())
    foto(p, A, "app-regalos", "/gifts")
    foto(p, A, "app-regalo-estado", "/gifts", lambda pg: pg.locator("main").get_by_role("button", name="Pendiente").first.click())
    foto(p, A, "app-regalados", "/gifts?vista=regalados")
    foto(p, A, "app-recibidos", "/gifts?vista=recibidos")
    foto(p, A, "app-ideas", "/gifts?vista=ideas")
    foto(p, A, "app-deseos", "/gifts?vista=deseos")
    foto(p, A, "app-ocasion", "/gifts/lists/new")
    foto(p, A, "app-lista-deseos", f"/gifts/lists/{ids['lista']}")
    foto(p, A, "app-enviar", f"/gifts/lists/{ids['lista']}", pulsar("Enviar", True))
    foto(p, A, "app-revelado", f"/gifts/lists/{ids['revelada']}")
    foto(p, A, "app-compartir-idea", "/share-gift?text=https%3A%2F%2Ftienda.example%2Fprismaticos&title=")
    foto(p, A, "app-ajustes-apps", "/settings?tab=apps")
    foto(p, A, "app-gestos", "/settings?tab=gestos")
    foto(p, A, "app-ajustes-avisos", "/settings?tab=avisos")
    foto(p, A, "app-apariencia", "/settings?tab=apariencia")
    foto(p, A, "app-registro-llamadas", "/call-log")
    foto(p, A, "app-duplicados", "/duplicates")
    # 2.4.2: selector de etiqueta de un dato, formulario de cita y aviso «Sin conexión»
    foto(p, A, "app-ficha-etiqueta-dato", ficha, lambda pg: pg.get_by_role("button", name="Etiqueta de este dato").first.click())
    foto(p, A, "app-cita-nueva", "/upcoming?vista=citas", pulsar("Nueva cita"))
    # 2.5.0: proyectos
    foto(p, A, "app-proyectos", "/projects")
    foto(p, A, "app-proyecto", f"/projects/{ids['proyecto']}")
    def nuevo(pg):
        pg.get_by_role("button", name="Nuevo proyecto").first.click(); pg.wait_for_timeout(600)
        d = pg.locator("[role=dialog]")
        d.locator("input").first.fill("Jardín de casa")
        d.get_by_role("button", name="Elegir emoji").click(); d.get_by_title("🌱").first.click() if d.get_by_title("🌱").count() else None
        if not d.get_by_title("🌱").count(): d.get_by_placeholder("Buscar (tarta, coche…) o escribir un emoji").fill("primavera"); d.get_by_title("🌱").click()
        d.get_by_role("radio", name="Verde", exact=True).click()
    foto(p, A, "app-proyecto-nuevo", "/projects", nuevo)
    def elegir(pg):
        b = pg.get_by_role("button", name="Proyecto:").first
        b.click(); pg.wait_for_timeout(500); b.evaluate("e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-150)")
    foto(p, A, "app-proyecto-elegir", f"{ficha}/llamada/{ids['llamada']}", elegir)
    off = movil(br, ids=ids); po = off.new_page()
    def sin_conexion(pg):
        pg.wait_for_timeout(800)
        off.route("**/api/**", lambda r: r.abort())
        pg.get_by_text("Ana Ruiz", exact=True).first.click(); pg.wait_for_timeout(1500)
        pg.evaluate("document.querySelectorAll('img').forEach(i=>{if(i.complete&&!i.naturalWidth)i.style.visibility='hidden'})")
        try:
            pg.get_by_role("button", name=__import__("re").compile("favoritos")).first.click(timeout=3000); pg.wait_for_timeout(800)
        except Exception:
            pass
    foto(po, A, "app-sin-conexion", "/", sin_conexion)
    foto(po, A, "app-sin-conexion-ventana", None, lambda pg: pg.get_by_role("status").first.click())
    o = movil(br, tema="dark", ids=ids)
    foto(o.new_page(), A, "app-oscuro", ficha)
    foto(o.new_page(), A, "app-oscuro-lista", "/")
    f = movil(br, w=884, h=1000, ids=ids)
    foto(f.new_page(), A, "app-plegable", ficha, ancho=1000)

    # --- Web ---
    w = escritorio(br, ids=ids); p = w.new_page()
    p.on("pageerror", lambda e: fallos.append("error en la web: " + str(e)[:150]))
    def web(nombre, url, antes=None): foto(p, S, nombre, url, antes, ancho=1300)
    web("web-lista", "/")
    web("web-menu", "/", pulsar("Menú"))
    web("web-ficha", ficha)
    web("web-ficha-bajada", ficha, lambda pg: pg.evaluate("window.scrollTo(0,700)"))
    web("web-formulario", ficha + "/edit")
    web("web-importar", "/import")
    web("web-proyecto", f"/projects/{ids['proyecto']}", lambda pg: pg.evaluate("window.scrollTo(0,120)"))
    web("web-etiquetas", "/tags", lambda pg: pg.locator("main").get_by_text("Trabajo", exact=True).first.click())
    web("web-duplicados", "/duplicates")
    web("web-historial", ficha + "/history")
    web("web-papelera", "/trash")
    web("web-fechas", "/upcoming")
    web("web-regalados", "/gifts?vista=regalados")
    web("web-cuentas", "/settings")
    web("web-espacio-privado", "/settings", lambda pg: (pg.wait_for_selector("text=Correo de avisos", timeout=15000), bajar("Espacio privado", 200)(pg)))
    web("web-apps", "/settings?tab=apps")
    web("web-todoist", "/settings?tab=apps", bajar("Todoist", 90))
    web("web-gmail", "/settings?tab=apps", bajar("contactos.daniel@gmail.com", 250))
    web("web-sync", "/settings?tab=sync")
    web("web-carddav", "/settings?tab=sync", bajar("Contactos en el móvil (CardDAV)"))
    web("web-calendario", "/settings?tab=fechas", bajar("Calendario para suscribirse"))
    web("web-dir-listas", "/settings?tab=servidor", bajar("Listas de deseos: dirección pública", 170))
    web("web-apariencia", "/settings?tab=apariencia")
    web("web-copias", "/settings?tab=copias")

    # --- La página que ve el invitado de una lista de deseos ---
    inv = br.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="es-ES", is_mobile=True, has_touch=True)
    p = inv.new_page()
    base = "http://regalos.example"
    foto(p, base, "invitado-entrada", f"/#l={ids['invitado']}")
    def seguir(pg):
        b = pg.get_by_role("button", name="continuar")
        if b.count(): b.first.click()
    foto(p, base, "invitado-lista", f"/#l={ids['invitado']}", seguir)


if __name__ == "__main__":
    os.makedirs(IMG, exist_ok=True)
    servir_app()
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=os.environ.get("CHROME") or None, env={**os.environ, "LANG": "es_ES.UTF-8", "LANGUAGE": "es_ES"}, args=["--lang=es-ES", "--host-resolver-rules=MAP regalos.example 127.0.0.1:3002"])
        (primero if "primero" in sys.argv[1:] else resto)(br)
        br.close()
    print("\n".join(fallos) or "Sin fallos")
