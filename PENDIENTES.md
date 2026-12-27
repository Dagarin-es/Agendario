# Pendiente para la próxima versión

> **Dónde está el trabajo (26-12):** **3.4.0** instalada y comprobada entera; no hay nada a medias y la fusión en el iPad está hecha. La Lite espera la respuesta de Google a la solicitud de producción (enviada el 26-12). El iPad va en la rama `ios` (proyecto de Claude Code en el Mac); lo que se le pasa en cada versión está en `IOS.md`.

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

- **(26-12) Un calendario con la contraseña mal echa de Agendario** (web y Android; fallo de la 3.4.0, lo primero que arreglar). Si Google, Fastmail o CalDAV rechazan la contraseña o el permiso de un calendario, el servidor responde 401 (`routes/appointments.ts`) y `lib/api.ts` lo toma por sesión caducada: cierra la sesión y lleva a la pantalla de entrada. Arreglo ya hecho en la rama `ios` (`lib/api.ts`): cerrar solo si el mensaje es «Sesión caducada», «Usuario desactivado» o «No autenticado». *Lite: no aplica (sin servidor ni calendarios externos).*
- **(26-12) Sombras de los botones de la ficha** (web): las de Editar · Duplicar · Historial · Portada · Borrar no se ven bien; se cortan en un borde recto por debajo y por los lados. Causa probable: `.web .ficha-subclip` (`ficha.css`) tiene `overflow: hidden` con muy poco margen (6 px a los lados, 4 px abajo). Dar aire sin romper el plegado de la banda ni cambiar la altura total de la página (arreglo del «temblor» de la 3.0.1).
- **(26-12) Calendario** (Fechas › Calendario):
  - **Botón de sincronizar** en el propio calendario: sincroniza las cuentas y vuelve a leer los eventos (sin la caché de 2 min; `events?fresh`).
  - **Vista Agenda** nueva: lista seguida por días para ir viendo todo (citas de Agendario y eventos de los demás calendarios). Ojo: el servidor entrega como mucho 62 días por consulta; cargar por tramos al bajar.
  - **Orden del selector: Agenda · Semana · Mes**, y **Agenda por defecto** (hoy Semana). Los enlaces con `?v=` siguen mandando.
  - **Número de semana del año** (ISO) en la vista Semana, en lugar de la semana del mes (`WeekView`, `Appointments.tsx`). Cambiar también el widget de Android (`CalWidgets.java`), que hace la misma cuenta.
  - **Cambiar el nombre de cada calendario**, en el engranaje de la vista (`CalendarsDialog`), junto al color. Solo en Agendario (no se renombra en Google ni Fastmail); guardarlo en las preferencias de la vista (`CalendarViewPref`) y usarlo en la leyenda, los eventos y los widgets. Hoy solo se puede renombrar la cuenta.
- **(26-12) Fechas › Eventos, botón «Hoy» del mes** (web y Android): ponerlo **a la izquierda de la flecha «›»** (hoy sale a su derecha y la empuja), para que las flechas no se muevan al aparecer (`Upcoming.tsx`). *Lite: encaja (mismo código), apuntado en `LITE.md`.*
- **(27-12) Marcar como cancelada una cita o un evento del calendario**, con **motivo** escrito. Icono de cancelada en la línea de tiempo y **en todos los sitios donde haya icono** (Calendario: Agenda, Semana y Mes; Citas; ficha; proyectos; widgets). Se entiende además: se puede reactivar y una cancelada no avisa. **Decidido (27-12):** en Google/Fastmail basta con añadir « - CANCELADA» detrás del título (se quita al reactivar; en Agendario se usa el icono, sin cambiar el título guardado); el evento enviado va sin aviso, para que no suene. *Lite: encaja para las citas (sin calendarios externos).*
- **(27-12) En el móvil, botones de la ficha solo con icono** (Editar, Duplicar, Historial, Portada, Borrar), en una sola línea. En pantallas anchas siguen con texto. *Lite: encaja.*
- **(27-12) Icono de «Duplicar»**: cambiar el «+» por **dos cuadrados solapados** (opción 1, elegida por Daniel). *Lite: encaja.*

## Versiones mayores

