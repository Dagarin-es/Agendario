"""
Genera las tres páginas de Agendario Lite (se publican en dagalab.es/agendario-lite/, repositorio Dagarin-es/dagalab) y sus imágenes.
  python3 docs/web/lite/hacer.py
Salida: docs/web/lite-landing.html, lite-completa.html, lite-privacidad.html e img/lite-*.webp
OJO: lite-landing.html se ha retocado a mano después (novedades, estado en Google Play). Volver a ejecutar esto lo pisaría.
"""
import glob, os, re, sys
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.dirname(AQUI)
CAP = os.path.join(WEB, "..", "manual-lite", "img")
RAIZ = os.path.abspath(os.path.join(WEB, "../.."))
SUF = "-v10b"  # cambiar si se rehacen las capturas, para que no salgan las viejas guardadas en el navegador
UP = "https://dagalab.es/agendario-lite/img/"
INICIO = "https://dagalab.es/agendario-lite/"
COMPLETA = INICIO + "completa/"
PRIVACIDAD = INICIO + "privacidad/"
APK = "https://github.com/Dagarin-es/Agendario/releases/download/Agendario-lite/Agendario-lite.apk"
MANUAL = "https://dagalab.es/agendario-lite/manual/Agendario-Lite-Manual.pdf"
CORREO = "agendario@dagalab.es"
ICONO = open(os.path.join(RAIZ, "apps/web/src/assets/lite-icono.svg")).read()
ICONO = re.sub(r"<\?xml[^>]*>", "", ICONO).strip()
usadas = set()
PASTILLA = '<a class="dagalab" href="https://dagalab.es/" title="Un proyecto de DagaLab" style="display:flex;align-items:center;gap:10px;width:fit-content;background:#fff;border:1px solid #dde1ee;border-radius:999px;padding:8px 18px;margin:MARGEN;text-decoration:none;box-shadow:0 8px 20px -12px rgba(30,27,75,.35)"><span style="color:#4a5070;font-size:16px;font-weight:600;line-height:1;white-space:nowrap">Parte de</span><img src="LOGO" alt="DagaLab" style="display:block;height:30px;width:auto;margin:0"></a>'
DAGALAB = re.search(r'<a class="dagalab".*?<img src="(data:[^"]+)"', open(os.path.join(WEB, "lite-landing.html"), encoding="utf-8").read(), re.S).group(1)


def pastilla(centrada):
    """Pastilla «Parte de DagaLab» con enlace a dagalab.es; va arriba en todas las páginas."""
    margen = "0 auto 18px" if centrada else "0 0 18px 0"
    return PASTILLA.replace("MARGEN", margen).replace("LOGO", DAGALAB)


def img(nombre):
    usadas.add(nombre)
    return f"{UP}lite-{nombre}{SUF}.webp"


def movil(nombre, alt, clase=""):
    return f'<div class="movil {clase}"><img src="{img(nombre)}" alt="{alt}" loading="lazy" width="600" height="1299"></div>'


