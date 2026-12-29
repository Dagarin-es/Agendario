"""
Capturas de Agendario Lite para el manual (../img/*.jpg).
Antes:  cd lite && VITE_CAPTURAS=1 npm run build     (¡y volver a compilar sin la variable después!)
  python3 capturas.py                 → datos de ejemplo + todas
  python3 capturas.py lista ficha     → solo las que se llamen así (reutiliza los datos ya cargados)
Android (avisos, ficheros, Google Drive y la red) se imita en el navegador.
"""
import base64, datetime, http.server, io, json, os, re, shutil, sys, threading
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
import datos

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, "../../.."))
IMG = os.path.join(AQUI, "..", "img")
DIST = os.path.join(RAIZ, "lite/dist")
PERFIL = "/tmp/agendario-lite-capturas"
IDS = PERFIL + ".json"
URL = "http://localhost:4181"
SOLO = sys.argv[1:]
fallos = []


class Estatico(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".wasm": "application/wasm", ".js": "text/javascript"}
    def __init__(s, *a, **k): super().__init__(*a, directory=DIST, **k)
    def log_message(*a): pass
    def send_head(s):
        if not os.path.exists(DIST + s.path.split("?")[0]): s.path = "/index.html"
        return super().send_head()


def prismaticos():
    im = Image.new("RGB", (500, 500), (255, 237, 222)); d = ImageDraw.Draw(im)
    for x in (90, 275):
        d.rounded_rectangle((x, 120, x + 135, 370), 50, fill=(188, 63, 12)); d.ellipse((x + 8, 300, x + 127, 415), fill=(74, 33, 20))
    d.rectangle((210, 200, 290, 260), fill=(251, 122, 89))
    return datos.jpg(im)


FOTO = base64.b64encode(prismaticos()).decode()
PAGINA = base64.b64encode("""<html><head><title>Prismáticos compactos 8×25</title><meta property="og:title" content="Prismáticos compactos 8×25">
<meta property="og:image" content="https://tienda.example/prismaticos.jpg"><meta property="product:price:amount" content="42.90"></head><body></body></html>""".encode()).decode()

MOCK = """
window.androidBridge={postMessage(){}};
const m=(n,ms)=>({name:n,methods:ms.map(x=>({name:x,rtype:'promise'}))});
window.Capacitor={PluginHeaders:[m('MaterialYou',['getPalette','consumeShare','consumeOpen','openExternal','installedApps','directCallStatus','setDirectCall']),m('Permisos',['getStatus','request','openSettings']),m('Ficheros',['escribir','compartir','guardar','abrir']),
  m('Avisos',['programar','acciones','estado','pedirPermiso','ajustes','ajustesAlarmas','probar','widgets']),m('Drive',['token','olvidar']),m('CapacitorHttp',['request'])],
 nativePromise:async(p,me,o)=>{
  if(p==='CapacitorHttp') return o.url.endsWith('.jpg')?{status:200,headers:{'content-type':'image/jpeg'},data:'__FOTO__'}:{status:200,headers:{'content-type':'text/html; charset=utf-8'},data:'__PAGINA__'};
  if(p==='Drive'&&me==='token')return {token:'t0k'};
  if(me==='acciones')return {acciones:[]};
  if(p==='Permisos'&&me==='getStatus')return {notifications:true,exactAlarms:true,callPhone:false,location:false};
  if(me==='directCallStatus'||me==='setDirectCall')return {enabled:true,granted:true};
  if(me==='estado')return {permitido:true,exactas:true};
  if(me==='installedApps')return {apps:['com.whatsapp','org.telegram.messenger']};
  return {}}};
""".replace("__FOTO__", FOTO).replace("__PAGINA__", PAGINA)

CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE", "Access-Control-Expose-Headers": "Location"}
COPIAS = []
LENTO = [False]


