# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

*(La 2.9.0 recoge todo lo que había aquí: origen de direcciones, botón «Solo con anotaciones», efemérides con galería y Editar, selector múltiple en Avisos, cumpleaños en Fechas importantes, widgets, felicitación y traer eventos del calendario.)*

- **Probar con uso real la 2.9.0**: Google Calendar (traer eventos; solo probado con CalDAV/Radicale), widgets y felicitación en un móvil real (solo compilados, no probados en un dispositivo).
- **Tanda del 12-12 (noche)**, apuntada por Daniel:
  - **Citas: ver más claro qué calendario se ha elegido** al crear una cita (hoy no destaca).
  - **Intro cierra la selección**: al elegir con Intro una dirección, un calendario o cualquier sugerencia, se da por cerrada y lo que se escriba después no vuelve a abrir la búsqueda (como en las direcciones).
  - **Ctrl+Intro / Cmd+Intro** en el diálogo de la cita: da la cita por creada (guarda).
  - **Efemérides: el lápiz de editar** se descuadra en algunas fichas (se monta sobre el contenido); colocarlo **arriba a la derecha** en vez de abajo.
  - **«Felicitar el mismo día» como casilla en Fechas importantes**: cada fecha importante (aniversario, etc.) podría marcarse para felicitar a las 9:00, no solo el cumpleaños. Hoy `felicitar` solo mira el cumpleaños (`Felicitacion.java`, `lib/widgets.ts` y `giftConfig`); habrá que guardar la marca por fecha (migración) y que la notificación avise de las marcadas.
- **Citas en lenguaje natural**: pendiente de pulir con el uso: frases que el lector no entienda (tabla en `scripts/probar-citas.mts`; al añadir una frase nueva, añadirla allí).

*(La 3.0.0-beta.6 recoge lo apuntado de la beta privada: modo prueba visible y conmutable, 5 toques en la cabecera, foco en citas, tiempo de desbloqueo y ajustes con la clave adicional. Pendiente de allí: apuntar en `LITE.md` el foco en «Escribe la cita» cuando toque.)*

## Cosas para más adelante

- **IA opcional para entender la cita** (sin decidir): cada persona pondría su clave de API (o un modelo local tipo Ollama) como respaldo cuando el lector normal no entienda; solo la frase, nunca contactos; apagado por defecto. En la Lite habría que declararlo en Play. Esperar a usar la 2.7.x unas semanas.
- **Cita rápida en el menú desplegable de la app**: hoy está en Fechas → Citas; cuando haya menú desplegable, moverla allí (`AppointmentDialog quick`).
- **Purgar datos antiguos** (idea del 10-12): opción en Ajustes para limpiar avisos hechos, registro de llamadas e historial de contactos, a mano y quizá automática. Avisar antes y valorar copia previa. Aplicaría también a la Lite.
- **Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7**: versiones mayores; probarlas aparte.
- **(En suspenso) Outlook / Microsoft 365** cuando llegue la cuenta de empresa (Microsoft Graph, Agendario → Outlook, código de dispositivo, app en Entra). Cuando la oficina pase a Outlook (principios de 2027): añadir la Gmail normal en el nuevo Outlook.
- **Revisión de seguridad cada dos meses**: tarea programada el día 8 de los meses pares (primera, 08-02-2027); solo informa.
- **Importar desde la Lite**: si la Lite añade proyectos o etiquetas de dato, comprobar que la importación los trae.

## Pendiente de la Lite

Todo en `LITE.md` (rama `lite`), parado hasta que Google Play apruebe la producción y Daniel lo diga (cumpleaños en Fechas importantes, widgets, felicitación, galería en efemérides, avisos con varias personas, sincronizar los contactos del móvil…). **Ko-fi: nunca en la landing de la Lite.**

## Decisiones tomadas el 09-12

- **F-Droid descartado** (ni oficial ni repositorio propio por ahora).
- **iOS**: se sigue como en `LITE.md` (idea lejana, solo con la Lite estable). **Actualizado el 10-12**: ya hay meta en Ko-fi (150 €) para costear la cuenta de Apple Developer y hacer la **Lite** para iPhone, solo si se llega; la versión completa no irá a ninguna tienda.
- **Donaciones**: ni botón ni enlace en la Lite ni en iOS (Apple también rechaza a menudo los enlaces a Ko-fi). *Matizado el 10-12: la landing de la Lite sí llevaría la sección del café, pero no se publica hasta tener producción en Google Play.*

## Comprobaciones

Hasta la 2.8.1, todo comprobado. Lo de la 2.9.0 va en el PDF `agendario-2.9.0-comprobaciones.pdf`.