CSS = """
#agl{--co:#c2410c;--co-d:#9a3412;--cl:#fb7a59;--ar:#fff8f1;--ar2:#ffefe2;--ink:#3a1d12;--mut:#7a5b4e;--cho:#4a2114;--am:#fbbf24;--line:#f6dfcf;
 font-family:"Inter",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink);background:var(--ar);line-height:1.6;font-size:17px;overflow-x:clip;-webkit-font-smoothing:antialiased;text-align:left}
#agl *,#agl *::before,#agl *::after{box-sizing:border-box}
#agl h1,#agl h2,#agl h3{font-family:inherit;color:var(--ink);line-height:1.15;margin:0;letter-spacing:-.02em;font-weight:800;text-transform:none}
#agl p{margin:0 0 1em}
#agl a{color:var(--co);text-decoration:none}
#agl img,#agl svg{max-width:100%}
#agl img{display:block;height:auto}
#agl .wrap{max-width:1140px;margin:0 auto;padding:0 22px}
#agl section{padding:84px 0;position:relative}
#agl .eyebrow{display:inline-block;font-size:13px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--co);background:var(--ar2);padding:6px 13px;border-radius:99px;margin-bottom:16px}
#agl .h2{font-size:clamp(29px,4vw,44px);margin-bottom:16px}
#agl .lead{font-size:clamp(17px,1.6vw,20px);color:var(--mut);max-width:700px}
#agl .center{text-align:center}#agl .center .lead{margin-left:auto;margin-right:auto}
#agl a.btn,#agl a.btn:visited{display:inline-flex;align-items:center;justify-content:center;gap:9px;font-weight:800;font-size:16px;line-height:1.2;padding:15px 25px;border-radius:99px;text-decoration:none!important;transition:transform .15s}
#agl a.btn:hover{transform:translateY(-2px)}
#agl a.btn-am{background:var(--am)!important;color:var(--ink)!important}
#agl a.btn-co{background:var(--co)!important;color:#fff!important}
#agl a.btn-li{border:2px solid var(--co);color:var(--co)!important;background:transparent!important}
#agl a.btn-bl{border:2px solid rgba(255,255,255,.5);color:#fff!important;background:transparent!important}
#agl .cta{display:flex;flex-wrap:wrap;gap:12px;margin:26px 0 14px}
#agl .center .cta{justify-content:center}

#agl .nav{position:sticky;top:0;z-index:50;background:rgba(255,248,241,.92);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid var(--line)}
#agl .nav .wrap{display:flex;align-items:center;gap:18px;height:64px}
#agl .brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:18px;color:var(--ink);white-space:nowrap}
#agl .brand svg{width:36px;height:36px;border-radius:9px;flex-shrink:0}
#agl .links{display:flex;gap:20px;margin-left:auto;font-size:15px;font-weight:600;white-space:nowrap}
#agl .links a{color:var(--mut)}#agl .links a:hover,#agl .links a.on{color:var(--co)}
#agl .nav a.btn{padding:9px 17px;font-size:14px}
#agl .menu{all:unset;display:none;cursor:pointer;width:40px;height:40px;border-radius:12px;border:1px solid var(--line);text-align:center;font-size:21px;line-height:40px}
@media(max-width:960px){#agl .links{display:none}#agl .menu{display:block}#agl .nav a.btn{margin-left:auto}
 #agl .nav.open .links{display:flex;flex-direction:column;gap:0;position:absolute;top:64px;left:0;right:0;background:#fff;padding:6px 22px 14px;border-bottom:1px solid var(--line)}
 #agl .nav.open .links a{padding:12px 0;border-bottom:1px solid var(--line)}}
@media(max-width:420px){#agl .nav .wrap{gap:10px;padding:0 14px}#agl .brand{font-size:16px}#agl .nav a.btn{padding:8px 13px}}

#agl .hero{background:linear-gradient(160deg,#4a2114 0%,#7c2d12 50%,#c2410c 100%);color:#fff;border-radius:0 0 42px 42px;padding:64px 0 0;overflow:hidden}
#agl .hero .wrap{display:grid;grid-template-columns:1fr 1fr;gap:34px;align-items:center}
#agl .hero h1{color:#fff;font-size:clamp(38px,5.4vw,64px);margin:18px 0 18px}
#agl .hero h1 em{font-style:normal;color:var(--am)}
#agl .hero p{color:#ffe6d9;font-size:19px;max-width:520px}
#agl .hero .logo svg{width:96px;height:96px;border-radius:24px;display:block}
#agl .hero .mini{font-size:14px;color:#ffd9c6;margin:0 0 56px}
#agl .abanico{position:relative;height:560px;align-self:end}
#agl .abanico .movil{position:absolute;width:44%;max-width:236px;bottom:-60px}
#agl .abanico .a{left:2%;transform:rotate(-8deg);bottom:-100px}
#agl .abanico .c{right:2%;transform:rotate(8deg);bottom:-100px}
#agl .abanico .b{left:50%;transform:translateX(-50%);bottom:-40px;z-index:2;width:50%;max-width:262px}
@media(max-width:900px){#agl .hero{text-align:center;padding-top:40px}#agl .hero .wrap{grid-template-columns:1fr}#agl .hero .logo svg{margin:0 auto}#agl .hero p{margin-left:auto;margin-right:auto}#agl .hero .cta{justify-content:center}#agl .hero .mini{margin-bottom:0}#agl .abanico{height:430px;max-width:520px;width:100%;margin:0 auto}}
@media(max-width:460px){#agl .abanico{height:350px}}

#agl .movil{border:7px solid #1d0f0a;border-radius:34px;overflow:hidden;background:#fff}
#agl .movil img{width:100%}

#agl .bento{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-top:40px}
#agl .card{background:#fff;border:1px solid var(--line);border-radius:22px;padding:22px}
#agl .card i{font-style:normal;font-size:28px;display:block;line-height:1.2}
#agl .card h3{font-size:18px;margin:10px 0 6px}
#agl .card p{font-size:15px;color:var(--mut);margin:0;line-height:1.5}
#agl .card.big{grid-column:span 2;grid-row:span 2;background:linear-gradient(160deg,#ffefe2,#fff);display:flex;flex-direction:column;padding:28px 28px 0;overflow:hidden}
#agl .card.big h3{font-size:25px}
#agl .card.big .movil{width:230px;margin:20px auto -190px;border-bottom:0}
#agl .card.big .tapa{height:250px;margin-top:auto;overflow:hidden}
#agl .card.big .tapa .movil{margin-bottom:0}
@media(max-width:900px){#agl .bento{grid-template-columns:repeat(2,1fr)}#agl .card.big{grid-column:span 2;grid-row:span 1}}
@media(max-width:520px){#agl .bento{grid-template-columns:1fr}#agl .card.big{grid-column:span 1}}

#agl .fila{display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:center;margin-top:70px}
#agl .fila:first-of-type{margin-top:40px}
#agl .fila h3{font-size:clamp(24px,2.6vw,32px);margin-bottom:12px}
#agl .fila p{color:var(--mut)}
#agl .fila .dos{display:flex;justify-content:center;align-items:flex-start;gap:16px}
#agl .fila .dos .movil{width:48%;max-width:250px}
#agl .fila .dos .movil+.movil{margin-top:40px}
#agl .fila:nth-of-type(even) .texto{order:2}
#agl ul.ok{list-style:none!important;margin:14px 0 0!important;padding:0!important}
#agl ul.ok li{position:relative;padding:6px 0 6px 30px;margin:0}
#agl ul.ok li::before{content:"✓";position:absolute;left:3px;color:var(--co);font-weight:800}
@media(max-width:860px){#agl .fila{grid-template-columns:1fr;gap:26px}#agl .fila:nth-of-type(even) .texto{order:0}}

#agl .oscuro{background:var(--cho);color:#ffe6d9;border-radius:42px;margin:0 12px}
#agl .oscuro h2,#agl .oscuro h3{color:#fff}
#agl .oscuro h2 em{font-style:normal;color:var(--am)}
#agl .oscuro .lead,#agl .oscuro .card p{color:#f1d3c4}
#agl .oscuro .eyebrow{background:rgba(255,255,255,.1);color:var(--am)}
#agl .oscuro .card{background:rgba(255,255,255,.07);border-color:rgba(255,255,255,.13)}
#agl .oscuro a:not(.btn){color:var(--am)}
#agl .tres{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:36px}
@media(max-width:820px){#agl .tres{grid-template-columns:1fr}}

#agl .tira{display:flex;gap:18px;overflow-x:auto;padding:30px 22px 18px;scroll-snap-type:x mandatory}
#agl .tira figure{flex:0 0 232px;margin:0;scroll-snap-align:center}
#agl .tira figcaption{text-align:center;font-size:14px;font-weight:600;color:var(--mut);margin-top:10px}

#agl ol.pasos{list-style:none!important;counter-reset:p;margin:30px auto 0!important;padding:0!important;max-width:720px;text-align:left}
#agl ol.pasos li{counter-increment:p;position:relative;padding:16px 18px 16px 66px;background:#fff;border:1px solid var(--line);border-radius:18px;margin:0 0 12px}
#agl ol.pasos li::before{content:counter(p);position:absolute;left:18px;top:15px;width:32px;height:32px;border-radius:50%;background:var(--co);color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:15px}
#agl .nota{max-width:720px;margin:16px auto 0;background:var(--ar2);border-radius:16px;padding:16px 18px;font-size:15px;text-align:left}

#agl .caja{border:2px dashed var(--cl);border-radius:30px;background:#fff;padding:44px 26px;text-align:center}
#agl details{background:#fff;border:1px solid var(--line);border-radius:16px;padding:0 20px;margin:0 auto 10px;max-width:780px}
#agl summary{cursor:pointer;font-weight:700;padding:16px 0}
#agl details p{color:var(--mut)}

#agl .tabla{margin-top:34px;background:#fff;border:1px solid var(--line);border-radius:22px;overflow:hidden}
#agl table{width:100%;border-collapse:collapse;margin:0!important;border:0!important;font-size:16px;table-layout:fixed}
#agl th,#agl td{padding:13px 16px!important;border:0!important;border-bottom:1px solid var(--line)!important;text-align:center;vertical-align:middle;background:transparent!important;color:var(--ink)}
#agl th:first-child,#agl td:first-child{text-align:left;width:56%}
#agl thead th{background:var(--ar2)!important;font-weight:800}
#agl tbody tr:last-child td{border-bottom:0!important}
#agl td.si{color:var(--co);font-weight:800;font-size:19px}#agl td.no{color:#c9aa9c}
@media(max-width:560px){#agl table{font-size:14px}#agl th,#agl td{padding:11px 8px!important}}

#agl .texto-legal{max-width:760px}
#agl .texto-legal h2{font-size:23px;margin:36px 0 10px}
#agl .texto-legal ul{padding-left:20px;margin:0 0 1em}

#agl footer{background:var(--cho);color:#e9cabb;padding:46px 0;font-size:15px;margin-top:70px}
#agl footer a{color:#ffe6d9}
#agl footer .links2{display:flex;flex-wrap:wrap;gap:10px 22px;margin-bottom:16px}
"""

