# Pendiente para la próxima versión

> **Dónde está el trabajo (14-12):** la beta privada vive en la rama `beta-privado`, última entregada **3.0.0-beta.16**. La beta entra por zip y se instala con `/opt/actualizar-agendario-beta.sh`, que sube el código y la etiqueta a GitHub.

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

*(La 3.0.0-beta.16 recoge además la línea de tiempo con lo pasado por delante, el filtro de proyecto y el botón «Hoy». La 3.0.0-beta.15 recogió el rediseño de «Todas las citas» (Lista · Semana · Mes, Hoy y Filtros), la «Línea de tiempo» de la ficha del contacto y el arreglo de `docker.yml`. La 2.10.2 recogió widgets con cristal, calendarios de Google y el 413; las anteriores, lo de la 2.10.x y la beta privada.)*

- **Probar la beta.16 en uso real**: «Todas las citas» (las tres vistas, filtros, Hoy) y la línea de tiempo de la ficha (añadir cita/llamada/apunte, filtros, editar, borrar, deslizar llamadas). Sin confirmar en el móvil: la APK la compila GitHub Actions.
- **Manual**: rehacer las capturas de citas y de la ficha del contacto (línea de tiempo) y de lo que haga falta; las de Ajustes siguen siendo las anteriores.
- **Lite**: valorar si el rediseño de citas y la línea de tiempo entran en la Lite y anotarlo en `LITE.md` (rama `lite`) cuando se retome. Decidir también si pasan a `main` con la 3.0.0 (la beta ya los lleva).
- **Citas en lenguaje natural**: pendiente de pulir con el uso: frases que el lector no entienda (tabla en `scripts/probar-citas.mts`; al añadir una frase nueva, añadirla allí).
- **Cita rápida en el menú desplegable de la app**: hoy está en Fechas → Citas; cuando haya menú desplegable, moverla allí (`AppointmentDialog quick`).
- **Purgar datos antiguos** (idea del 10-12): opción en Ajustes para limpiar avisos hechos, registro de llamadas e historial de contactos, a mano y quizá automática. Avisar antes y valorar copia previa. Aplicaría también a la Lite.
- **Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7**: versiones mayores; probarlas aparte.
- **(En suspenso) Outlook / Microsoft 365** cuando llegue la cuenta de empresa (Microsoft Graph, Agendario → Outlook, código de dispositivo, app en Entra). Cuando la oficina pase a Outlook (principios de 2027): añadir la Gmail normal en el nuevo Outlook.
- **Revisión de seguridad cada dos meses**: tarea programada el día 8 de los meses pares (primera, 08-02-2027); solo informa.
- **Importar desde la Lite**: si la Lite añade proyectos o etiquetas de dato, comprobar que la importación los trae.
- **Apuntar en `LITE.md`** el foco en «Escribe la cita» (beta.6) cuando toque.

## Pendiente de la Lite

Todo en `LITE.md` (rama `lite`), parado hasta que Google Play apruebe la producción y Daniel lo diga (cumpleaños en Fechas importantes, widgets, felicitación, galería en efemérides, avisos con varias personas, sincronizar los contactos del móvil…). **Ko-fi: nunca en la landing de la Lite.**

## Decisiones tomadas el 12-12

- **IA opcional para entender la cita: descartada** (ni clave de API propia ni modelo local tipo Ollama). El lector de citas sigue siendo el normal (`leerCita`); solo se pule con frases nuevas en `scripts/probar-citas.mts`. Tampoco aplica a la Lite.

## Decisiones tomadas el 09-12

- **F-Droid descartado** (ni oficial ni repositorio propio por ahora).
- **iOS**: se sigue como en `LITE.md` (idea lejana, solo con la Lite estable). **Actualizado el 10-12**: ya hay meta en Ko-fi (150 €) para costear la cuenta de Apple Developer y hacer la **Lite** para iPhone, solo si se llega; la versión completa no irá a ninguna tienda.
- **Donaciones**: ni botón ni enlace en la Lite ni en iOS (Apple también rechaza a menudo los enlaces a Ko-fi). *Matizado el 10-12: la landing de la Lite sí llevaría la sección del café, pero no se publica hasta tener producción en Google Play.*

## Comprobaciones

Todo lo de la 2.9.x, la 2.10.0, la 2.10.1 y la 2.10.2 dado por comprobado y correcto por Daniel (14-12). El error al leer la copia de la Lite también está corregido.

## Unir la beta con `main` (13-12)

- **Estado**: la beta (rama `beta-privado`) ya incluye todo lo de `main` hasta la **2.10.2** (comprobado línea a línea el 13-12; tipado limpio). Convertirla en versión final no pierde nada.
- **Cómo se hará**: `main` y la beta son historias paralelas (las betas entran como zip, no como fusión; un `git merge` da ~13 conflictos). Se **sustituye el contenido de `main` por el de la beta** (copiar el árbol), con `IS_BETA=false` y versión sin «-beta».
- **Migraciones**: la beta lleva 0045_calendarios_ocultos (de `main`), 0045_espacio_privado, 0046, 0047 y 0048 (repite `hidden_urls` con `IF NOT EXISTS`). No renumerar.
- **Mientras tanto**: todo cambio nuevo se decide si va a `main` o a la beta y se apunta en el otro lado, para no volver a divergir.
- **Revisar**: en la cita nueva, la beta enfoca «Escribe la cita» siempre (`autoFocus={!vaultLevel}`); en `main` solo con Cita rápida (`autoFocus={quick}`). Decidir cuál queda.
- **Docker en GitHub Actions**: arreglado en la beta.15 y la beta.16 (QEMU `qemu-v8.1.5`, `timeout-minutes: 30`, betas solo amd64). Comprobar que la acción de la beta.16 termina sin colgarse.

## Estado de la beta privada

- **Última beta generada: 3.0.0-beta.16** (citas rehechas, línea de tiempo con lo pasado por delante, filtro de proyecto y «Hoy», `docker.yml` arreglado). Pendiente de que Daniel la instale y compruebe. Antes, la beta.14 (comprobada por Daniel) traía espacio privado «marcar y ocultar», correo de avisos por usuario, asistente inicial y clave adicional protegida.
- **Decidido (14-12)**: la barra de «modo prueba» la ven todos los usuarios y solo el administrador puede cambiarla.
- **Probado con servicios reales (14-12)**: el correo de avisos funciona.
- **Sin confirmar con servicios reales**: la sincronización con Gmail/Fastmail con contactos privados (que lo privado no salga) y la APK (la compila GitHub Actions).
- **Luego**: «prepara la 3.0.0» para pasar la beta a `main` (ver arriba).
