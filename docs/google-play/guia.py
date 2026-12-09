"""Guía para enviar Agendario Lite a Google Play → docs/google-play/Agendario-Lite-Google-Play.pdf"""
import os
from playwright.sync_api import sync_playwright

AQUI = os.path.dirname(os.path.abspath(__file__))

def pasos(*l):
    return "<ul>" + "".join(f"<li>{x}</li>" for x in l) + "</ul>"

def tabla(filas):
    return "<table>" + "".join(f"<tr><th>{a}</th><td>{b}</td></tr>" for a, b in filas) + "</table>"

H = """<!doctype html><meta charset=utf-8><style>
body{font-family:Inter,system-ui,sans-serif;font-size:10.5pt;line-height:1.5;color:#1f2430;margin:0}
h1{color:#9a3412;font-size:21pt;margin:0 0 4px}
h2{color:#9a3412;font-size:13.5pt;border-bottom:2px solid #fed7aa;padding-bottom:3px;margin:20px 0 8px;break-after:avoid}
ul{list-style:none;padding:0;margin:6px 0}
li{padding:3px 0 3px 22px;position:relative;break-inside:avoid}
li::before{content:"☐";position:absolute;left:2px;font-size:13pt;line-height:1.15;color:#9a3412}
table{border-collapse:collapse;width:100%;margin:6px 0}
th,td{border:1px solid #e5e7eb;padding:5px 8px;text-align:left;vertical-align:top}
th{width:38%;background:#fff7ed;font-weight:600}
tr{break-inside:avoid}
.aviso{background:#fef2f2;border-left:4px solid #dc2626;padding:8px 12px;margin:8px 0;break-inside:avoid}
.nota{background:#f1f5f9;border-radius:6px;padding:8px 12px;margin:8px 0;break-inside:avoid}
code{font-family:ui-monospace,Menlo,monospace;font-size:9pt;background:#f1f5f9;padding:1px 4px;border-radius:4px;word-break:break-all}
</style>
<h1>Agendario Lite en Google Play</h1>
<p>Guía para la prueba cerrada. Ve marcando las casillas en orden. Los nombres de los botones de Play Console pueden variar un poco según el idioma: si algo no te cuadra, mándame una captura.</p>
<div class=aviso><b>Dos cosas antes de tocar nada.</b><br>1. Es una app <b>nueva</b>. El borrador «Agendario» que ya tienes es otra aplicación: no subas nada ahí.<br>2. <b>No subas ningún fichero hasta haber puesto tu propia clave de firma</b> (paso 2). Después ya no se puede deshacer fácilmente.</div>
"""

H += "<h2>1. Crear la aplicación</h2>" + pasos(
    "En play.google.com/console, <b>Crear aplicación</b>.",
    "Nombre: <b>Agendario Lite</b> · Idioma: <b>español (España)</b> · Tipo: <b>Aplicación</b> · <b>Gratuita</b>.",
    "Acepta las declaraciones y créala.")

H += "<h2>2. Poner tu clave de firma (antes de subir nada)</h2>" + """<p>Así la versión de Google y la APK de la web son «la misma app»: se actualizan una sobre otra sin perder datos y Google Drive sigue funcionando. Necesitas el fichero <code>.jks</code>, su contraseña, el alias y un ordenador con Java (en el Mac, el instalador de adoptium.net).</p>""" + pasos(
    "En la app: <b>Protected with Play</b> (o «Integridad de la app») → <b>Distribución en Play Store</b> → <b>Ir a la firma de apps de Play</b>.",
    "<b>Cambiar clave</b> → <b>Proporcionar una copia de tu clave de firma</b>.",
    "Descarga la herramienta <code>pepk.jar</code> y la clave pública de cifrado que te ofrece la pantalla.",
    "Ejecuta en el Terminal la orden que muestre Play Console, cambiando solo la ruta de tu <code>.jks</code>, el alias y el nombre del fichero de salida. Pedirá la contraseña.",
    "Sube el fichero generado.",
    "Comprueba que la huella <b>SHA-1</b> del certificado de firma de la app es:<br><code>07:84:8D:E2:CD:9B:D5:9E:BE:43:BF:B4:5D:E2:60:02:27:5A:53:FF</code>") + \
    """<div class=aviso>Si la huella no es esa, <b>para y mándame una captura</b>.<br>El fichero .jks y su contraseña no me los mandes nunca, ni los subas a ningún otro sitio.</div>"""

H += "<h2>3. Ficha de la tienda</h2><p>En <b>Ficha de Play Store principal</b>. Los textos están en la carpeta <code>textos</code> y las imágenes en <code>imagenes</code>.</p>" + tabla([
    ("Nombre", "1-nombre.txt"), ("Descripción breve", "2-descripcion-corta.txt"), ("Descripción completa", "3-descripcion-completa.txt"),
    ("Icono", "icono-512.png"), ("Gráfico de funciones", "cabecera-1024x500.png"), ("Capturas de teléfono", "las 8 «movil-…», en orden"),
    ("Plegables", "las 8 «plegable…»: la «plegable11» (1:1), la «plegable43» (4:3) y la «plegable1016» (10:16, pantalla exterior)"), ("Tablet de 7 pulgadas", "las 4 «tablet7-…»"), ("Tablet de 10 pulgadas", "las 4 «tablet10-…»")]) + \
    "<p>En <b>Configuración de la tienda</b>:</p>" + tabla([
    ("Tipo / categoría", "Aplicación · Productividad"), ("Correo", "agendario@dagarin.com"), ("Sitio web", "https://dagarin.es/agendario-lite"), ("Teléfono", "déjalo vacío")])

