"""
Datos inventados para las capturas del manual. Se ejecuta contra un servidor de Agendario
con la base de datos VACÍA (nunca contra datos reales):  python3 datos.py
Las fechas son relativas a hoy, para que Fechas, Avisos y Regalos salgan siempre con contenido.
"""
import io, json, uuid, datetime, urllib.request, urllib.error, http.cookiejar, os
from PIL import Image, ImageDraw

S = os.environ.get("SERVIDOR", "http://localhost:3002")
B = S + "/api"
USUARIO = {"name": "Daniel", "email": "demo@ejemplo.com", "password": "demo-password-123"}
op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))


def req(m, p, d=None, raw=None, ct="application/json", cab=None):
    data = raw if raw is not None else (json.dumps(d).encode() if d is not None else None)
    h = {"Content-Type": ct, "Origin": S, **(cab or {})}
    r = urllib.request.Request(B + p, method=m, data=data, headers=h)
    try:
        cuerpo = op.open(r).read()
        return json.loads(cuerpo) if cuerpo[:1] in (b"{", b"[") else None
    except urllib.error.HTTPError as e:
        print("✗", m, p, e.code, e.read()[:300])
        return None


def subir(metodo, path, datos, campo="photo", nombre="a.jpg", tipo="image/jpeg"):
    bd = uuid.uuid4().hex
    cuerpo = (f'--{bd}\r\nContent-Disposition: form-data; name="{campo}"; filename="{nombre}"\r\nContent-Type: {tipo}\r\n\r\n').encode() + datos + f"\r\n--{bd}--\r\n".encode()
    return req(metodo, path, raw=cuerpo, ct=f"multipart/form-data; boundary={bd}")


def jpg(im):
    b = io.BytesIO(); im.save(b, "JPEG", quality=90); return b.getvalue()


def paisaje(cielo, sol, a, b, c):
    im = Image.new("RGB", (1500, 500), cielo); d = ImageDraw.Draw(im)
    d.ellipse((1020, 60, 1180, 220), fill=sol)
    d.polygon([(0, 330), (310, 100), (580, 300), (870, 60), (1230, 330), (1500, 190), (1500, 500), (0, 500)], fill=a)
    d.polygon([(0, 380), (400, 270), (800, 370), (1500, 320), (1500, 500), (0, 500)], fill=b)
    d.polygon([(0, 440), (500, 380), (950, 440), (1500, 420), (1500, 500), (0, 500)], fill=c)
    return jpg(im)


def cara(fondo, piel, pelo, ropa):
    S_ = 800; im = Image.new("RGB", (S_, S_), fondo); d = ImageDraw.Draw(im)
    d.ellipse((150, 520, 650, 1050), fill=ropa)
    d.ellipse((225, 130, 575, 520), fill=pelo)
    d.rectangle((350, 440, 450, 560), fill=piel)
    d.ellipse((255, 200, 545, 530), fill=piel)
    d.pieslice((245, 150, 555, 400), 180, 360, fill=pelo)
    for x in (340, 460):
        d.ellipse((x - 14, 340, x + 14, 368), fill=(45, 35, 45))
    d.arc((350, 380, 450, 460), 20, 160, fill=(150, 70, 70), width=11)
    return jpg(im)


hoy = datetime.date.today()
ahora = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0)
def dia(n): return (hoy + datetime.timedelta(days=n)).isoformat()
def cumple(dias, anio): d = hoy + datetime.timedelta(days=dias); return f"{anio}-{d.month:02d}-{d.day:02d}"
def hora(dias, h=0): return (ahora + datetime.timedelta(days=dias, hours=h)).isoformat().replace("+00:00", "Z")