SCRIPT = """<script>(function(){var r=document.getElementById('agl');if(!r)return;var n=r.querySelector('.nav');
r.querySelector('.menu').addEventListener('click',function(){n.classList.toggle('open')});
r.querySelectorAll('.links a').forEach(function(a){a.addEventListener('click',function(){n.classList.remove('open')})});
var f=document.querySelector('link[rel*="icon"]')||document.head.appendChild(Object.assign(document.createElement('link'),{rel:'icon'}));
var s=r.querySelector('.brand svg');if(s){var c=s.cloneNode(true);c.setAttribute('xmlns','http://www.w3.org/2000/svg');f.type='image/svg+xml';f.href='data:image/svg+xml,'+encodeURIComponent(c.outerHTML)}})();</script>"""


def pagina(fichero, titulo, enlaces, cuerpo):
    nav = "".join(f'<a href="{h}">{t}</a>' for t, h in enlaces)
    html = f"""<!--
  AGENDARIO LITE · {titulo}
  Pega TODO este fichero en un widget «HTML» (plantilla «Elementor Canvas»).
  Imágenes y manual: repositorio Dagarin-es/dagalab, carpeta agendario-lite/ (img/ y manual/).
  Se genera con docs/web/lite/hacer.py: no lo edites a mano.
-->
<div id="agl">
<style>{CSS}</style>
<header class="nav"><div class="wrap"><a class="brand" href="{INICIO}">{ICONO}<span>Agendario Lite</span></a>
<nav class="links">{nav}</nav><a class="btn btn-co" href="{APK}">Descargar</a><button type="button" class="menu" aria-label="Menú">☰</button></div></header>
{cuerpo}
<footer><div class="wrap"><div class="links2">
<a href="{INICIO}">Agendario Lite</a><a href="{COMPLETA}">De Lite a Agendario</a><a href="{MANUAL}">Manual (PDF)</a><a href="{PRIVACIDAD}">Privacidad</a>
<a href="https://dagalab.es/agendario/">Agendario completo</a><a href="https://github.com/Dagarin-es/Agendario">Código en GitHub</a><a href="mailto:{CORREO}">{CORREO}</a></div>
<div>Gratis y de código abierto (AGPL-3.0). Hecho por Daniel · <a href="https://dagarin.es">dagarin.es</a>. Android es una marca de Google.</div></div></footer>
{SCRIPT}
</div>
"""
    open(os.path.join(WEB, fichero), "w").write(html)