def tesela():
    """Mapa inventado: el de verdad no se puede pedir desde aquí y saldría un recuadro gris."""
    im = Image.new("RGB", (256, 256), (242, 238, 230)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((20, 110, 110, 220), 14, fill=(205, 230, 196))
    d.rectangle((190, 20, 240, 60), fill=(226, 219, 207)); d.rectangle((30, 20, 120, 60), fill=(226, 219, 207))
    for y, g in ((85, 18), (240, 10)): d.line((0, y, 256, y), fill=(255, 255, 255), width=g)
    for x, g in ((150, 14), (8, 8)): d.line((x, 0, x, 256), fill=(255, 255, 255), width=g)
    d.line((0, 256, 256, 0), fill=(252, 222, 150), width=9)
    b = io.BytesIO(); im.save(b, "PNG"); return b.getvalue()


TESELA = tesela()


def drive(route, req):
    u, m = req.url, req.method
    if m == "OPTIONS": return route.fulfill(status=204, headers=CORS)
    j = lambda o, **h: route.fulfill(status=200, headers={**CORS, **h, "Content-Type": "application/json"}, body=json.dumps(o))
    if "/about" in u: return j({"user": {"emailAddress": "tu.nombre@gmail.com"}})
    if "uploadType=resumable" in u:
        COPIAS.insert(0, {"id": f"f{len(COPIAS)}", "name": json.loads(req.post_data)["name"], "size": "412000", "createdTime": datetime.datetime.now(datetime.timezone.utc).isoformat()})
        return j({}, Location="https://www.googleapis.com/upload/put/x")
    if "/upload/put/" in u:
        if LENTO[0]: return  # se queda a medias, para fotografiar la barra
        return j({"id": "x"})
    if "spaces=appDataFolder" in u: return j({"files": COPIAS})
    route.fulfill(status=204, headers=CORS)


def ir(pg, ruta, ms=1600):
    pg.evaluate("p=>{history.pushState({},'',p);dispatchEvent(new PopStateEvent('popstate'))}", ruta)
    pg.wait_for_timeout(ms)


def guardar(png, nombre, ancho=600):
    im = Image.open(io.BytesIO(png)).convert("RGB")
    im = im.resize((ancho, round(im.height * ancho / im.width)), Image.LANCZOS)
    im.save(f"{IMG}/{nombre}.jpg", quality=84, optimize=True, progressive=True)


def foto(pg, nombre, url=None, antes=None, espera=1700):
    if SOLO and nombre not in SOLO: return
    try:
        if url is not None:
            pg.goto(URL + "/"); pg.wait_for_timeout(2600); ir(pg, url, espera)
        if antes: antes(pg); pg.wait_for_timeout(900)
        if nombre not in ("lista", "duplicados"):
            pg.add_style_tag(content=".lg-accessory{display:none!important}"); pg.wait_for_timeout(100)
        guardar(pg.screenshot(), nombre); print("·", nombre)
    except Exception as e:
        fallos.append(f"{nombre}: {str(e)[:300]}"); print("✗", nombre)


def bajar(texto, margen=110):
    return lambda pg: pg.get_by_text(texto, exact=False).first.evaluate(f"e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-{margen})")


def boton(nombre, exacto=False):
    return lambda pg: pg.get_by_role("button", name=nombre, exact=exacto).first.click()


def pestana(nombre, margen=150):
    def f(pg):
        t = pg.get_by_role("tab", name=nombre, exact=False).first
        t.click(); pg.wait_for_timeout(500)
        t.evaluate(f"e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-{margen})")
    return f


def abrir(p, tema="light", ancho=412, alto=892, escala=2):
    c = p.chromium.launch_persistent_context(PERFIL, viewport={"width": ancho, "height": alto}, device_scale_factor=escala, locale="es-ES",
                                             timezone_id="Europe/Madrid", is_mobile=True, has_touch=True, color_scheme=tema, args=["--lang=es-ES"], env={**os.environ, "LANG": "es_ES.UTF-8", "LANGUAGE": "es"})
    c.add_init_script(MOCK)
    c.route("https://www.googleapis.com/**", drive)
    for mapa in ("https://tile.openstreetmap.org/**", "https://server.arcgisonline.com/**", "https://www.ign.es/**"):
        c.route(mapa, lambda r: r.fulfill(status=200, content_type="image/png", headers=CORS, body=TESELA))
    pg = c.new_page()
    pg.on("pageerror", lambda e: "not implemented" not in str(e) and print("PAGEERROR", str(e)[:300]))
    pg.goto(URL + "/"); pg.wait_for_timeout(3500)
    return c, pg


def main():
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 4181), Estatico)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    os.makedirs(IMG, exist_ok=True)
    with sync_playwright() as p:
        if not SOLO:
            shutil.rmtree(PERFIL, ignore_errors=True)
        c, pg = abrir(p)
        if not SOLO:
            foto(pg, "vacio", antes=lambda pg: None)
            foto(pg, "importar", "/import")
            ids = datos.principal(pg)
            json.dump(ids, open(IDS, "w"))
            pg.wait_for_timeout(2000)
            # La app guarda lo que ya había visto (vacío): se olvida para que lea los datos nuevos
            pg.goto(URL + "/lite-icono.svg"); pg.wait_for_timeout(500)
            pg.evaluate("()=>new Promise(r=>{const q=indexedDB.deleteDatabase('agendario-cache');q.onsuccess=q.onerror=q.onblocked=()=>r()})")
            pg.goto(URL + "/"); pg.wait_for_timeout(3000)
        ids = json.load(open(IDS)); C = ids["C"]; carla = C["Carla Montes"]

        foto(pg, "lista", "/")
        foto(pg, "buscar", "/", lambda pg: (pg.get_by_role("button", name="Buscar").last.click(), pg.wait_for_timeout(700), pg.keyboard.type("mar", delay=80)))
        foto(pg, "menu", "/menu")
        foto(pg, "ficha", f"/contacts/{carla}")
        foto(pg, "ficha-bajada", f"/contacts/{carla}", lambda pg: pg.evaluate("()=>window.scrollTo(0,520)"))
        def linea(pg):
            h = pg.get_by_role("heading", name="Línea de tiempo")
            h.click(); pg.wait_for_timeout(700)
            h.evaluate("e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-110)")
        foto(pg, "ficha-linea", f"/contacts/{carla}", linea)
        foto(pg, "calendario", "/upcoming?vista=calendario", espera=2500)
        def etiqueta(pg):
            pg.get_by_text("Familia ·", exact=False).first.click(); pg.wait_for_timeout(900)
        foto(pg, "etiqueta", "/", etiqueta)
        def escribir(pg):
            etiqueta(pg); pg.get_by_role("button", name="Escribir a «", exact=False).click(); pg.wait_for_timeout(600)
            pg.get_by_label("Mensaje").fill("¡Hola, {nombre}! Este año la comida de Reyes es en casa. ¿Te apuntas?")
        foto(pg, "escribir", "/", escribir)
        foto(pg, "llamadas", "/settings?tab=contactos")
        foto(pg, "permisos", "/settings?tab=contactos", bajar("Permisos de la app"))
        foto(pg, "ficha-regalos", f"/contacts/{carla}", bajar("Regalos"))
        foto(pg, "editar", f"/contacts/{carla}/edit")
        foto(pg, "nuevo", "/contacts/new")
        foto(pg, "compartir-contacto", f"/contacts/{carla}", boton("Compartir"))
        foto(pg, "etiquetas", "/tags")
        foto(pg, "duplicados", "/duplicates")
        foto(pg, "fechas", "/upcoming")
        foto(pg, "citas", "/upcoming?vista=citas")
        foto(pg, "cita-nueva", "/upcoming?vista=citas", boton("Nueva cita"))
        foto(pg, "efemerides", "/upcoming?vista=efemerides")
        foto(pg, "avisos", "/reminders")
        foto(pg, "notas", "/notes")
        foto(pg, "regalos", "/gifts")
        foto(pg, "ideas", "/gifts?vista=ideas")
        foto(pg, "regalados", "/gifts?vista=regalados")
        foto(pg, "recibidos", "/gifts?vista=recibidos")
        foto(pg, "deseos", "/gifts?vista=deseos")
        foto(pg, "compartir-idea", "/share-gift?url=https%3A%2F%2Ftienda.example%2Fprismaticos", espera=3500)
        foto(pg, "ajustes-apps", "/settings?tab=apps")
        foto(pg, "gestos", "/settings?tab=gestos")
        foto(pg, "avisos-ajustes", "/reminders", bajar("Notificaciones de regalos"))
        foto(pg, "papelera", "/trash")
        foto(pg, "historial", f"/contacts/{carla}", lambda pg: pg.get_by_text("Historial").first.click())
        foto(pg, "direccion", f"/contacts/{C['Pablo Herrera']}", boton("Añadir dirección"))
        foto(pg, "apariencia", "/settings?tab=apariencia")
        foto(pg, "ajustes-importar", "/settings?tab=sync")
        foto(pg, "copias", "/settings?tab=copias")
        # La app 2.0.0 aún dice «Sincronización»; en la completa esa pantalla está en «Datos» (quitar al arreglar LiteCopias.tsx)
        foto(pg, "pasar", "/settings?tab=copias&pasar=1", lambda pg: pg.evaluate(
            "()=>document.querySelectorAll('[role=dialog] strong').forEach(e=>{if(e.textContent==='Sincronización')e.textContent='Datos'})"))
        foto(pg, "acerca", "/menu", lambda pg: pg.evaluate("()=>dispatchEvent(new Event('agendario-about'))"))

        def clave(pg):
            boton("Hacer copia ahora")(pg); pg.wait_for_timeout(700)
            pg.locator("[role=dialog] input").nth(0).fill("mi-clave-segura"); pg.locator("[role=dialog] input").nth(1).fill("mi-clave-segura")
        foto(pg, "copia-clave", "/settings?tab=copias", clave)

        # Google Drive, paso a paso
        if not SOLO or any(s.startswith("drive") for s in SOLO):
            pg.evaluate("()=>localStorage.removeItem('agendario-lite-drive')")
            COPIAS.clear()
            foto(pg, "drive-conectar", "/settings?tab=copias")
            foto(pg, "drive-clave", antes=boton("Conectar con Google"))
            def con(pg):
                pg.locator("input.input").nth(0).fill("mi-clave-segura"); pg.locator("input.input").nth(1).fill("mi-clave-segura")
                boton("Guardar contraseña")(pg); pg.wait_for_timeout(900)
                boton("Copiar ahora")(pg); pg.get_by_text("Copia guardada en Google Drive").wait_for(timeout=60000)
                pg.wait_for_timeout(6000)  # que se quite el aviso flotante
            foto(pg, "drive-listo", antes=con)
            foto(pg, "drive-copias", antes=lambda pg: pg.evaluate("()=>window.scrollTo(0,420)"))
            LENTO[0] = True
            pg.evaluate("""()=>{const a=JSON.parse(localStorage['agendario-lite-drive']);a.ultima=new Date(Date.now()-9*864e5).toISOString();
                localStorage['agendario-lite-drive']=JSON.stringify(a); localStorage['agendario-lite-cambios']=new Date().toISOString()}""")
            foto(pg, "drive-auto", antes=lambda pg: (pg.goto(URL + "/"), pg.wait_for_timeout(4500)))
            pg.evaluate("()=>localStorage.removeItem('agendario-lite-drive')")
            LENTO[0] = False
        c.close()

        c, pg = abrir(p, "dark")
        foto(pg, "oscuro-lista", "/")
        foto(pg, "oscuro-ficha", f"/contacts/{carla}")
        c.close()
    print("\n".join(fallos) or "Sin fallos")


if __name__ == "__main__":
    main()
