"""
Capturas de las landings (Agendario y Regalario). Reutiliza los datos inventados del manual y añade fotos a los regalos.
  bash docs/web/capturas.sh      → base de datos desechable, datos y todas las capturas en SALIDA
"""
import io, os, sys, json
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, "../manual/guiones"))
ARGS = sys.argv[1:]
sys.argv = sys.argv[:1]
import datos
import capturas as m

S, A = m.S, m.A
SALIDA = os.environ.get("SALIDA", "/tmp/landing-img")
SUF = "-v242"
fallos = []


def fuente_emoji():
    for r in ("/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf", "/usr/share/fonts/noto/NotoColorEmoji.ttf"):
        if os.path.isfile(r):
            return ImageFont.truetype(r, 109)
    raise SystemExit("Falta la fuente Noto Color Emoji")


def dibujo(emoji, fondo):
    im = Image.new("RGB", (240, 240), fondo)
    ImageDraw.Draw(im).text((120, 122), emoji, font=fuente_emoji(), anchor="mm", embedded_color=True)
    return datos.jpg(im.resize((720, 720), Image.LANCZOS))


FOTOS = {
    "Lámpara": ("💡", (255, 243, 205)), "Japón": ("🗾", (224, 231, 255)), "cerámica": ("🏺", (254, 226, 226)), "Chal": ("🧣", (252, 231, 243)),
    "Telescopio": ("🔭", (219, 234, 254)), "Auriculares": ("🎧", (237, 233, 254)), "recetas": ("📕", (255, 237, 213)), "Paletero": ("🎾", (220, 252, 231)),
    "Juego de mesa": ("🎲", (224, 242, 254)), "Cuaderno": ("📔", (254, 249, 195)), "Taza": ("☕", (255, 228, 230)), "Botella": ("🍶", (204, 251, 241)),
    "Cafetera": ("☕", (255, 237, 213)), "Zapatillas": ("👟", (220, 252, 231)), "fotografía": ("📷", (224, 231, 255)), "Altavoz": ("🔊", (237, 233, 254)),
    "Manta": ("🧳", (252, 231, 243)), "acuarelas": ("🎨", (254, 249, 195)),
}


def poner_fotos():
    datos.req("POST", "/auth/login", datos.USUARIO)

    def recorrer(lista, ruta, campo):
        for g in lista or []:
            texto = g.get(campo) or ""
            for clave, (e, f) in FOTOS.items():
                if clave.lower() in texto.lower():
                    datos.subir("PUT", ruta.format(g["id"]), dibujo(e, f))
                    break

    def plano(x):
        if isinstance(x, list):
            return x
        return next((v for v in (x or {}).values() if isinstance(v, list)), [])

    ids = json.load(open("/tmp/agendario-manual-ids.json"))
    vistos = {}
    for c in ids["C"].values():
        ficha = datos.req("GET", f"/contacts/{c}") or {}
        for g in ficha.get("giftIdeas", []):
            vistos[g["id"]] = g
    for ruta in ("/gifts/ideas", "/gifts/given"):
        for g in plano(datos.req("GET", ruta)):
            vistos[g["id"]] = g
    recorrer(list(vistos.values()), "/gift-ideas/{}/image", "title")
    recorrer(plano(datos.req("GET", "/gifts-received")), "/gifts-received/{}/image", "description")
    recorrer(plano(datos.req("GET", "/wishes")), "/wishes/{}/image", "title")


def preparar_invitados(ids):
    """Ana apunta a Carla a un regalo entre varios; Marcos elige otro. Devuelve un enlace nuevo por invitado."""
    d = datos.req("GET", f"/wish-lists/{ids['lista']}")
    inv = {}
    for g in d["guests"]:
        enlace = datos.req("POST", f"/wish-lists/{ids['lista']}/guests/{g['id']}/link")["link"]
        inv[g["name"].split()[0]] = (g["id"], enlace.split("#l=")[1])
    W = {w["title"]: w["id"] for w in (datos.req("GET", "/wishes") or []) if "title" in w} or {}
    if not W:
        r = datos.req("GET", "/wishes")
        W = {w["title"]: w["id"] for v in r.values() if isinstance(v, list) for w in v if "title" in w}
    datos.req("POST", "/l/claims", {"wishId": W["Zapatillas de pádel"], "kind": "group", "guestIds": [inv["Carla"][0]], "freeNames": ["Marta"]}, cab={"X-Lista-Token": inv["Ana"][1]})
    datos.req("POST", "/l/claims", {"wishId": W["Libro de fotografía"]}, cab={"X-Lista-Token": inv["Marcos"][1]})
    return inv


