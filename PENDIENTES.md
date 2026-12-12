# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

*(La 2.9.2 recoge los retoques del checklist de la 2.9.1: Lista primero en «Ver más», calendario en «Escribe la cita», Ctrl+Intro solo ahí, fuera el buscador de la cabecera web y letra mayor en el widget. Antes, la 2.9.1 recogió todo lo apuntado el 12-12: calendario elegido más claro en la cita, Intro cierra la selección, Ctrl/Cmd+Intro, lápiz de efemérides arriba, «Felicitar» en cada fecha importante, widgets de Favoritos y Próximas fechas a medida, fuera el de Regalo comprado y buscador en la cabecera web.)*

- **Fechas importantes de la ficha, ordenadas por cercanía** (pedido el 12-12, noche): en la ficha de un contacto, las fechas importantes (cumpleaños, aniversarios y demás) deben salir **de la más próxima a la más lejana, tomando siempre como origen el día de hoy** (la siguiente ocurrencia de cada fecha, sin importar el año original ni el orden en que se añadieron). Mirar `ImportantDates` en `ContactDetail.tsx`; hay una lógica parecida en `byNextAnniversary` de `PersonalEvents.tsx`.
- **Widget «Próximas fechas» en fichas de 2×2** (pedido el 13-12; maqueta aprobada: https://claude.ai/artifact/59UD4JNYqYCvmnhXSY2BeK): sustituye a las filas actuales. Cada evento es una **ficha cuadrada de 2×2 casillas** con la **foto del contacto en círculo** (iniciales si no tiene), cuánto falta, el día, nombre, tipo de fecha y el semáforo del regalo. **Ancho 2 casillas = una columna; ancho 4 = dos columnas. La altura crece de 2 en 2** (2×2 → 1 ficha, 4×2 → 2, 2×4 → 2, 4×4 → 4, 2×6 → 3, 4×6 → 6), así que las fichas siempre salen cuadradas. **Orden de la fecha más próxima a la más lejana, tomando siempre hoy como origen** (mismo criterio que las fechas importantes de la ficha). Si hay menos eventos que fichas, las casillas sobrantes quedan vacías. Tocar una ficha abre la ficha del contacto. Mirar `Widgets.java` (`NextWidget`, ahora filas con `widget_next_row.xml`) y `/api/upcoming/widgets` (`lib/widgets.ts`: hará falta mandar la foto de cada evento y más eventos: hasta 6).
- **Widget «Efemérides»** (pedido el 13-12, mismo formato; maqueta en el mismo lienzo): fichas de 2×2 con la **foto de la efeméride a toda la ficha** (si no tiene, un degradado con su color) y, encima, una etiqueta con lo que falta y un panel con los **años que se cumplen**, el título y el día. Mismos tamaños y misma regla de ancho y alto que el de Próximas fechas; **orden de la más próxima a la más lejana desde hoy** (`byNextAnniversary`). Datos nuevos en `/api/upcoming/widgets` (efemérides con su foto reducida). **El usuario elige si ve la imagen o no** (en la pantalla de ajuste del widget, casilla/pregunta **«Mostrar la foto de la efeméride»**, activada por defecto): con foto, la ficha de la maqueta; sin foto, la ficha lleva solo el texto (etiqueta de lo que falta, años, título y día) sobre el fondo sólido o de cristal elegido, y no hace falta mandar las fotos al widget.
- **Aspecto de los widgets: sólido o cristal, a elegir por el usuario** (decidido el 13-12): se hacen **las dos** y cada widget (Próximas fechas y Efemérides, y los demás si encaja) lo configura quien lo pone. Al añadir el widget sale una **pantalla de ajuste** (`android:configure` + actividad de configuración) y **la misma pantalla se puede volver a abrir con el menú que sale al dejar pulsado el widget ya puesto** (opción «Ajustes»/«Reconfigurar»): en el `appwidget-provider` de cada widget, `android:widgetFeatures="reconfigurable"` (Android 9 o superior; que lo muestre depende del lanzador del móvil, que hay que probar en el de Daniel) y `configuration_optional` para que, al añadirlo, ya salga puesto con los valores por defecto y no obligue a pasar por la pantalla: **Fondo: Sólido / Cristal** y, con cristal, **Transparencia: Suave / Media / Intensa**. Cada widget guarda el suyo (por `appWidgetId`, en prefs nativas). Por defecto, sólido. Ojo técnico: un widget de Android **no puede desenfocar lo que hay detrás**; el cristal es un fondo translúcido con borde y brillo (degradado con alfa), sin el desenfoque de la maqueta; comprobar la legibilidad del texto sobre fondos claros (sombra de texto suave).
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

Todo lo de la 2.9.0, 2.9.1 y 2.9.2 dado por comprobado por Daniel (12-12). Nada pendiente de comprobar.
