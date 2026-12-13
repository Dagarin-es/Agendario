# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

*(La 2.10.2 recoge lo apuntado el 13-12: widgets con foto de cristal y semáforo más visible, calendarios de Google (reconectar sin borrar, «Conectar calendario», elegir qué calendarios usar), mensaje claro al 413 y los parámetros de NPM en el manual. La 2.10.1 recogió lo apuntado el 13-12: enlaces de Google Maps de la app, reconectar cuentas de Gmail y «Revisar conexión», widgets de fechas con la foto de fondo, letra mayor, una columna bajo 3 celdas y modo lista, cristal en los botones de las efemérides y mensaje de «contraseña incorrecta» al importar. Antes, la 2.10.0 recogió los widgets en fichas, Efemérides, sólido/cristal, exportar mis datos, ajustes por función, posponer «dentro de…», PIN y huella, borrar efeméride y fechas por cercanía.)*

- **Citas en lenguaje natural**: pendiente de pulir con el uso: frases que el lector no entienda (tabla en `scripts/probar-citas.mts`; al añadir una frase nueva, añadirla allí).

*(La 3.0.0-beta.6 recoge lo apuntado de la beta privada: modo prueba visible y conmutable, 5 toques en la cabecera, foco en citas, tiempo de desbloqueo y ajustes con la clave adicional. Pendiente de allí: apuntar en `LITE.md` el foco en «Escribe la cita» cuando toque.)*

*(La 3.0.0-beta.8 recoge: contacto privado integrado en la lista con ficha completa editable, lo privado mezclado en fechas, apuntes e ideas de la ficha, banda «BETA» abajo en el icono, arreglo del cierre de la app beta y `versionCode` con el número de beta.)*

- **Beta privada · lo privado que aún sale aparte (pedido por Daniel el 13-12)**: falta mezclar lo privado con lo normal, con su candado y en su sitio por orden, en **las citas** (pestaña de la ficha y Fechas › Citas, dos columnas por día) y en **las listas generales** (Regalos, Fechas/`Upcoming.tsx`: fechas privadas por próxima aparición). Hoy salen debajo con `PrivateInPlace`. Quitar esa dependencia cuando estén. Pendiente también de la ficha privada: ver y editar citas, avisos y relaciones sin devolverlo a normal. Lite: no aplica.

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

Todo lo de la 2.9.x, la 2.10.0 y la 2.10.1 dado por comprobado por Daniel (13-12), salvo el manual. **Queda por comprobar o rehacer** (también en `agendario-2.10.2-comprobaciones.pdf`): lo nuevo de la 2.10.2 (widgets con cristal y semáforo, Conectar calendario / Ajustes / Reconectar / elegir calendarios, mensaje del 413 y parámetros de NPM) y, del manual, **rehacer las capturas de Ajustes** (siguen siendo las anteriores) y revisar que mencione lo nuevo. **Dudoso sin identificar**: tras arreglar el 413, al leer la copia de la Lite (`agendario-2026-12-12_2305.tar.gz.age`) Daniel vio *otro error*; falta el texto.

## Unir la beta con `main` (13-12)

- **Estado**: la beta 3.0.0-beta.7 (rama `beta-privado`) ya incluye todo lo de `main` hasta la **2.10.2** (comprobado línea a línea el 13-12; tipado limpio). Convertirla en versión final no pierde nada.
- **Cómo se hará**: `main` y la beta son historias paralelas (las betas entran como zip, no como fusión; un `git merge` da ~13 conflictos). Se **sustituye el contenido de `main` por el de la beta** (copiar el árbol), con `IS_BETA=false` y versión sin «-beta».
- **Migraciones**: la beta lleva 0045_calendarios_ocultos (de `main`), 0045_espacio_privado, 0046, 0047 y 0048 (repite `hidden_urls` con `IF NOT EXISTS`). No renumerar.
- **Mientras tanto**: todo cambio nuevo se decide si va a `main` o a la beta y se apunta en el otro lado, para no volver a divergir.
- **Revisar**: en la cita nueva, la beta enfoca «Escribe la cita» siempre (`autoFocus={!vaultLevel}`); en `main` solo con Cita rápida (`autoFocus={quick}`). Decidir cuál queda.

## Comprobaciones

Todo lo de la 2.9.x, la 2.10.0 y la 2.10.1 dado por comprobado por Daniel (13-12), salvo el manual. **Queda por comprobar o rehacer** (también en `agendario-2.10.2-comprobaciones.pdf`): lo nuevo de la 2.10.2 (widgets con cristal y semáforo, Conectar calendario / Ajustes / Reconectar / elegir calendarios, mensaje del 413 y parámetros de NPM) y, del manual, **rehacer las capturas de Ajustes** (siguen siendo las anteriores) y revisar que mencione lo nuevo. **Dudoso sin identificar**: tras arreglar el 413, al leer la copia de la Lite (`agendario-2026-12-12_2305.tar.gz.age`) Daniel vio *otro error*; falta el texto.