H += "<h2>4. Contenido de la aplicación</h2>" + tabla([
    ("Política de privacidad", "https://dagarin.es/agendario-lite/privacidad"),
    ("Anuncios", "No, mi app no contiene anuncios"),
    ("Acceso a la app", "Todo disponible sin restricciones (no hay inicio de sesión)"),
    ("Clasificación de contenido", "Correo agendario@dagarin.com · categoría «Todas las demás» (utilidad). Responde <b>No</b> a violencia, sexo, lenguaje, drogas, apuestas, compras, interacción entre usuarios y compartir la ubicación con otros"),
    ("Público objetivo", "Solo <b>18 años o más</b>. No está dirigida a niños"),
    ("ID de publicidad", "No"), ("Apps gubernamentales", "No"), ("Funciones financieras", "Mi app no tiene ninguna"), ("Salud", "Mi app no tiene funciones de salud"),
    ("Noticias (si lo pregunta)", "No")])

H += "<h2>5. Seguridad de los datos</h2>" + tabla([
    ("¿Recoge o comparte datos de usuario?", "<b>Sí</b>"), ("¿Cifrados en tránsito?", "Sí"),
    ("Creación de cuentas", "Mi app no permite crear cuentas"),
    ("¿Se puede pedir el borrado? (si lo pregunta)", "Sí · https://dagarin.es/agendario-lite/privacidad"),
    ("Tipos de datos a marcar", "Ubicación → aproximada y precisa<br>Información personal → dirección<br><b>Nada más</b>"),
    ("Para cada uno de los tres", "Recogidos (no compartidos) · <b>procesados de forma efímera: sí</b> · el usuario <b>puede elegir</b> (opcional) · finalidad: <b>funcionalidad de la app</b>")]) + \
    """<div class=nota>Por qué: el buscador de direcciones envía lo que escribes a Photon, y el mapa pide las imágenes de la zona que miras (incluida la tuya si pulsas «mi ubicación»). Los contactos no salen del móvil, y las copias de Drive van cifradas con tu contraseña, así que no se declaran. Es mi lectura de las definiciones de Google; si te piden otra cosa, mándame el aviso.</div>"""

H += "<h2>6. Prueba cerrada</h2>" + pasos(
    "<b>Probar y publicar → Pruebas → Prueba cerrada</b>, y entra en la pista (o créala).",
    "Pestaña <b>Verificadores</b>: crea una lista de correo con las cuentas de Google de tus compañeros (apunta a 15–20) y pon agendario@dagarin.com para los comentarios.",
    "Pestaña <b>Países</b>: España, y los demás donde tengas probadores.",
    "Descarga el paquete: en github.com/Dagarin-es/Agendario/actions/runs/48380857833, abajo, en <b>Artifacts</b>, pulsa <b>Agendario-lite-play</b> (hay que estar identificado en GitHub; caduca a los 30 días). Descomprímelo: dentro está el <code>.aab</code>.",
    "<b>Crear versión</b> → sube el fichero <code>.aab</code>. Notas: <code>4-notas-de-la-version.txt</code>.",
    "Comprueba que dice versión <b>1.0.2 (1000003)</b>, guarda y <b>envía a revisión</b>. Puede tardar unos días.",
    "Cuando esté aprobada, copia el <b>enlace para unirse</b> (pestaña Verificadores) y mándalo.")

H += """<h2>7. Qué tienen que hacer los probadores</h2><div class=nota>Texto para enviarles:<br><br><i>«¿Me ayudas a probar mi app, Agendario Lite? 1) Abre este enlace en el móvil con tu cuenta de Google y pulsa para ser verificador: [ENLACE]. 2) Instálala desde Google Play. 3) Úsala de vez en cuando y <b>no te des de baja ni la desinstales en 14 días</b>. Cualquier fallo o idea, a agendario@dagarin.com.»</i></div>
<p>Hacen falta <b>al menos 12 apuntados durante 14 días seguidos</b>.</p>""" + pasos(
    "Ya hay 12 o más apuntados. Fecha de inicio: ______________",
    "Apuntar lo que te comenten (Google pregunta por ello al final).",
    "Pasados los 14 días: panel de la app → <b>Solicitar acceso a producción</b>. Avísame y preparamos las respuestas.")

H += "<h2>8. Comprobaciones en un móvil con la versión de Google</h2>" + pasos(
    "Si tenías la APK de la web, se actualiza sin perder los datos.",
    "En <b>Avisos</b> sale el recuadro para permitir las alarmas exactas; al activarlo, desaparece.",
    "Crea un aviso a 3 minutos, cierra la app y comprueba que suena a su hora.",
    "Google Drive conecta y hace una copia. (Si falla con una cuenta que no es la tuya: en Google Cloud → <b>Público</b> debe poner «En producción».)",
    "En plegable o tablet en vertical, la ficha no se ve cortada.")

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); pg.set_content(H)
    pg.pdf(path=os.path.join(AQUI, "Agendario-Lite-Google-Play.pdf"), format="A4", print_background=True,
           margin={"top": "16mm", "bottom": "16mm", "left": "16mm", "right": "16mm"})
    b.close()
