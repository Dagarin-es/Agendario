# Pendiente para la próxima versión

> **Dónde está el trabajo (25-12):** **3.3.3** instalada y comprobada. En marcha: Agendario en el iPad (iPad Pro y Mac con Xcode 27.3; el proyecto irá en el disco externo de 1 TB; aún no hay proyecto iOS en el repositorio).

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

- **(26-12) Gustos: color favorito y tallas.** Color favorito, y una lista de tallas con «de qué» (zapatos, pantalones, camisetas, camisas… o lo que se escriba) y su talla, con «Añadir talla». Sigue siendo personal de cada usuario; incluirlo al compartir la ficha dentro de «Gustos» (`contact_tastes` necesita migración). *Lite: aplica.*
- **(26-12) Ficha › Regalos: pestañas en una línea.** Con los contadores, «Gustos» salta a una segunda fila (visto en la web, recuadro a media página). Hacer los botones algo más pequeños (`MiniTabs` en `GiftExtras.tsx`) para que quepan las cuatro, también en el móvil. *Lite: aplica (mismo código).*
- **(26-12, confirmado) Distribución de la ficha a medida**: solo las secciones de **debajo de Direcciones** (Direcciones y lo de arriba no se mueven). Un **asa en cada sección** para arrastrar y soltar, sin botón de editar; **siempre por contacto** (sin distribución general). En la web, **botón derecho sobre el asa** (o mantenerla pulsada unos 2 s sin moverla): **media pantalla**, **ancho completo** o **restablecer orden original**. En el móvil solo cuenta el orden; mantener pulsada el asa sin moverla muestra «Restablecer orden original». Se guarda por usuario y contacto (`contact_prefs`). *Lite: aplica.*
- **(26-12) Ficha: fuera la pestaña «Otros»**; en su sitio, pestaña **«Redes y webs»** (junto a Teléfonos y Emails), y se quita el recuadro «Webs y redes» de abajo. El **apodo** se muestra bajo el nombre (si lo tiene); apodo y «Nombre en el móvil» se editan en Editar contacto. *Lite: aplica.*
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
- **Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7**: versiones mayores; probarlas aparte.
- **(En suspenso, 19-12) Purgar datos antiguos**: opción en Ajustes para limpiar avisos hechos, registro de llamadas e historial. Aplicaría también a la Lite.
- **(En suspenso) Outlook / Microsoft 365** cuando llegue la cuenta de empresa. Cuando la oficina pase a Outlook (principios de 2027): añadir la Gmail normal en el nuevo Outlook.
- **Revisión de seguridad cada dos meses**: tarea programada el día 8 de los meses pares (primera, 08-02-2027); solo informa.
- **Importar desde la Lite**: si la Lite añade proyectos o etiquetas de dato, comprobar que la importación los trae.
- **Apuntar en `LITE.md`** el foco en «Escribe la cita» (beta.6) cuando toque.

## Pendiente de la Lite

Todo en `LITE.md` (rama `lite`), parado hasta que Google Play apruebe la producción y Daniel lo diga. **Ko-fi: nunca en la landing de la Lite.**

- **(25-12) Listas de deseos con «buzón» en la nube** (probablemente Cloudflare): solo cuando la Lite esté aprobada, publicada en Google Play y al día con `main`. Detalle en `LITE.md` (rama `lite`).

- **(25-12) «Traer de Agendario Lite» (desde la Lite 1.1.0)**: `apps/server/src/lib/liteImport.ts` no traduce los ids de `reminders.other_contact_ids`, así que al traer una copia se perderían las demás personas de un aviso de varias. Arreglarlo en la próxima versión de la completa.
- **(25-12) Información en los mensajes de error**: junto a mensajes como «Sesión caducada» debe salir una (i) dentro de un círculo que, al pulsarla, explique qué es y cómo solucionarlo. Para todos los mensajes de este tipo, en web y APK. (Hoy «Sesión caducada» sale porque la sesión dura 30 días desde que se entra y no se renueva; se arregla con Menú › Salir y volviendo a entrar.)
- **(25-12) Sesión caducada**: (a) renovar la sesión con el uso, para que solo caduque tras 30 días sin abrir la app; (b) si caduca, llevar a la pantalla de entrada explicando el motivo, en vez de dejar el texto rojo sobre la lista.

## Decisiones tomadas

- 12-12: **IA opcional para entender la cita: descartada**.
- 09-12: **F-Droid descartado**. **iOS**: como en `LITE.md` (meta de 150 € en Ko-fi para la Lite; la versión completa no irá a tiendas). **Donaciones**: ni botón ni enlace en la Lite ni en iOS (la landing de la Lite no publica la sección del café hasta tener producción en Google Play).
- 19-12: en la cita nueva «Escribe la cita» se enfoca **siempre** (`autoFocus={!vaultLevel}`).

## Estado

- **Última generada: 3.3.3** (25-12). Última instalada y comprobada: 3.3.3 (25-12).
- Al empezar otro chat: clonar el repo, leer `CLAUDE.md` y este fichero. Para generar: esperar a «genera».
