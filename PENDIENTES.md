# Pendiente para la próxima versión

> **Dónde está el trabajo (27-12):** **3.5.0** publicada, instalada y comprobada. La Lite espera la respuesta de Google a la solicitud de producción (enviada el 26-12). El iPad va en la rama `ios` (proyecto de Claude Code en el Mac); lo que se le pasa en cada versión está en `IOS.md`.

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

- **(28-12) Ficha › Teléfonos: cambiar «Borrar» por «Llamar»** en cada número (igual que el «Llamar» de arriba: aviso previo y «¿Apuntar la llamada?»). Borrar pasa dentro del lápiz (la ventana «Editar teléfono» hoy no tiene ese botón: añadirlo, con confirmación).
- **(28-12) Ficha › Emails: cambiar «Borrar» por un botón de correo** en cada dirección; borrar, dentro del lápiz. Si la dirección es larga, en dos líneas para que no se pise con los botones.
- **(27-12) Cancelar una cita o evento: botón «Guardar» bajo las observaciones**, al abrir el cuadro de cancelar, para no tener que bajar hasta el final de la pantalla (sobre todo en la app).
- **(27-12) Calendario: botones en la cabecera**, a la derecha, junto a «Fechas», en este orden: **actualizar · filtro · hoy**.
- **(27-12) Calendario: el selector Agenda · Semana · Mes fijo** al desplazar la pantalla arriba o abajo (va con el cambio anterior).
- **(27-12) Efemérides: añadir un enlace a una web** (un campo para la dirección en la efeméride y poder abrirla desde su ficha).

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

- **Última generada, instalada y comprobada: 3.5.0** (27-12, todas las casillas del PDF correctas).
- Al empezar otro chat: clonar el repo, leer `CLAUDE.md` y este fichero. Para generar: esperar a «genera».