def principal():
    req("POST", "/auth/register", USUARIO)
    req("POST", "/auth/login", USUARIO)
    T = {}
    def tag(k, nombre, color, madre=None):
        T[k] = req("POST", "/tags", {"name": nombre, "color": color, "parentId": T[madre] if madre else None})["id"]
    tag("fam", "Familia", "pink"); tag("ami", "Amigos", "violet"); tag("tra", "Trabajo", "blue")
    tag("cli", "Clientes", "teal", "tra"); tag("pro", "Proveedores", "amber", "tra"); tag("pad", "Pádel", "green", "ami")

    C = {}
    def contacto(nombre, tags=(), org="", cargo="", cumple_=None, tel=None, mail=None, dire=None, webs=(), mas=None):
        p = nombre.split()
        d = {"displayName": nombre, "givenName": p[0], "familyName": " ".join(p[1:]), "organization": org, "jobTitle": cargo,
             "urls": [{"label": a, "value": b} for a, b in webs]}
        if cumple_: d["birthday"] = cumple_
        if tel: d["phones"] = [{"label": "Móvil", "value": tel}]
        if mail: d["emails"] = [{"label": "Personal", "value": mail}]
        if dire: d["addresses"] = [{"label": "casa", "street": dire[0], "city": dire[1], "region": dire[1], "postalCode": dire[2], "country": "España", "lat": dire[3], "lon": dire[4]}]
        d.update(mas or {})
        c = req("POST", "/contacts", d); C[nombre] = c["id"]
        if tags: req("PUT", f"/contacts/{c['id']}/tags", {"tagIds": [T[t] for t in tags]})
        return c["id"]

    MAL = ("Calle Larios 12", "Málaga", "29005", 36.7196, -4.4217)
    SEV = ("Calle Betis 30", "Sevilla", "41010", 37.3836, -6.0019)
    GRA = ("Calle Elvira 8", "Granada", "18010", 37.1790, -3.5985)

    estudio = contacto("Estudio Norte", ("tra",), org="Estudio Norte", tel="952 000 100", mail="hola@estudionorte.example", dire=MAL, webs=[("Web", "https://estudionorte.example")])
    carla = contacto("Carla Montes", ("ami", "pad"), org="Estudio Norte", cargo="Diseñadora", cumple_=cumple(4, 1991), tel="600 214 365", mail="carla@ejemplo.com", dire=MAL,
                     webs=[("Instagram", "https://www.instagram.com/ejemplo/"), ("LinkedIn", "https://www.linkedin.com/in/ejemplo")],
                     mas={"organizationContactId": estudio, "nickname": "Carlita", "notes": "Alérgica a las prisas. Prefiere que la llamen por la tarde."})
    andres = contacto("Andrés Gil", ("tra", "cli"), org="Estudio Norte", cargo="Director", tel="600 111 222", mail="andres@ejemplo.com", cumple_=cumple(40, 1980), mas={"organizationContactId": estudio})
    ana = contacto("Ana Ruiz", ("fam",), cumple_=cumple(12, 1985), tel="600 333 444", mail="ana@ejemplo.com", dire=SEV)
    contacto("Bruno Vega", ("ami",), cumple_=cumple(26, 1990), tel="600 555 666", webs=[("Web", "https://example.com")], dire=GRA)
    contacto("Elena Soto", ("tra", "pro"), org="Imprenta Soto", cargo="Gerente", tel="600 777 888", mail="elena@ejemplo.com", webs=[("Web", "https://example.org")])
    hugo = contacto("Hugo Navarro", ("fam",), cumple_=cumple(19, 2014), dire=SEV)
    contacto("Irene Campos", ("ami",), tel="600 888 999", mail="irene@ejemplo.com", cumple_=cumple(75, 1993))
    contacto("Javier Ortega", ("tra", "cli"), org="Ortega e Hijos", cargo="Compras", tel="600 121 314", dire=MAL)
    lucia = contacto("Lucía Romero", ("fam",), cumple_=cumple(7, 1958), tel="600 151 617", dire=GRA)
    marcos = contacto("Marcos Peña", ("ami", "pad"), tel="600 181 920", mail="marcos@ejemplo.com", cumple_=cumple(55, 1988))
    contacto("Nuria Salas", ("tra",), org="Salas Consultores", tel="600 212 223", mail="nuria@ejemplo.com")
    pablo = contacto("Pablo Herrera", ("ami",), tel="600 242 526")
    contacto("Sofía Blanco", ("fam",), tel="600 272 829", cumple_=cumple(110, 1996))
    contacto("Marcos P.", (), tel="600 181 920")  # posible duplicado
    borrado = contacto("Contacto de prueba", (), tel="600 000 000")
    req("DELETE", f"/contacts/{borrado}")  # para la papelera

    subir("PUT", f"/contacts/{carla}/cover", paisaje((125, 196, 232), (255, 217, 120), (91, 111, 181), (47, 143, 122), (31, 95, 85)))
    subir("PUT", f"/contacts/{ana}/cover", paisaje((250, 205, 180), (255, 240, 200), (150, 110, 170), (190, 110, 120), (110, 70, 110)))
    subir("PUT", f"/contacts/{carla}/photo", cara((253, 230, 200), (236, 184, 150), (90, 52, 40), (67, 56, 202)))
    subir("PUT", f"/contacts/{ana}/photo", cara((200, 225, 250), (244, 200, 166), (60, 40, 35), (190, 70, 100)))
    subir("PUT", f"/contacts/{C['Bruno Vega']}/photo", cara((210, 240, 215), (215, 160, 120), (35, 30, 35), (35, 110, 100)))
    subir("PUT", f"/contacts/{C['Irene Campos']}/photo", cara((240, 215, 245), (245, 205, 175), (170, 100, 50), (120, 60, 150)))
    for n in ("Carla Montes", "Ana Ruiz", "Marcos Peña"):
        req("PUT", f"/contacts/{C[n]}/favorite", {"favorite": True})

    # Llamadas y apuntes (con un adjunto) y avisos
    def apunte(c, tipo, dias, texto, mins=None, canal=""):
        return req("POST", f"/contacts/{c}/interactions", {"kind": tipo, "occurredAt": hora(dias, -2), "durationMin": mins, "channel": canal, "notes": texto})
    llamada = apunte(carla, "call_out", -1, "Quedamos en enviar el presupuesto el lunes.", 8, "600 214 365")
    apunte(carla, "meeting", -9, "Café en el centro. Está pensando en viajar a Japón en primavera.")
    apunte(ana, "call_in", -3, "Quiere que miremos juntos el regalo de mamá.", 12, "600 333 444")
    apunte(marcos, "message", -5, "Partido de pádel el jueves a las 19:00.")
    apunte(andres, "note", -2, "Revisar con él el calendario de entregas.")
    subir("POST", f"/interactions/{llamada['id']}/attachments", paisaje((200, 220, 240), (255, 220, 150), (120, 130, 180), (90, 150, 130), (60, 110, 100)), campo="file", nombre="boceto.jpg")

    def aviso(c, tipo, texto, dias, h=0, **mas):
        req("POST", "/reminders", {"contactId": c, "kind": tipo, "text": texto, "dueAt": hora(dias, h), **mas})
    aviso(carla, "email", "Mandarle el presupuesto", 2, interactionId=llamada["id"])
    aviso(ana, "call", "Hablar del regalo de mamá", 0, 3)
    aviso(marcos, "message", "Confirmar la pista del jueves", -1)
    aviso(C["Elena Soto"], "note", "Revisar las pruebas de imprenta", 6)
    # Llamadas de números que no están en la agenda
    req("POST", "/calls/import", {"calls": [
        {"id": "demo-1", "number": "+34 655 010 203", "type": "in", "at": hora(0, -5), "durationSec": 245},
        {"id": "demo-2", "number": "+34 951 040 506", "type": "out", "at": hora(-2), "durationSec": 96},
    ]})

    # Regalos
    def idea(c, titulo, precio=None, estado="idea", **mas):
        req("POST", f"/contacts/{c}/gift-ideas", {"title": titulo, "priceCents": precio, "status": estado, **mas})
    cum = {"occasion": "birthday", "eventKey": "birthday", "eventLabel": "Cumpleaños"}
    idea(carla, "Lámpara de lectura", 3995, url="https://tienda.example/lampara", notes="En color crema")
    idea(carla, "Guía de Japón", 2450, "bought", givenAt=dia(4), **cum)
    idea(ana, "Curso de cerámica", 6000)
    idea(lucia, "Chal de lana", 3500, "bought", givenAt=dia(7), **cum)
    idea(hugo, "Telescopio infantil", 7990)
    idea(carla, "Auriculares", 5990, "given", givenAt=dia(-190), occasion="other", rating=9, givenNote="Le encantaron")
    idea(ana, "Libro de recetas", 2200, "given", givenAt=dia(-340), occasion="reyes", rating=8)
    idea(marcos, "Paletero de pádel", 4500, "given", givenAt=dia(-60), occasion="birthday", rating=10)
    req("POST", "/gifts/ideas", {"title": "Juego de mesa para la próxima cena", "priceCents": 2995, "status": "idea"})
    def recibido(quien, que, dias, motivo, estrellas):
        req("POST", "/gifts-received", {"description": que, "receivedAt": dia(dias), "occasion": motivo, "rating": estrellas, "contactIds": quien})
    recibido([carla], "Cuaderno de viaje hecho a mano", -150, "birthday", 10)
    recibido([ana, hugo], "Taza pintada por Hugo", -30, "saint_day", 10)
    recibido([marcos], "Botella térmica", -340, "christmas", 7)
    req("PUT", f"/contacts/{carla}/tastes", {"likes": "Café de especialidad, libros ilustrados, plantas.", "dislikes": "Perfumes.", "notes": "Talla M."})

    # Relaciones, fechas y efemérides
    req("POST", f"/contacts/{ana}/relationships", {"relatedContactId": hugo, "type": "child"})
    req("POST", f"/contacts/{carla}/relationships", {"relatedContactId": marcos, "type": "friend"})
    req("POST", f"/contacts/{carla}/dates", {"label": "Aniversario en el estudio", "date": cumple(33, 2019)})
    for titulo, fecha, emo, quien, desc, comentario in [
        ("Primer viaje juntos", cumple(30, 2016), "✈️", [carla, marcos], "Lisboa", "Cuatro días andando sin mapa. El mejor bacalao, en una calle que no supimos volver a encontrar."),
        ("Boda de Ana", "2019-06-22", "💍", [ana], "", ""),
        ("Abrimos el estudio", "2012-03-01", "🏢", [estudio], "", ""),
        ("Nació Hugo", cumple(19, 2014), "👶", [hugo, ana], "", ""),
        ("Camino de Santiago", "2022-09-10", "🥾", [pablo], "Diez días", "")]:
        r = req("POST", "/personal-events", {"title": titulo, "date": fecha, "emoji": emo, "contactIds": quien, "description": desc, "comment": comentario})
        if r and titulo == "Primer viaje juntos":
            subir("PUT", f"/personal-events/{r['id']}/photo", paisaje((255, 190, 150), (255, 235, 180), (170, 100, 130), (120, 80, 120), (70, 50, 90)))

    # Proyectos: uno con bitácora y dos más para la lista
    pr = req("POST", "/projects", {"name": "Reforma del estudio", "description": "Obra de la sala de reuniones y la entrada. Presupuesto cerrado antes de febrero.", "color": "turquoise", "emoji": "🏡", "contactIds": [carla, andres, C["Elena Soto"]]})
    P = pr["id"]
    req("PATCH", f"/interactions/{llamada['id']}", {"projectId": P})
    req("POST", f"/contacts/{andres}/interactions", {"kind": "call_in", "occurredAt": hora(-4), "durationMin": 6, "channel": "600 111 222", "notes": "El carpintero puede empezar el día 15.", "projectId": P})
    req("POST", f"/projects/{P}/notes", {"occurredAt": hora(-6), "text": "Elegido el suelo: roble claro. Pendiente de confirmar metros."})
    def cita(titulo, dias, quien, notas="", resultado=""):
        req("POST", "/appointments", {"title": titulo, "startsAt": hora(dias), "endsAt": hora(dias, 1), "contactIds": quien, "notes": notas, "result": resultado, "projectId": P, "reminderMin": 60, "locationText": "Calle Larios 12, Málaga"})
    cita("Visita de obra", 3, [carla, andres], "Llevar los planos")
    cita("Primera reunión", -12, [carla, andres], resultado="Se aprueba el boceto con dos cambios en la entrada.")
    # Más citas para que Lista, Semana y Mes tengan días con contenido (3.0.0)
    def cita_suelta(titulo, dias, h, dur, quien, lugar="", proyecto=None):
        req("POST", "/appointments", {"title": titulo, "startsAt": hora(dias, h), "endsAt": hora(dias, h + dur), "contactIds": quien, "locationText": lugar, "projectId": proyecto, "reminderMin": 30})
    cita_suelta("Llamar al arquitecto", 0, 2, 1, [carla], "", P)
    cita_suelta("Comida con Ana", 1, 3, 2, [ana], "Restaurante El Pimpi, Málaga")
    cita_suelta("Revisión del presupuesto", 3, 5, 1, [andres], "Oficina de Andrés", P)
    cita_suelta("Cena de empresa", 6, 8, 3, [marcos], "Hotel Larios, Málaga")
    cita_suelta("Entrega de planos", -3, 1, 1, [carla], "Estudio de Carla", P)
    req("POST", "/reminders", {"contactId": None, "kind": "other", "text": "Pedir segundo presupuesto de electricidad", "dueAt": hora(4), "projectId": P})
    req("POST", "/projects", {"name": "Viaje a Lisboa", "description": "Fin de semana largo en primavera.", "color": "orange", "emoji": "✈️", "contactIds": [carla, marcos]})
    viejo = req("POST", "/projects", {"name": "Catálogo de otoño", "color": "violet", "emoji": "🍂", "contactIds": [C["Elena Soto"]]})
    req("PATCH", f"/projects/{viejo['id']}", {"closed": True})

    # Un cambio en una ficha, para que el historial tenga contenido
    req("PATCH", f"/contacts/{carla}", {"jobTitle": "Directora de arte"})

    # Mis deseos: una ocasión con invitados, una lista abierta y una lista ya revelada
    def deseo(titulo, precio, nota=""):
        w = req("POST", "/wishes", {"title": titulo, "priceCents": precio, "notes": nota}); return w["id"]
    W = [deseo(*x) for x in [("Cafetera italiana", 3200, "La de 6 tazas"), ("Zapatillas de pádel", 7995, "Talla 43"), ("Libro de fotografía", 2800), ("Altavoz pequeño", 4900)]]
    req("PUT", "/wishes/public-url", {"url": "https://regalos.example"})
    lista = req("POST", "/wish-lists", {"kind": "occasion", "title": "Mi cumpleaños", "emoji": "🎂", "eventDate": dia(45), "wishIds": W})
    for c in (carla, ana, marcos):
        req("POST", f"/wish-lists/{lista['id']}/guests", {"contactId": c})
    W2 = [deseo("Manta de viaje", 3000), deseo("Juego de acuarelas", 2600)]
    rev = req("POST", "/wish-lists", {"kind": "open", "title": "Siempre apetece", "emoji": "🌟", "wishIds": W2 + W[2:]})
    for n in (carla, ana):
        d = req("POST", f"/wish-lists/{rev['id']}/guests", {"contactId": n})
    for g, w in zip(d["guests"], W2):
        enlace = req("POST", f"/wish-lists/{rev['id']}/guests/{g['id']}/link")["link"]
        req("POST", "/l/claims", {"wishId": w}, cab={"X-Lista-Token": enlace.split("#l=")[1]})
    req("POST", f"/wish-lists/{rev['id']}/reveal")
    # Enlace del invitado para la captura de la página pública
    d = req("GET", f"/wish-lists/{lista['id']}")
    enlace = req("POST", f"/wish-lists/{lista['id']}/guests/{d['guests'][0]['id']}/link")["link"]

    # Copia de seguridad local, contraseña de aplicación y calendario .ics
    req("PUT", "/backup/config", {"enabled": True, "frequency": "daily", "hour": 3, "minute": 30, "keepCount": 7, "dest": {"type": "local"}, "encryptionPassword": "copia-de-ejemplo-123"})
    req("POST", "/backup/run")
    req("POST", "/auth/app-passwords", {"name": "DAVx⁵ del móvil"})
    req("POST", "/calendar/feed/token")
    req("POST", "/admin/users", {"name": "Lucía", "email": "lucia@ejemplo.com", "password": "provisional-123"})

    ids = {"C": C, "T": T, "proyecto": P, "lista": lista["id"], "revelada": rev["id"], "llamada": llamada["id"], "invitado": enlace.split("#l=")[1]}
    destino = os.environ.get("IDS", "/tmp/agendario-manual-ids.json")
    json.dump(ids, open(destino, "w"))
    print("Datos creados:", len(C), "contactos ·", destino)


if __name__ == "__main__":
    principal()
