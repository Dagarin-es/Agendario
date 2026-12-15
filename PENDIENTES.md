# Pendiente para la próxima versión

> **Dónde está el trabajo (14-12):** la **3.0.1** (corrección sobre la 3.0.0: ficha web sin «temblor», orden por fecha de creación y Duplicar con etiquetas, foto y portada) ya está instalada y subida a `main`. La rama `beta-privado` y el servidor de pruebas quedan como banco de pruebas para futuras versiones.

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

*(La 3.0.0 vació lo anterior: citas rehechas, línea de tiempo, ficha, Duplicar, espacio privado «marcar y ocultar», correo de avisos y asistente. La 3.0.1 vació lo de la ficha web —fila de acciones sin temblor y botones más fluidos—, el orden «Fecha de creación» y Duplicar con etiquetas, foto y portada.)*

- **Menú «Añadir» de la línea de tiempo (app)** (15-12): salía recortado por la tarjeta y tapado por la barra inferior. Ya arreglado en el código (`ContactTimeline.tsx`: menú en `<body>` con `position: fixed`, estilo `menu-glass`, se abre hacia arriba si no cabe); probado en web 412 y 1180 px, claro y oscuro. Falta comprobarlo en la APK. **Lite:** si la ficha de la Lite tiene el mismo menú, aplicar lo mismo (se apunta en `LITE.md` cuando toque).
- **Vista de calendario con todos los calendarios (decidido el 15-12; versión 3.1 probable)**. Dentro de Citas, vistas Semana/Día/Mes que superponen en solo lectura los eventos de **todos** los calendarios conectados (4 personales en Fastmail + 2 de empresa, que hoy están en Google; Outlook queda en suspenso). Requisitos de Daniel: (1) **mismos colores que tiene definidos en cada calendario** (hoy no se leen: añadir `color` a `CalendarInfo`; Google lo da en `calendarList.backgroundColor`, CalDAV en la propiedad `calendar-color` del PROPFIND; opción de cambiarlo a mano en Agendario); (2) **al pulsar un día, lista agenda con los eventos de todos los calendarios** y desde ahí crear la cita en el hueco (botón/toque en hueco libre → «Escribe la cita» con la hora ya puesta; se guarda en la ficha del contacto y en el calendario elegido); (3) funciona **en móvil y en web** (prioridad móvil). Diseño: eventos ajenos leídos en el momento con `listRange` (sin guardarlos en la base), activar/desactivar cada calendario, los de empresa solo como «ocupado» (opción por calendario para ocultar el título). Fases: 1) superposición + colores + lista del día; 2) crear desde un hueco. **«Buscar hueco» descartado (15-12)**; se replanteará solo si se echa de menos. Las citas de Agendario salen en la misma vista (los eventos que Agendario ya escribió en un calendario se reconocen por su UID para no salir dos veces). Para que no resulte lento: lectura en paralelo, caché corta en el servidor (2-5 min por calendario y rango, se invalida al crear/editar una cita), las citas de Agendario salen al instante y los demás calendarios según llegan, y precarga de la semana siguiente. Fuera por ahora: Outlook/Graph (esperar a 2027; probar antes el enlace ICS publicado si la empresa lo permite). **Lite:** no encaja (depende de calendarios externos).
- **Capturas de las landings**: las de `docs/web/capturas.py` siguen siendo las anteriores; rehacerlas cuando se quiera mostrar la línea de tiempo y las citas.
- **Citas en lenguaje natural**: pendiente de pulir con el uso: frases que el lector no entienda (tabla en `scripts/probar-citas.mts`; al añadir una frase nueva, añadirla allí).
- **Cita rápida en el menú desplegable de la app**: hoy está en Fechas → Citas; cuando haya menú desplegable, moverla allí (`AppointmentDialog quick`).
- **Purgar datos antiguos** (idea del 10-12): opción en Ajustes para limpiar avisos hechos, registro de llamadas e historial de contactos, a mano y quizá automática. Avisar antes y valorar copia previa. Aplicaría también a la Lite.
- **Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7**: versiones mayores; probarlas aparte.
- **(En suspenso) Outlook / Microsoft 365** cuando llegue la cuenta de empresa (Microsoft Graph, Agendario → Outlook, código de dispositivo, app en Entra). Cuando la oficina pase a Outlook (principios de 2027): añadir la Gmail normal en el nuevo Outlook.
- **Revisión de seguridad cada dos meses**: tarea programada el día 8 de los meses pares (primera, 08-02-2027); solo informa.
- **Importar desde la Lite**: si la Lite añade proyectos o etiquetas de dato, comprobar que la importación los trae.
- **Apuntar en `LITE.md`** el foco en «Escribe la cita» (beta.6) cuando toque.