def guardar(png, nombre, ancho):
    im = Image.open(io.BytesIO(png)).convert("RGB")
    im = im.resize((ancho, round(im.height * ancho / im.width)), Image.LANCZOS)
    im.save(f"{SALIDA}/{nombre}{SUF}.webp", quality=84, method=6)


def foto(pg, base, nombre, url=None, antes=None, ancho=820, espera=1800):
    if ARGS and nombre not in ARGS:
        return
    try:
        if url is not None:
            pg.goto(base + url); pg.wait_for_timeout(espera)
        if antes:
            antes(pg); pg.wait_for_timeout(1000)
        if base == A and nombre != "app_lista":
            pg.add_style_tag(content=".lg-accessory{display:none!important}"); pg.wait_for_timeout(150)
        guardar(pg.screenshot(), nombre, ancho)
        print("·", nombre)
    except Exception as e:
        fallos.append(f"{nombre}: {str(e)[:250]}")
        print("✗", nombre)


def contexto(br, ids, app, tema="light"):
    comun = dict(color_scheme=tema, locale="es-ES", timezone_id="Europe/Madrid")
    if app:
        c = br.new_context(viewport={"width": 412, "height": 892}, device_scale_factor=2.625, has_touch=True, is_mobile=True, **comun)
        r = c.request.post(S + "/api/auth/login", data={"email": "demo@ejemplo.com", "password": "demo-password-123"}, headers={"Origin": A, "X-Agendario-Client": "app"})
        c.add_init_script(m.PLUGIN + f"localStorage.setItem('agendario.server','{S}');localStorage.setItem('agendario.token','{r.json()['token']}');")
    else:
        c = br.new_context(viewport={"width": 1180, "height": 738}, device_scale_factor=2, **comun)
        c.request.post(S + "/api/auth/login", data={"email": "demo@ejemplo.com", "password": "demo-password-123"}, headers={"Origin": S})
    m.simular(c, ids)
    return c


def al_titulo(texto, margen=100):
    return lambda pg: pg.get_by_role("heading", name=texto).first.evaluate(f"e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-{margen})")


def llamadas(pg):
    m.bajar("Llamadas y apuntes")(pg); pg.wait_for_timeout(300); pg.get_by_text("Llamadas y apuntes").first.click(); pg.wait_for_timeout(600); m.bajar("Llamadas y apuntes", 110)(pg)


def a_copias(pg):
    pg.get_by_text("Copia principal").first.evaluate("e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-(innerWidth>700?150:130))")


def enviar(pg):
    pg.get_by_role("button", name="Reenviar", exact=True).first.click(); pg.wait_for_timeout(700)
    pg.get_by_role("button", name="Crear enlace nuevo").click(); pg.wait_for_timeout(1500)


def etiqueta_trabajo(pg):
    pg.locator("main").get_by_text("Trabajo", exact=True).first.click()