- **Versión 4: multiusuario con compartir** (16-12; decisiones de Daniel). Hoy: varios usuarios, cada uno solo ve lo suyo, sin compartir (se quitó en la 1.6.0). Destino: contactos privados por usuario; compartir **contactos sueltos o etiquetas completas** de usuario a usuario (**sin grupos de usuarios**). Reglas:
  - **Qué se comparte:** solo los **datos básicos** del contacto (nombre, teléfonos, correos, direcciones, webs, empresa, cargo, cumpleaños, notas del contacto…). **Nunca** registros de llamadas, apuntes, regalos ni historial: eso sigue siendo personal de cada uno, igual que etiquetas propias y favoritos.
  - **Espacio privado:** lo privado es privado; no se comparte (ni un contacto marcado privado ni sus datos).
  - **Etiquetas compartidas:** quien las recibe puede conectarlas con **sus** cuentas de correo (Gmail/Fastmail).
  - **Citas:** se decide **cita a cita** si es compartida o privada. Si un contacto es compartido, al crear la cita se **pregunta** «¿privada o pública?».
  - **Sincronización externa:** cada uno con lo suyo (cada usuario sincroniza su copia con sus cuentas).
  - **Al dejar de compartir:** cada uno **se queda con su copia**; hay que **avisar** de ello antes de confirmar.
  - A diseñar de raíz antes de picar código: cómo se modela la copia (referencia viva o copia propia), qué pasa si cambia el original mientras se comparte, borrados y la papelera.
- **MCP para hablar con Agendario** (16-12; idea para una **versión mayor**). Servidor MCP remoto (p. ej. `/mcp`, Streamable HTTP con `@modelcontextprotocol/sdk`) con herramientas que reutilizan lo que ya hay. **Token propio y revocable por usuario** en Ajustes; la IA de Daniel se conecta con cabecera `Authorization: Bearer …`. **Agendario no guarda ninguna clave de IA**. Dos fases: (1) solo lectura; (2) escritura con confirmación. **Nunca el espacio privado**. El servidor debe ser alcanzable desde internet y los datos viajan a la IA elegida. Aparte y sin IA: botón **«Informe de llamadas»** en PDF. *Lite: no aplica.*
- **Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7**: versiones mayores; probarlas aparte.

## Por probar o pulir

- **Por probar**: traer a Agendario una copia real de la Lite con un aviso de varias personas (arreglado en la 3.4.0, sin probar con una copia de verdad).
- **Citas en lenguaje natural**: pulir con el uso (tabla en `scripts/probar-citas.mts`).

## En suspenso

- **(En suspenso, 19-12) Purgar datos antiguos**: opción en Ajustes para limpiar avisos hechos, registro de llamadas e historial. Aplicaría también a la Lite.
- **(En suspenso) Outlook / Microsoft 365** cuando llegue la cuenta de empresa. Cuando la oficina pase a Outlook (principios de 2027): añadir la Gmail normal en el nuevo Outlook.

## Programado

- **Revisión de seguridad cada dos meses**: tarea programada el día 8 de los meses pares (primera, 08-02-2027); solo informa.

## Pendiente de la Lite

Todo en `LITE.md` (rama `lite`), parado hasta que Google Play apruebe la producción y Daniel lo diga. **Ko-fi: nunca en la landing de la Lite.**

- **(25-12) Listas de deseos con «buzón» en la nube** (probablemente Cloudflare): solo cuando la Lite esté aprobada, publicada en Google Play y al día con `main`. Detalle en `LITE.md` (rama `lite`).

## Decisiones tomadas

- 26-12: **`CALL_PHONE` y Google Play**: no es de los grupos restringidos (SMS y registro de llamadas), así que no pide el formulario de declaración. El registro de llamadas sí lo pediría.
- **Android Auto: cerrado (16-12).** Se queda como está (avisos, citas y notas por voz mediante notificaciones `MessagingStyle`; en la APK exige «Fuentes desconocidas» en el modo desarrollador de Android Auto). No se promociona (19-12: quitado de la landing).
- 12-12: **IA opcional para entender la cita: descartada**.
- 09-12: **F-Droid descartado**. **iOS**: como en `LITE.md` (meta de 150 € en Ko-fi para la Lite; la versión completa no irá a tiendas). **Donaciones**: ni botón ni enlace en la Lite ni en iOS (la landing de la Lite no publica la sección del café hasta tener producción en Google Play).
- 19-12: en la cita nueva «Escribe la cita» se enfoca **siempre** (`autoFocus={!vaultLevel}`).

## Estado

- **Última generada, instalada y comprobada: 3.4.0** (26-12, las 18 casillas del PDF).
- Al empezar otro chat: clonar el repo, leer `CLAUDE.md` y este fichero. Para generar: esperar a «genera».