# ---------------------------------------------------------------- Portada
tarjetas = [
    ("🎂", "Fechas", "Cumpleaños, aniversarios y santos, en un calendario que te dice qué regalos faltan."),
    ("⏰", "Avisos", "«Llamar a Ana el jueves». Suena a su hora, también sin internet."),
    ("📝", "Diario", "Apunta lo que hablasteis. Con fotos, archivos, recordatorios..."),
    ("🗓️", "Citas", "Con quién, dónde y cómo llegar. Y al terminar, en qué quedasteis."),
    ("🏷️", "Etiquetas", "Familia, trabajo, pádel… con subetiquetas y colores."),
    ("🧹", "Sin líos", "Junta duplicados, recupera lo borrado y mira el historial."),
    ("📤", "Compartir", "Manda una ficha en texto, PDF o tarjeta, solo con lo que elijas."),
    ("🌙", "A tu gusto", "Claro u oscuro, colores y gestos con el dedo."),
]
bento = f"""<div class="card big"><i>🎁</i><h3>Regalos, sin olvidos ni repeticiones</h3><p>Apunta la idea cuando se te ocurre, marca lo comprado y guarda lo que regalaste y lo que te regalaron.</p>
<div class="tapa">{movil("ideas", "Ideas de regalo")}</div></div>""" + "".join(f'<div class="card"><i>{i}</i><h3>{t}</h3><p>{d}</p></div>' for i, t, d in tarjetas)


def fila(eyebrow, titulo, texto, puntos, a, b, alt):
    li = "".join(f"<li>{p}</li>" for p in puntos)
    return f"""<div class="fila"><div class="texto"><span class="eyebrow">{eyebrow}</span><h3>{titulo}</h3><p>{texto}</p><ul class="ok">{li}</ul></div>
<div class="dos">{movil(a, alt)}{movil(b, alt)}</div></div>"""


filas = (
    fila("Contactos", "Una ficha que da gusto abrir", "Foto, portada y todo lo de esa persona en el mismo sitio. Llamas, escribes por WhatsApp o mandas un correo con un toque.",
         ["Teléfonos, correos, redes y direcciones en el mapa", "Relaciones: pareja, hijos, amigos, compañeros", "Favoritos, etiquetas y búsqueda rápida"], "ficha", "lista", "Ficha y lista de contactos")
    + fila("Fechas y citas", "Que no se te vuelva a pasar un cumpleaños", "El calendario junta las fechas de todos y te avisa con tiempo si todavía no tienes regalo.",
           ["Avisos a 30, 15 y 7 días, y cada día en la semana del cumpleaños", "Citas con aviso y botón para llegar", "Tus efemérides: viajes, mudanzas, ascensos…"], "fechas", "efemerides", "Calendario y efemérides")
    + fila("Regalos", "La idea de mayo sigue ahí en diciembre", "Comparte un producto desde Amazon u otra tienda y la Lite guarda el nombre, la foto y el precio. Hasta el enlace para comprarlo directamente.",
           ["Idea, comprado y regalado, con estrellas y foto", "Lo que te han regalado y quién fue", "Tu lista de deseos y los gustos de cada persona"], "compartir-idea", "regalados", "Regalos")
    + fila("Diario", "Acuérdate de lo que importa", "Antes de volver a ver a alguien, mira de qué hablasteis la última vez.",
           ["Apuntes de reuniones y mensajes, con adjuntos", "Todas tus últimas notas juntas", "Avisos enlazados con cada persona"], "ficha-apuntes", "avisos", "Apuntes y avisos")
)