def todo(br):
    ids = json.load(open("/tmp/agendario-manual-ids.json"))
    poner_fotos()
    inv = preparar_invitados(ids)
    ficha = f"/contacts/{ids['C']['Carla Montes']}"
    vistas = {"lista": "/", "ficha": ficha, "fechas": "/upcoming", "efemerides": "/upcoming?vista=efemerides", "regalos": "/gifts",
              "regalados": "/gifts?vista=regalados", "regalos_recibidos": "/gifts?vista=recibidos", "etiquetas": "/tags",
              "duplicados": "/duplicates", "deseos": "/gifts?vista=deseos", "copias": "/settings?tab=copias", "llamadas": ficha}

    for tema, suf in (("light", ""), ("dark", "_oscuro")):
        w = contexto(br, ids, False, tema); p = w.new_page()
        for k in ("lista", "ficha", "fechas", "efemerides", "regalos", "regalados", "regalos_recibidos", "etiquetas", "duplicados", "deseos", "copias"):
            foto(p, S, f"web_{k}{suf}", vistas[k], {"etiquetas": etiqueta_trabajo, "copias": a_copias}.get(k), ancho=1600)
        a = contexto(br, ids, True, tema); p = a.new_page()
        p.on("pageerror", lambda e: fallos.append("error en la app: " + str(e)[:150]))
        for k in ("lista", "ficha", "fechas", "efemerides", "regalos", "regalados", "regalos_recibidos", "etiquetas", "llamadas", "deseos", "copias"):
            foto(p, A, f"app_{k}{suf}", vistas[k], {"llamadas": llamadas, "copias": a_copias}.get(k))

    a = contexto(br, ids, True); p = a.new_page()
    foto(p, A, "app_regalos_ficha", ficha, al_titulo("Regalos"))
    foto(p, A, "hero_app", "/")
    foto(p, A, "privacidad_llamadas", "/call-log")
    foto(p, A, "android_1", f"{ficha}/llamada/{ids['llamada']}")
    foto(p, A, "android_2", "/share-gift?text=https%3A%2F%2Ftienda.example%2Fprismaticos&title=")
    foto(p, A, "regalario_ficha", ficha, al_titulo("Regalos"))
    foto(p, A, "regalario_ideas", "/gifts?vista=ideas")
    foto(p, A, "regalario_regalados", "/gifts?vista=regalados")
    foto(p, A, "regalario_recibidos", "/gifts?vista=recibidos")
    foto(p, A, "regalario_fechas", "/gifts")
    foto(p, A, "regalario_compartir", "/share-gift?text=https%3A%2F%2Ftienda.example%2Fprismaticos&title=")
    foto(p, A, "regalario_app_ocasion", f"/gifts/lists/{ids['lista']}")
    foto(p, A, "regalario_app_revelado", f"/gifts/lists/{ids['revelada']}")

    w = contexto(br, ids, False); p = w.new_page()
    foto(p, S, "hero_web", ficha, ancho=1600)
    foto(p, S, "install_importar", "/import", ancho=1600)

    base = "http://regalos.example"
    def seguir(pg):
        b = pg.get_by_role("button", name="continuar")
        if b.count():
            b.first.click(); pg.wait_for_timeout(1200)

    def invitado(quien, nombre, antes=None):
        c = br.new_context(viewport={"width": 412, "height": 892}, device_scale_factor=2.625, locale="es-ES", is_mobile=True, has_touch=True)
        p = c.new_page()

        def pasos(pg):
            seguir(pg)
            if antes:
                antes(pg)
        foto(p, base, nombre, f"/#l={inv[quien][1]}", pasos)
        c.close()

    def varios(pg):
        pg.get_by_role("button", name="Lo regalo").first.click(); pg.wait_for_timeout(600)
        if not pg.locator("[role=dialog]").count():
            raise Exception("no se abre la ventana")
        pg.get_by_text("Lo regalamos entre varios").click(); pg.wait_for_timeout(300)
        pg.locator("[role=dialog] input[type=checkbox]").first.check()

    def falta(pg):
        pg.get_by_role("button", name="¿Falta alguien?").click(); pg.wait_for_timeout(500)
        pg.get_by_placeholder("Nombre").fill("Marta")
        pg.locator("[role=dialog] textarea").fill("La pareja de Ana. Seguro que quiere participar.")

    invitado("Ana", "regalario_lista")
    invitado("Marcos", "regalario_varios", varios)
    invitado("Carla", "regalario_apuntado")
    invitado("Marcos", "regalario_falta", falta)

    # Al final: crear un enlace nuevo anula el anterior de ese invitado
    p = contexto(br, ids, True).new_page()
    foto(p, A, "regalario_app_enviar", f"/gifts/lists/{ids['lista']}", enviar)


def primero(br):
    c = br.new_context(viewport={"width": 1180, "height": 738}, device_scale_factor=2, locale="es-ES")
    foto(c.new_page(), S, "install_registro", "/", ancho=1600)


if __name__ == "__main__":
    os.makedirs(SALIDA, exist_ok=True)
    m.servir_app()
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=os.environ.get("CHROME") or None, env={**os.environ, "LANG": "es_ES.UTF-8", "LANGUAGE": "es_ES"}, args=["--lang=es-ES", "--host-resolver-rules=MAP regalos.example 127.0.0.1:3002"])
        solo_primero = "primero" in ARGS
        if solo_primero:
            ARGS.remove("primero")
        (primero if solo_primero else todo)(br)
        br.close()
    print("\n".join(fallos) or "Sin fallos")
