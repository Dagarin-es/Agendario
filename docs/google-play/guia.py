"""Guía para enviar Agendario Lite a Google Play → docs/google-play/Agendario-Lite-2.0-revision.pdf"""
import html
import os
from playwright.sync_api import sync_playwright

AQUI = os.path.dirname(os.path.abspath(__file__))

def leer(n):
    return html.escape(open(os.path.join(AQUI, "textos", n)).read().strip())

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
pre{white-space:pre-wrap;font-family:Inter,system-ui,sans-serif;font-size:9.5pt;background:#f8fafc;border:1px solid #e5e7eb;border-radius:6px;padding:10px 12px}
code{font-family:ui-monospace,Menlo,monospace;font-size:9pt;background:#f1f5f9;padding:1px 4px;border-radius:4px;word-break:break-all}
</style>
<h1>Agendario Lite 2.0: enviar a revisión</h1>
<p>Guía para publicar la actualización. Ve marcando las casillas en orden. Los nombres de los botones pueden variar un poco: si algo no te cuadra, mándame una captura.</p>
<div class=nota>Es una <b>actualización</b> de una app que ya está en producción: no hay prueba cerrada ni hay que esperar 14 días, solo la revisión de Google (normalmente de horas a unos días; puede tardar 7 o más).</div>
"""

H += "<h2>1. Descargar el paquete</h2>" + pasos(
    "Con la sesión de GitHub iniciada, abre <code>github.com/Dagarin-es/Agendario/actions/runs/52353847132</code>.",
    "Abajo, en <b>Artifacts</b>, pulsa <b>Agendario-lite-play</b> (caduca a los 30 días).",
    "Descomprímelo: dentro está <code>Agendario-lite-2.0.0.aab</code>.")

H += "<h2>2. Probarla en tu móvil antes de publicarla</h2><p>Con la prueba interna la recibes desde Google Play encima de la 1.1.0, igual que la recibirá la gente. No retrasa la publicación.</p>" + pasos(
    "Antes, en la app: <b>Ajustes → Datos</b>, haz una copia de seguridad.",
    "Play Console → <b>Probar y publicar → Pruebas → Prueba interna → Crear versión</b>.",
    "Sube el <code>.aab</code>. Comprueba que dice <b>2.0.0 (2000001)</b> y pega las notas del punto 4.",
    "<b>Guardar</b> y <b>publicar en prueba interna</b>.",
    "Pestaña <b>Verificadores</b>: una lista con tu cuenta de Google. Copia el enlace para unirse, ábrelo en el móvil, acepta y actualiza desde Google Play (puede tardar un rato en aparecer).") + \
    "<h2>3. Qué comprobar</h2>" + pasos(
    "Los contactos, fotos, fechas, regalos, citas y avisos siguen como estaban.",
    "Mantén pulsada la pantalla de inicio → <b>Widgets → Agendario Lite</b>: pon los cuatro (próximas fechas, efemérides, favoritos, idea de regalo) y tócalos.",
    "<b>Ajustes → Contactos</b>: en «Permisos de la app» salen notificaciones, alarmas exactas, llamar y ubicación.",
    "Activa llamar directamente y llama desde una ficha (con dos SIM, pregunta con cuál).",
    "<b>Etiquetas</b> → toca una → <b>Escribir a todos, uno a uno</b>.",
    "Pon un enlace en una efeméride: sale la imagen o el icono de la web.",
    "Crea un aviso a 3 minutos, cierra la app y comprueba que suena.",
    "Cancela una cita y mira la vista Agenda del calendario.") + \
    "<div class=aviso>Si algo falla, <b>no sigas</b>: mándame una captura. Lo corrijo y saldrá un paquete nuevo.</div>"

H += "<h2>4. Textos</h2><p><b>Notas de la versión</b> (se pegan tal cual, con las marcas):</p><pre>" + leer("4-notas-de-la-version.txt") + "</pre>"

H += "<h2>5. Publicar en producción</h2>" + pasos(
    "Privacidad: confirma que la página ya lleva fecha <b>28 de diciembre</b> y menciona el permiso de teléfono (la publico yo cuando me des el visto bueno). <code>dagalab.es/agendario-lite/privacidad/</code>",
    "<b>Descripción general de publicación</b> → activa la <b>publicación gestionada</b>: así, cuando Google apruebe, eliges tú el momento de publicar.",
    "En la versión de la prueba interna: <b>Promocionar versión → Producción</b>.",
    "Revisa: 2.0.0 (2000001), notas puestas, lanzamiento al <b>100 %</b>. Guarda.",
    "<b>Ficha de Play Store principal</b> → sustituye la descripción completa por la del punto 8 y guarda.",
    "<b>Descripción general de publicación → Enviar cambios a revisión</b>. Si el botón no responde en el Mac, hazlo desde el móvil con datos, como la otra vez.")

H += "<h2>6. Si Play Console pregunta algo</h2>" + tabla([
    ("Seguridad de los datos", "<b>No cambia.</b> El permiso de teléfono solo sirve para marcar y elegir SIM; no se recoge nada."),
    ("Permisos declarados", "Nuevos: <code>CALL_PHONE</code> y <code>READ_PHONE_STATE</code>. No se pide registro de llamadas ni SMS, así que no debería salir ningún formulario."),
    ("Clasificación, anuncios, público", "Sin cambios."),
    ("Capturas", "Sirven las actuales.")])

H += "<h2>7. Cuando Google la apruebe</h2>" + pasos(
    "<b>Descripción general de publicación → Publicar cambios</b>.",
    "Comprueba en tu móvil que Google Play ofrece la 2.0 (puede tardar unas horas).",
    "Avísame: cambio la web (de «llegará pronto» a «ya disponible»).",
    "Manda el correo y el WhatsApp.")

H += "<h2>8. Descripción completa nueva</h2><pre>" + leer("3-descripcion-completa.txt") + "</pre>"

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); pg.set_content(H)
    pg.pdf(path=os.path.join(AQUI, "Agendario-Lite-2.0-revision.pdf"), format="A4", print_background=True,
           margin={"top": "16mm", "bottom": "16mm", "left": "16mm", "right": "16mm"})
    b.close()
