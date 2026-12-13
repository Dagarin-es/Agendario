# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

*(La 2.10.1 recoge lo apuntado el 13-12: enlaces de Google Maps de la app, reconectar cuentas de Gmail y «Revisar conexión», widgets de fechas con la foto de fondo, letra mayor, una columna bajo 3 celdas y modo lista, cristal en los botones de las efemérides y mensaje de «contraseña incorrecta» al importar. Antes, la 2.10.0 recogió los widgets en fichas, Efemérides, sólido/cristal, exportar mis datos, ajustes por función, posponer «dentro de…», PIN y huella, borrar efeméride y fechas por cercanía.)*

- **Calendarios de Google: reconectar, nombre del botón y elegir calendarios** (pedido el 13-12, tras reconectar Gmail):
  1. **Reconectar sin borrar**: hoy, al volver a conectar una cuenta de Gmail, el calendario de Fechas que la usaba no se entera y hay que borrarlo y crearlo de nuevo. Debe poder **reconectarse** (botón «Volver a conectar» / «Revisar conexión» en cada cuenta de calendario de Ajustes › Fechas, y que se reanude solo al reconectar Gmail) sin perder lo que haya, y avisar en la fila si falla.
  2. **Rótulo del botón**: «Añadir cuenta» (Ajustes › Fechas › Calendarios, `Appointments.tsx` ~l.695 y título del diálogo «Añadir cuenta de calendario») no es claro porque lo que hace es usar una cuenta ya conectada en Contactos/Sincronización. Cambiarlo a algo como «Conectar calendario» y explicarlo en el diálogo.
  3. **Elegir qué calendarios aparecen**: hoy se ofrecen todos los calendarios de la cuenta. Poder marcar cuáles se usan (al añadir y luego editando) y que los demás no salgan en el selector de citas ni se traigan eventos de ellos (también en «Traer eventos»). Guardar la elección por cuenta.

- **Error 413 al importar una copia** (13-12): 1) **Mensaje claro**: en `api.ts` (`errorText`) y en las subidas con `fetch` propio (importar `.agendario`/copia de la Lite, restaurar copia, adjuntos, fotos), un 413 que no venga del servidor de Agendario debe decir «El fichero es demasiado grande para el servidor (lo corta el proxy, p. ej. Nginx Proxy Manager). Pide al administrador que suba `client_max_body_size`» en vez de «Error 413»; si lo rechaza Agendario (límite de 600 MB), decir el límite. 2) **Manual y README**: donde se configura Nginx Proxy Manager (`01-que-es.html` «Publicarlo por HTTPS», `11-problemas.html` fila del 413 y README «Publicarlo con Nginx Proxy Manager») sustituir `client_max_body_size 30m;` por el bloque completo de Advanced: `client_max_body_size 700m;`, `proxy_request_buffering off;`, `proxy_read_timeout 600s;`, `proxy_send_timeout 600s;` (explicar que 700m sirve para copias y para importar/restaurar, y que sin ello salen errores). Daniel lo comprobó con una copia de la Lite (`agendario-2026-12-12_2305.tar.gz.age`): tras poner esto en NPM pasó del 413 a *otro error aún sin identificar* (preguntado).

- **Citas en lenguaje natural**: pendiente de pulir con el uso: frases que el lector no entienda (tabla en `scripts/probar-citas.mts`; al añadir una frase nueva, añadirla allí).

## Cosas para más adelante

- **Cita rápida en el menú desplegable de la app**: hoy está en Fechas → Citas; cuando haya menú desplegable, moverla allí (`AppointmentDialog quick`).
- **Purgar datos antiguos** (idea del 10-12): opción en Ajustes para limpiar avisos hechos, registro de llamadas e historial de contactos, a mano y quizá automática. Avisar antes y valorar copia previa. Aplicaría también a la Lite.
- **Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7**: versiones mayores; probarlas aparte.
- **(En suspenso) Outlook / Microsoft 365** cuando llegue la cuenta de empresa (Microsoft Graph, Agendario → Outlook, código de dispositivo, app en Entra). Cuando la oficina pase a Outlook (principios de 2027): añadir la Gmail normal en el nuevo Outlook.
- **Revisión de seguridad cada dos meses**: tarea programada el día 8 de los meses pares (primera, 08-02-2027); solo informa.
- **Importar desde la Lite**: si la Lite añade proyectos o etiquetas de dato, comprobar que la importación los trae.

## Pendiente de la Lite

Todo en `LITE.md` (rama `lite`), parado hasta que Google Play apruebe la producción y Daniel lo diga (cumpleaños en Fechas importantes, widgets, felicitación, galería en efemérides, avisos con varias personas, sincronizar los contactos del móvil…). **Ko-fi: nunca en la landing de la Lite.**

## Decisiones tomadas el 12-12

- **IA opcional para entender la cita: descartada** (ni clave de API propia ni modelo local tipo Ollama). El lector de citas sigue siendo el normal (`leerCita`); solo se pule con frases nuevas en `scripts/probar-citas.mts`. Tampoco aplica a la Lite.

## Decisiones tomadas el 09-12

- **F-Droid descartado** (ni oficial ni repositorio propio por ahora).
- **iOS**: se sigue como en `LITE.md` (idea lejana, solo con la Lite estable). **Actualizado el 10-12**: ya hay meta en Ko-fi (150 €) para costear la cuenta de Apple Developer y hacer la **Lite** para iPhone, solo si se llega; la versión completa no irá a ninguna tienda.
- **Donaciones**: ni botón ni enlace en la Lite ni en iOS (Apple también rechaza a menudo los enlaces a Ko-fi). *Matizado el 10-12: la landing de la Lite sí llevaría la sección del café, pero no se publica hasta tener producción en Google Play.*

## Comprobaciones

Todo lo de la 2.9.x y casi todo lo de la 2.10.0 dado por comprobado por Daniel (13-12). **Queda por comprobar o rehacer** (también en `agendario-2.10.1-comprobaciones.pdf`): importar un fichero cifrado con contraseña equivocada (mensaje claro), widget Próximas fechas (foto de fondo, tamaños, lista), Borrar de las efemérides con el cristal, y del manual: que mencione lo nuevo y **rehacer las capturas de Ajustes** (siguen siendo las anteriores).