tira = "".join(f'<figure>{movil(n, t)}<figcaption>{t}</figcaption></figure>' for n, t in [
    ("regalos", "A quién le toca"), ("citas", "Citas"), ("etiquetas", "Etiquetas"), ("duplicados", "Duplicados"), ("recibidos", "Recibidos"),
    ("deseos", "Mis deseos"), ("buscar", "Búsqueda"), ("apariencia", "Colores"), ("oscuro-lista", "Modo oscuro"), ("oscuro-ficha", "También la ficha")])

portada = f"""
<div class="hero"><div class="wrap"><div>
<div class="logo">{ICONO}</div>
<h1>Tu agenda, en tu móvil.<br><em>Y solo tuya.</em></h1>
<p>Contactos, cumpleaños, regalos, citas y avisos en una sola app. Sin cuentas, sin servidores y sin que nadie más la vea.</p>
<div class="cta"><a class="btn btn-am" href="{APK}">⬇ Descargar para Android</a><a class="btn btn-bl" href="{MANUAL}">Ver el manual</a></div>
<p class="mini">Gratis · Sin anuncios · Sin registro · En castellano</p></div>
<div class="abanico">{movil("lista", "Lista de contactos", "a")}{movil("fechas", "Calendario de fechas", "c")}{movil("ficha", "Ficha de un contacto", "b")}</div></div></div>

<section id="funciones"><div class="wrap center"><span class="eyebrow">Todo en una app</span><h2 class="h2">Mucho más que una agenda</h2>
<p class="lead">La del móvil guarda teléfonos. Agendario Lite recuerda además lo que no quieres olvidar de cada persona.</p></div>
<div class="wrap"><div class="bento">{bento}</div></div></section>

<section style="padding-top:0"><div class="wrap">{filas}</div></section>

<section id="privacidad" class="oscuro"><div class="wrap center"><span class="eyebrow">Privacidad</span>
<h2 class="h2">Tus contactos <em>no salen de tu móvil</em></h2>
<p class="lead">No hay «nube de Agendario». El autor no recibe ni un dato: no podría aunque quisiera.</p></div>
<div class="wrap"><div class="tres">
<div class="card"><i>🔒</i><h3>Sin cuentas</h3><p>Instalas y empiezas. No pide correo, teléfono ni contraseña para entrar.</p></div>
<div class="card"><i>🚫</i><h3>Sin anuncios ni rastreadores</h3><p>Nada de publicidad, estadísticas de uso ni venta de datos.</p></div>
<div class="card"><i>📵</i><h3>Permisos, los justos</h3><p>No pide tus contactos, llamadas, mensajes ni tu galería.</p></div>
<div class="card"><i>✈️</i><h3>Funciona sin internet</h3><p>Solo se conecta para direcciones, mapas, enlaces de tiendas y tus copias.</p></div>
<div class="card"><i>🔑</i><h3>Copias cifradas</h3><p>Salen del móvil ya cerradas con tu contraseña. Ni Google puede abrirlas.</p></div>
<div class="card"><i>🔓</i><h3>Código abierto</h3><p>Cualquiera puede mirar qué hace la app, línea a línea.</p></div>
</div><p class="center" style="margin:26px 0 0"><a href="{PRIVACIDAD}">Leer la política de privacidad →</a></p></div></section>

<section id="copias"><div class="wrap"><div class="fila" style="margin-top:0"><div class="texto"><span class="eyebrow">Copias de seguridad</span><h3>Si pierdes el móvil, no pierdes tu gente</h3>
<p>Conecta tu Google Drive una vez y la app se encarga: cuando toca, hace la copia al abrirla. En el móvil nuevo, la recuperas en un minuto.</p>
<ul class="ok"><li>Copia automática cada día, semana o mes</li><li>La app solo ve sus propias copias, no tus archivos</li><li>¿Sin Google? Copia en un fichero y guárdalo donde quieras</li><li>Tus contactos en .vcf cuando quieras, para llevarlos a otra agenda</li></ul></div>
<div class="dos">{movil("drive-listo", "Copia en Google Drive")}{movil("drive-copias", "Copias en Drive y en un fichero")}</div></div></div></section>

<section style="padding:20px 0"><div class="wrap center"><h2 class="h2">Échale un vistazo</h2></div><div class="tira">{tira}</div></section>

<section id="instalar"><div class="wrap center"><span class="eyebrow">Instalación</span><h2 class="h2">En marcha en dos minutos</h2>
<p class="lead">En breve estará en Google Play Store; mientras tanto, se descarga desde aquí. Necesitas un móvil Android.</p>
<ol class="pasos">
<li>Desde el móvil, pulsa <b>Descargar</b> y abre el archivo cuando termine.</li>
<li>Si Android lo pide, permite instalar desde tu navegador (solo esta vez) y pulsa <b>Instalar</b>.</li>
<li>Abre Agendario Lite e importa tus contactos con un fichero .vcf, o créalos a mano.</li></ol>
<div class="nota"><b>¿Tienes un Samsung y no te deja?</b> Desactiva un momento <i>Ajustes → Seguridad y privacidad → Bloqueador automático</i>. En el manual está explicado paso a paso.</div>
<div class="cta"><a class="btn btn-co" href="{APK}">⬇ Descargar para Android</a><a class="btn btn-li" href="{MANUAL}">Manual (PDF)</a></div>
<p style="font-size:14px;color:var(--mut)">La Lite tiene su propia agenda: no cambia los contactos del móvil ni los de WhatsApp.</p></div></section>

<section style="padding-top:0"><div class="wrap"><div class="caja"><h2 class="h2">¿Se te queda corta?</h2>
<p class="lead" style="margin:0 auto">Agendario completo funciona en el ordenador y en el móvil con tu propio servidor, apunta las llamadas solo y mucho más. Migra fácilmente a la versión completa. Tus datos, siempre tuyos.</p>
<div class="cta" style="justify-content:center"><a class="btn btn-co" href="{COMPLETA}">Ver qué ganas →</a></div></div></div></section>

<section id="dudas" style="padding-top:0"><div class="wrap"><div class="center"><h2 class="h2">Preguntas frecuentes</h2></div>
<details><summary>¿Es gratis de verdad?</summary><p>Sí. Sin versión de pago, sin límites y sin anuncios.</p></details>
<details><summary>¿Mis contactos aparecerán en el teléfono y en WhatsApp?</summary><p>No. La Lite guarda su propia agenda y no escribe en la del móvil. Desde sus fichas sí puedes llamar o abrir WhatsApp.</p></details>
<details><summary>¿Puedo usarla en dos móviles a la vez?</summary><p>No se sincronizan entre sí. Para eso está Agendario completo.</p></details>
<details><summary>¿Y en iPhone?</summary><p>De momento solo Android.</p></details>
<details><summary>¿Cómo la actualizo?</summary><p>Descarga la versión nueva desde esta página e instálala encima: tus datos se conservan.</p></details>
<details><summary>¿Qué pasa si olvido la contraseña de las copias?</summary><p>Que esas copias no se pueden abrir. Apúntala en un sitio seguro. La agenda del móvil sigue funcionando y puedes hacer copias nuevas con otra contraseña.</p></details>
</div></section>
"""
pagina("lite-landing.html", "Portada (dagalab.es/agendario-lite)",
       [("Funciones", "#funciones"), ("Privacidad", "#privacidad"), ("Copias", "#copias"), ("Instalar", "#instalar"), ("La completa", COMPLETA)], portada)

