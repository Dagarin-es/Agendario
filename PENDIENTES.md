# Pendiente para la próxima versión

> **Dónde está el trabajo (24-12):** instalada la **3.3.0**; landings al día en `docs/web/`; manual por juntar (ver abajo).

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

- **Citas: botones arriba y fuera el letrero** (24-12): en la web, siempre que quepan, **Hoy, Cita rápida y Nueva cita** van a la altura de las pestañas Eventos · Calendario · Citas · Efemérides (si no caben, debajo como ahora). Quitar el título «Citas» en la web y en la app (ya se ve en el menú superior en qué sitio se está).
- **Pulgar en las citas pasadas sin resultado** (24-12): en la línea de tiempo (Fechas → Citas y bitácora del proyecto), donde pone «Falta anotar el resultado», tres botones: **pulgar arriba, neutro y pulgar abajo**, que se marcan con un toque sin abrir la cita y quitan ese mensaje; queda el icono elegido y tocándolo se cambia o se quita. Iconos según el modo (👍 😐 👎 en colorido; pulgar, cara neutra y pulgar de línea en minimalista). Se guarda aparte del texto del resultado (columna nueva: migración).
- **Juntar el manual 3.2.1 con el de la 3.3.0** (24-12): Daniel pasó sus últimas landings y manual. Las landings ya están en `docs/web/` con lo de la 3.3. El manual bueno (66 páginas, con escribir mensaje, permisos, SIM y calendario) está en `docs/manual/referencia/Agendario-Manual-3.2.1.pdf`: al generar, pasar sus apartados y capturas a `temas/` e `img/` sin perder lo de la línea de tiempo, y borrar la copia de referencia. Las capturas `-v321` ya están en `docs/web/img/`; faltan los guiones con que se hicieron.
- **Vista de calendario (3.1.2): comprobar con Fastmail y Google reales** (¿`expand` en Fastmail?, colores, calendarios de solo lectura de Google con el permiso `calendar.calendarlist.readonly`) y en la APK. «Buscar hueco» descartado.
- **Versión 4: multiusuario con compartir** (16-12; decisiones de Daniel). Hoy: varios usuarios, cada uno solo ve lo suyo, sin compartir (se quitó en la 1.6.0). Destino: contactos privados por usuario; compartir **contactos sueltos o etiquetas completas** de usuario a usuario (**sin grupos de usuarios**). Reglas:
  - **Qué se comparte:** solo los **datos básicos** del contacto (nombre, teléfonos, correos, direcciones, webs, empresa, cargo, cumpleaños, notas del contacto…). **Nunca** registros de llamadas, apuntes, regalos ni historial: eso sigue siendo personal de cada uno, igual que etiquetas propias y favoritos.
  - **Espacio privado:** lo privado es privado; no se comparte (ni un contacto marcado privado ni sus datos).
  - **Etiquetas compartidas:** quien las recibe puede conectarlas con **sus** cuentas de correo (Gmail/Fastmail).
  - **Citas:** se decide **cita a cita** si es compartida o privada. Si un contacto es compartido, al crear la cita se **pregunta** «¿privada o pública?».
  - **Sincronización externa:** cada uno con lo suyo (cada usuario sincroniza su copia con sus cuentas).
  - **Al dejar de compartir:** cada uno **se queda con su copia**; hay que **avisar** de ello antes de confirmar.
  - A diseñar de raíz antes de picar código: cómo se modela la copia (referencia viva o copia propia), qué pasa si cambia el original mientras se comparte, borrados y la papelera.
- **Android Auto: cerrado (16-12).** Se queda como está (avisos, citas y notas por voz mediante notificaciones `MessagingStyle`; en la APK exige «Fuentes desconocidas» en el modo desarrollador de Android Auto). No se promociona (19-12: quitado de la landing).
- **MCP para hablar con Agendario** (16-12; idea para una **versión mayor**). Servidor MCP remoto (p. ej. `/mcp`, Streamable HTTP con `@modelcontextprotocol/sdk`) con herramientas que reutilizan lo que ya hay. **Token propio y revocable por usuario** en Ajustes; la IA de Daniel se conecta con cabecera `Authorization: Bearer …`. **Agendario no guarda ninguna clave de IA**. Dos fases: (1) solo lectura; (2) escritura con confirmación. **Nunca el espacio privado**. El servidor debe ser alcanzable desde internet y los datos viajan a la IA elegida. Aparte y sin IA: botón **«Informe de llamadas»** en PDF. *Lite: no aplica.*
- **Google Play y `CALL_PHONE`** (de la 3.2.0): ver si Google Play pide declaración por el permiso de llamadas. *Lite: valorar llamada directa, elección de SIM y apunte de mensaje; apuntado en `LITE.md`.*
- **Citas en lenguaje natural**: pulir con el uso (tabla en `scripts/probar-citas.mts`).
- **Cita rápida en el menú desplegable de la app**: hoy está en Fechas → Citas; cuando haya menú desplegable, moverla allí (`AppointmentDialog quick`).
- **Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7**: versiones mayores; probarlas aparte.
- **(En suspenso, 19-12) Purgar datos antiguos**: opción en Ajustes para limpiar avisos hechos, registro de llamadas e historial. Aplicaría también a la Lite.
- **(En suspenso) Outlook / Microsoft 365** cuando llegue la cuenta de empresa. Cuando la oficina pase a Outlook (principios de 2027): añadir la Gmail normal en el nuevo Outlook.
- **Revisión de seguridad cada dos meses**: tarea programada el día 8 de los meses pares (primera, 08-02-2027); solo informa.
- **Importar desde la Lite**: si la Lite añade proyectos o etiquetas de dato, comprobar que la importación los trae.
- **Apuntar en `LITE.md`** el foco en «Escribe la cita» (beta.6) cuando toque.

## Pendiente de la Lite

Todo en `LITE.md` (rama `lite`), parado hasta que Google Play apruebe la producción y Daniel lo diga. **Ko-fi: nunca en la landing de la Lite.**

## Decisiones tomadas

- 12-12: **IA opcional para entender la cita: descartada**.
- 09-12: **F-Droid descartado**. **iOS**: como en `LITE.md` (meta de 150 € en Ko-fi para la Lite; la versión completa no irá a tiendas). **Donaciones**: ni botón ni enlace en la Lite ni en iOS (la landing de la Lite no publica la sección del café hasta tener producción en Google Play).
- 19-12: en la cita nueva «Escribe la cita» se enfoca **siempre** (`autoFocus={!vaultLevel}`).

## Estado

- **Última generada: 3.3.0** (24-12). **Última instalada y comprobada: 3.2.1**.
- **Sin confirmar con servicios reales**: sincronización con Gmail/Fastmail con contactos privados (que lo privado no salga).
- Al empezar otro chat: clonar el repo, leer `CLAUDE.md` y este fichero. Para generar: esperar a «genera».
