# Pendiente para la próxima versión

> **Dónde está el trabajo (16-12):** la **3.2.0** está instalada y subida a `main`; la **3.2.1** (widgets más cómodos y el de Agenda arreglado, elegir SIM al llamar y asistente de permisos) se generó el 16-12 (la APK la compila GitHub Actions con la etiqueta). La rama `beta-privado` y el servidor de pruebas quedan como banco de pruebas para futuras versiones.

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

*(La 3.0.0 vació lo anterior: citas rehechas, línea de tiempo, ficha, Duplicar, espacio privado «marcar y ocultar», correo de avisos y asistente. La 3.0.1 vació lo de la ficha web —fila de acciones sin temblor y botones más fluidos—, el orden «Fecha de creación» y Duplicar con etiquetas, foto y portada.)*

- **Fechas › Citas como la línea de tiempo** (24-12): una sola lista que al entrar se coloca en **hoy**; hacia abajo las citas futuras y, subiendo, las pasadas (sustituye a las dos columnas de próximas y pasadas). Como `ContactTimeline.tsx` (línea «HOY» y botón «Hoy»).
- **Diseño de la cita en esa línea de tiempo** (24-12, maqueta B «carril de horas»): banda izquierda solo con la hora (sin usar para nada más, por ahora); en citas futuras destacan las notas previas («Para llevar»); en pasadas destaca el resultado (o «Falta anotar el resultado») y las notas previas quedan en pequeño; proyecto como ya se muestra, adjuntos en una línea; sin etiquetas de contactos y sin filtro nuevo. **Mismo diseño en la Bitácora al abrir un proyecto** (citas, llamadas/apuntes y notas; línea «HOY» y botón «Hoy»). En el proyecto, en la banda izquierda bajo la hora, **icono del tipo** (cita, llamada, mensaje, reunión, nota); en Fechas › Citas la banda lleva solo la hora. Maqueta: https://claude.ai/artifact/AXMfroe5oTQMVqUGVpH4cV
- **Vista de calendario (3.1.2): comprobar con Fastmail y Google reales** (¿`expand` en Fastmail?, colores, calendarios de solo lectura de Google con el permiso `calendar.calendarlist.readonly`) y en la APK. «Buscar hueco» descartado.
- **Versión 4: multiusuario con compartir** (16-12; decisiones de Daniel). Hoy: varios usuarios, cada uno solo ve lo suyo, sin compartir (se quitó en la 1.6.0). Destino: contactos privados por usuario; compartir **contactos sueltos o etiquetas completas** de usuario a usuario (**sin grupos de usuarios**). Reglas:
  - **Qué se comparte:** solo los **datos básicos** del contacto (nombre, teléfonos, correos, direcciones, webs, empresa, cargo, cumpleaños, notas del contacto…). **Nunca** registros de llamadas, apuntes, regalos ni historial: eso sigue siendo personal de cada uno, igual que etiquetas propias y favoritos.
  - **Espacio privado:** lo privado es privado; no se comparte (ni un contacto marcado privado ni sus datos).
  - **Etiquetas compartidas:** quien las recibe puede conectarlas con **sus** cuentas de correo (Gmail/Fastmail).
  - **Citas:** se decide **cita a cita** si es compartida o privada. Si un contacto es compartido, al crear la cita se **pregunta** «¿privada o pública?».
  - **Sincronización externa:** cada uno con lo suyo (cada usuario sincroniza su copia con sus cuentas).
  - **Al dejar de compartir:** cada uno **se queda con su copia**; hay que **avisar** de ello antes de confirmar.
  - A diseñar de raíz antes de picar código: cómo se modela la copia (referencia viva o copia propia), qué pasa si cambia el original mientras se comparte, borrados y la papelera.