# ---------------------------------------------------------------- De Lite a Agendario
S, N = '<td class="si">✓</td>', '<td class="no">—</td>'
comunes = ["Contactos, etiquetas, favoritos y relaciones", "Fechas, efemérides y citas", "Regalos y lista de deseos", "Avisos, apuntes y adjuntos", "Duplicados, historial y papelera", "Copias cifradas"]
solo = ["Web en el ordenador", "Registro automático de llamadas", "Sincronización con móvil, Mac, Fastmail y Gmail", "Citas en tu calendario (Google, Fastmail…)",
        "Listas de deseos con enlace para invitados", "Proyectos", "Varios usuarios, cada uno con su agenda", "Funciona sin servidor"]
tabla = "".join(f"<tr><td>{x}</td>{S}{S}</tr>" for x in comunes) + "".join(f"<tr><td>{x}</td>{N}{S}</tr>" for x in solo[:-1]) + f"<tr><td>{solo[-1]}</td>{S}{N}</tr>"
gana = [
    ("💻", "En el ordenador", "Tu agenda en el navegador, con los mismos datos que el móvil. Escribir con teclado se agradece."),
    ("📞", "Las llamadas se apuntan solas", "Quién, cuándo y cuánto duró. Y puedes anotar mientras hablas o al colgar."),
    ("🔄", "Una sola agenda en todas partes", "Con la agenda del móvil y del Mac (CardDAV), con Fastmail y hacia Gmail."),
    ("🗓️", "Tu calendario de siempre", "Las citas van a Google Calendar, Fastmail u otro calendario CalDAV."),
    ("🌟", "Listas de deseos para invitados", "Mandas un enlace, cada uno elige qué regalarte y tú no te enteras hasta después."),
    ("🗂️", "Proyectos", "Una bitácora por asunto: citas, llamadas, notas y pendientes, con informe en PDF."),
    ("👨‍👩‍👧", "Para toda la casa", "Varios usuarios en el mismo servidor; cada uno solo ve lo suyo."),
    ("🛟", "Copias sin pensar", "Programadas a tu NAS o a Google Drive, aunque no abras la app."),
]
completa = f"""
<div class="hero" style="padding:56px 0 60px"><div class="wrap" style="display:block;text-align:center">
{pastilla(True)}
<span class="eyebrow" style="background:rgba(255,255,255,.12);color:#fbbf24">De Lite a Agendario</span>
<h1>Cuando se te quede pequeña,<br><em>te llevas todo.</em></h1>
<p style="margin:0 auto;max-width:640px">Agendario es la versión completa: la misma idea, con tu propio servidor. Sigue siendo gratis y tus datos siguen siendo tuyos.</p>
<div class="cta" style="justify-content:center"><a class="btn btn-am" href="#pasar">Cómo pasar mis datos</a><a class="btn btn-bl" href="https://dagalab.es/agendario/">Conocer Agendario</a></div></div></div>

<section id="ganas"><div class="wrap center"><span class="eyebrow">Qué ganas</span><h2 class="h2">Lo que la Lite no puede hacer sola</h2>
<p class="lead">Casi todo esto necesita un sitio encendido que trabaje cuando tu móvil no está mirando.</p></div>
<div class="wrap"><div class="bento">{"".join(f'<div class="card"><i>{i}</i><h3>{t}</h3><p>{d}</p></div>' for i, t, d in gana)}</div></div></section>

<section id="comparar" style="padding-top:0"><div class="wrap center"><span class="eyebrow">Comparativa</span><h2 class="h2">Lado a lado</h2></div>
<div class="wrap" style="max-width:860px"><div class="tabla"><table><thead><tr><th></th><th>Lite</th><th>Agendario</th></tr></thead><tbody>{tabla}</tbody></table></div></div></section>

<section id="necesitas" class="oscuro"><div class="wrap center"><span class="eyebrow">Sin letra pequeña</span><h2 class="h2">Qué necesitas <em>de verdad</em></h2>
<p class="lead">Agendario completo no es «instalar y listo». Hay que montar un servidor y cuidarlo.</p></div>
<div class="wrap"><div class="tres">
<div class="card"><i>🖥️</i><h3>Un equipo siempre encendido</h3><p>Un miniordenador o un NAS en casa (o un servidor alquilado) que admita Docker.</p></div>
<div class="card"><i>🛠️</i><h3>Ganas de trastear</h3><p>Copiar unos comandos y, para usarlo fuera de casa, configurar una VPN o un dominio con https.</p></div>
<div class="card"><i>🙂</i><h3>Y si no, no pasa nada</h3><p>La Lite no caduca ni se limita. Puedes quedarte en ella todo el tiempo que quieras.</p></div>
</div></div></section>

<section id="pasar"><div class="wrap center"><span class="eyebrow">La mudanza</span><h2 class="h2">Pasar tus datos, en tres pasos</h2>
<p class="lead">Contactos, fotos, fechas, regalos, citas, avisos, apuntes y archivos.</p>
<ol class="pasos">
<li><b>Instala Agendario</b> en tu servidor (versión 2.6.1 o posterior) y crea tu usuario. <a href="https://dagalab.es/agendario/#instalar">Guía de instalación</a>.</li>
<li>En la Lite, abre el menú y pulsa <b>Pasar a Agendario → Crear el fichero</b>. Ponle una contraseña y envíatelo o guárdalo.</li>
<li>En Agendario, ve a <b>Ajustes → Sincronización → Traer de Agendario Lite</b>, elige el fichero, escribe la contraseña, mira lo que trae y confirma.</li></ol>
<div class="nota"><b>Sin riesgo:</b> en Agendario solo se <i>añade</i> a tu usuario, no se borra ni se cambia nada; y la Lite se queda como estaba. Las dos apps pueden estar instaladas a la vez.</div>
<div class="fila" style="max-width:760px;margin-left:auto;margin-right:auto;text-align:left"><div class="texto"><h3>Desde la propia app</h3><p>No hace falta recordar nada: la Lite trae los tres pasos en <b>Pasar a Agendario</b>, en el menú.</p></div><div class="dos">{movil("pasar", "Pasar a Agendario")}</div></div>
<div class="cta" style="justify-content:center;margin-top:50px"><a class="btn btn-co" href="https://dagalab.es/agendario/">Conocer Agendario →</a><a class="btn btn-li" href="{INICIO}">Volver a la Lite</a></div></div></section>
"""
pagina("lite-completa.html", "De Lite a Agendario (dagalab.es/agendario-lite/completa)",
       [("Qué ganas", "#ganas"), ("Comparativa", "#comparar"), ("Qué necesitas", "#necesitas"), ("Cómo pasar", "#pasar"), ("La Lite", INICIO)], completa)