## Pendiente de la Lite

Todo en `LITE.md` (rama `lite`), parado hasta que Google Play apruebe la producción y Daniel lo diga (cumpleaños en Fechas importantes, widgets, felicitación, galería en efemérides, avisos con varias personas, sincronizar los contactos del móvil, y de la 3.0.1: orden «Fecha de creación» y Duplicar con etiquetas, foto y portada). **Ko-fi: nunca en la landing de la Lite.**

## Decisiones tomadas el 12-12

- **IA opcional para entender la cita: descartada** (ni clave de API propia ni modelo local tipo Ollama). El lector de citas sigue siendo el normal (`leerCita`); solo se pule con frases nuevas en `scripts/probar-citas.mts`. Tampoco aplica a la Lite.

## Decisiones tomadas el 09-12

- **F-Droid descartado** (ni oficial ni repositorio propio por ahora).
- **iOS**: se sigue como en `LITE.md` (idea lejana, solo con la Lite estable). **Actualizado el 10-12**: ya hay meta en Ko-fi (150 €) para costear la cuenta de Apple Developer y hacer la **Lite** para iPhone, solo si se llega; la versión completa no irá a ninguna tienda.
- **Donaciones**: ni botón ni enlace en la Lite ni en iOS (Apple también rechaza a menudo los enlaces a Ko-fi). *Matizado el 10-12: la landing de la Lite sí llevaría la sección del café, pero no se publica hasta tener producción en Google Play.*

## Comprobaciones

Todo lo de la 2.9.x, la 2.10.0, la 2.10.1 y la 2.10.2 dado por comprobado y correcto por Daniel (14-12). El error al leer la copia de la Lite también está corregido.

## Unir la beta con `main` (resuelto en la 3.0.0)

- La 3.0.0 es la beta convertida en definitiva: `actualizar-agendario.sh` (versión sin «-») reemplaza el contenido de `main` por el del zip y crea `v3.0.0`. Migraciones 0045–0049 sin renumerar.
- **Revisar** (heredado): en la cita nueva se enfoca «Escribe la cita» siempre (`autoFocus={!vaultLevel}`); decidir si solo con Cita rápida.

## Estado

- **Última generada e instalada: 3.0.1** (14-12; pendiente de comprobar por Daniel con el PDF). **Última comprobada: 3.0.0**. La 3.0.1 no toca la parte nativa: sirve la APK 3.0.0, pero el orden por fecha de creación en la app necesita la APK nueva (la compila GitHub Actions con la etiqueta `v3.0.1`).
- **Sin confirmar con servicios reales**: sincronización con Gmail/Fastmail con contactos privados (que lo privado no salga).
- Manual (PDF 62 páginas) y landings es/en puestas al día para la 3.0.0; lo privado solo está en el manual. Las landings hay que pegarlas a mano en WordPress.
- Al empezar otro chat: clonar el repo, leer `CLAUDE.md` y este fichero. Para generar: esperar a «genera». Pruebas locales: Postgres propio + Playwright (ver `CLAUDE.md`).