- **Android Auto: cerrado (16-12).** Decidido no invertir más: se queda como está (avisos, citas y notas por voz mediante notificaciones `MessagingStyle`; en la APK exige «Fuentes desconocidas» en el modo desarrollador de Android Auto, que se activa pulsando 10 veces «Versión» en la app Android Auto del móvil). No se promociona ni en la Lite; si algún día está en Google Play se verá sin pasos extra. Llamar desde el coche por voz ya funciona con los contactos sincronizados con Google (por comprobar en un coche). **MCP: anotado como idea para una versión mayor**, ver la entrada «MCP para hablar con Agendario».
- **MCP para hablar con Agendario** (16-12; idea para una **versión mayor**, no para la 3.3). Agendario expondría un servidor MCP remoto (p. ej. `/mcp`, Streamable HTTP con `@modelcontextprotocol/sdk`) con herramientas que reutilizan lo que ya hay (`remindersOf`, citas, proyectos, llamadas/apuntes, fechas, regalos). **Token propio y revocable por usuario** en Ajustes (como `app_passwords`); la IA de Daniel (Claude u otra) se conecta como conector personalizado con cabecera `Authorization: Bearer …`. **Agendario no guarda ninguna clave de IA** (coherente con haber descartado la IA opcional para citas). Dos fases: **(1) solo lectura**: próximas citas, últimas llamadas de una persona o proyecto, avisos, fechas, regalos, informes de llamadas del mes; **(2) escritura con confirmación**: «anota en la última llamada…», avisos y apuntes; la IA debe decir en voz alta a qué ficha o llamada va y esperar un «sí», porque el reconocimiento de nombres por voz puede fallar. **Nunca el espacio privado** (sin `X-Privado` solo se ve el nivel 0). Esfuerzo orientativo: la primera versión de solo lectura ≈ una versión menor. Limitaciones: el servidor debe ser alcanzable desde internet (Claude se conecta desde la nube de Anthropic; la dirección pública de NPM en el 8443 probablemente vale, sin probar); los datos viajan a la IA elegida; hoy no hay integración con Android Auto (la voz iría con el modo de voz de la app de Claude en el móvil, lanzado desde su widget o como asistente por defecto); Gemini admite apps MCP propias pero solo en EE. UU. e inglés (mirar si se abre). Opcional aparte y sin IA: botón **«Informe de llamadas»** en PDF (mes, persona o proyecto; el PDF de proyecto ya existe en `lib/projectPdf.ts`). *Lite: no aplica (necesita servidor); apuntado en `LITE.md`.*
- **Comprobar en móvil real (3.2.1)**: widget de **Agenda** (ya debe dejarse añadir), cabeceras de Calendario y Agenda (icono, título grande, ‹ › y «+» de cristal), **elegir SIM** (hace falta un móvil con dos SIM o eSIM: ventana, última marcada, qué pasa si falta esa SIM), **asistente de permisos** en una instalación nueva y **Ajustes › Cuenta › Permisos de la app**, y que «Llamar directamente» explique antes de pedir el permiso. Pendiente de la 3.2.0: ver si Google Play pide declaración por `CALL_PHONE`. *Lite: valorar la llamada directa, la elección de SIM y el apunte de mensaje (no dependen del servidor); apuntado en `LITE.md`.*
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

- **Última generada: 3.2.1** (16-12; widgets, SIM y permisos). **Última instalada: 3.2.0**. **Última comprobada: 3.2.0** (todo menos el widget de Agenda, que no se pudo probar). Los widgets, la elección de SIM y los permisos necesitan la APK nueva (la compila GitHub Actions con `v3.2.1`; comprobar que la Release la lleva adjunta).
- **Sin confirmar con servicios reales**: sincronización con Gmail/Fastmail con contactos privados (que lo privado no salga).
- Manual (PDF 63 páginas) y landings es/en puestas al día para la 3.0.0; lo privado solo está en el manual. Las landings hay que pegarlas a mano en WordPress.
- Al empezar otro chat: clonar el repo, leer `CLAUDE.md` y este fichero. Para generar: esperar a «genera». Pruebas locales: Postgres propio + Playwright (ver `CLAUDE.md`).