# ---------------------------------------------------------------- Privacidad
privacidad = f"""
<section style="padding-top:44px;padding-bottom:0"><div class="wrap texto-legal">
{pastilla(False)}
<span class="eyebrow">Privacidad</span><h1 class="h2">Política de privacidad de Agendario Lite</h1>
<p style="color:var(--mut)">Última actualización: 27 de diciembre de 2026 · Aplicación <code>es.dagarin.agendario.lite</code></p>
<div class="nota" style="margin:0"><b>En corto:</b> tu agenda se queda en tu móvil. El autor no recibe, no guarda y no puede ver ningún dato tuyo. No hay cuentas, anuncios ni estadísticas de uso.</div>

<h2>Quién responde</h2>
<p>Agendario Lite es un proyecto personal y de código abierto de Daniel (Dagarín). Contacto: <a href="mailto:{CORREO}">{CORREO}</a>.</p>

<h2>Qué datos maneja y dónde están</h2>
<p>Los contactos, fotos, fechas, regalos, citas, avisos, apuntes, archivos y ajustes que tú añades o importas se guardan <b>solo en el almacenamiento privado de la app en tu móvil</b>. No se envían al autor ni a ningún servidor suyo. La copia de seguridad automática de Android está desactivada para la app.</p>

<h2>Cuándo se conecta a internet</h2>
<p>Solo para funciones que tú usas. En cada conexión, el servicio recibe tu dirección IP y los datos técnicos habituales, además de lo que se indica:</p>
<ul>
<li><b>Buscar direcciones</b>: el texto que escribes se envía a Photon (komoot), basado en OpenStreetMap.</li>
<li><b>Ver mapas</b>: se piden las imágenes de la zona que miras a OpenStreetMap, al Instituto Geográfico Nacional o a Esri.</li>
<li><b>Enlaces de regalos</b>: la app abre la página de la tienda para leer el nombre, la foto y el precio. Si es un enlace corto de Google Maps, lo sigue para obtener la dirección.</li>
<li><b>Listas de deseos de otras personas</b>: si abres una, la app habla con el servidor de esa persona.</li>
<li><b>Copia en Google Drive</b>: solo si la conectas (ver abajo).</li>
</ul>
<p>Al llamar, escribir, abrir un mapa o compartir una ficha, los datos pasan a la aplicación que tú eliges, que tiene su propia política.</p>

<h2>Google Drive</h2>
<p>Es opcional. Si la activas, la app pide únicamente el permiso <code>drive.appdata</code>: acceso a una carpeta oculta propia de la aplicación dentro de <b>tu</b> Drive. <b>No puede ver tus documentos, fotos ni ningún otro archivo.</b> También lee la dirección de correo de la cuenta para enseñarte con cuál estás conectado.</p>
<ul>
<li>Las copias se <b>cifran en el móvil</b> con una contraseña que eliges antes de subirse; ni Google ni el autor pueden leer su contenido.</li>
<li>El permiso solo se usa para subir, listar, descargar y borrar esas copias.</li>
<li>La contraseña de las copias se guarda en tu móvil para poder hacerlas solas. No viaja dentro de ellas.</li>
</ul>
<p>El uso que Agendario Lite hace de la información recibida de las API de Google cumple la <a href="https://developers.google.com/terms/api-services-user-data-policy">Política de datos de usuario de los servicios API de Google</a>, incluidos los requisitos de uso limitado. Esos datos no se venden, no se ceden, no se usan para publicidad ni para entrenar modelos de inteligencia artificial, y ninguna persona los lee.</p>

<h2>Permisos de Android</h2>
<ul>
<li><b>Internet</b>: para lo descrito arriba.</li>
<li><b>Notificaciones, alarmas exactas y arranque del móvil</b>: para que los avisos suenen a su hora, también tras reiniciar.</li>
<li><b>Huella o cara</b> (opcional): para desbloquear la app si activas el PIN. La comprueba Android; la app nunca recibe tu huella ni tu cara.</li>
<li><b>Ubicación</b> (opcional): solo para centrar el mapa donde estás cuando lo pides. No se guarda ni se sigue tu posición.</li>
</ul>
<p>No pide acceso a los contactos del móvil, al registro de llamadas, a los mensajes ni a la galería.</p>

<h2>Cómo borrar tus datos</h2>
<ul>
<li><b>En el móvil</b>: desinstala la app, o borra sus datos en los ajustes de Android.</li>
<li><b>Copias en Drive</b>: bórralas desde la app (Ajustes → Copias → Ver y recuperar copias) o en la web de Drive: Configuración → Gestionar aplicaciones → Agendario Lite → Eliminar datos ocultos.</li>
<li><b>Quitar el permiso de Google</b>: «Desconectar» en la app, o en tu cuenta de Google → Seguridad → Conexiones con terceros.</li>
<li><b>Ficheros de copia</b> que hayas guardado o enviado: bórralos donde los dejaste.</li>
</ul>
<p>El autor no tiene datos tuyos que borrar, salvo los correos que le escribas.</p>

<h2>Estas páginas web</h2>
<p>Las páginas de Agendario Lite no usan cookies propias ni de terceros, ni analíticas ni publicidad. La descarga de la aplicación la sirve GitHub, que recibe tu dirección IP como en cualquier descarga y aplica su <a href="https://docs.github.com/es/site-policy/privacy-policies/github-general-privacy-statement">declaración de privacidad</a>.</p>

<h2>Cambios</h2>
<p>Si cambia algo importante, se publicará aquí con su fecha.</p>
</div></section>
"""
pagina("lite-privacidad.html", "Privacidad (dagalab.es/agendario-lite/privacidad)", [("Inicio", INICIO), ("De Lite a Agendario", COMPLETA), ("Manual", MANUAL)], privacidad)

# ---------------------------------------------------------------- Imágenes
os.makedirs(os.path.join(WEB, "img"), exist_ok=True)
for viejo in glob.glob(os.path.join(WEB, "img", "lite-*.webp")):
    os.remove(viejo)
for n in sorted(usadas):
    Image.open(os.path.join(CAP, n + ".jpg")).save(os.path.join(WEB, "img", f"lite-{n}{SUF}.webp"), quality=82, method=6)
print(len(usadas), "imágenes")
