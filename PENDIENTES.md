# Pendiente para la próxima versión

> **Dónde está el trabajo (24-12):** **3.3.2** publicada, instalada y comprobada por Daniel. Nada a medias.

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

- **Borrar listas de deseos de otras personas** (24-12): en Regalos › Mis deseos › «Listas de otras personas», poder quitar cada lista **desde la propia fila**, con confirmación. Hoy solo hay «Quitar de mi Agendario» al final de la lista abierta, y **no sale si la lista no carga** (enlace anulado, lista borrada o servidor caído), así que esas no se pueden quitar (`RemoteLists` y `RemoteListPage` en `components/Wishes.tsx`; el servidor ya tiene `DELETE /wishes/remote`). Criterio propuesto: quitarla solo la borra de mi Agendario; lo que tenga elegido en esa lista sigue elegido, y la confirmación lo avisa. *Lite: no aplica (las listas de deseos son de la edición con servidor).*
- **Buscador de contactos (app)** (24-12):
  1. La ✕ junto al cuadro debe **borrar lo escrito y dejar el cursor en el buscador**, sin cerrarlo (`closeSearch` en `pages/ContactList.tsx` hoy borra y cierra). Criterio propuesto, por confirmar: con el cuadro ya vacío, la ✕ lo cierra como hasta ahora.
  2. Mientras se va filtrando, **el primer contacto queda tapado por el cuadro**. Causa probable, sin comprobar: al acortarse la lista se conserva el desplazamiento; habría que volver arriba al cambiar el texto. Reproducir antes de arreglar y revisar también las etiquetas.
  *Lite: encaja (mismo código), apuntado en `LITE.md`.*
- **Nombres de las compilaciones** (24-12): en `.github/workflows/android.yml` y `docker.yml`, añadir `run-name` para que en Actions salgan como «APK X.Y.Z» e «Imagen Docker X.Y.Z» (sacado de la etiqueta), diga lo que diga el último commit. *Lite: no aplica por ahora (sus compilaciones no salen de estas etiquetas).*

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

## Decisiones tomadas

- 12-12: **IA opcional para entender la cita: descartada**.
- 09-12: **F-Droid descartado**. **iOS**: como en `LITE.md` (meta de 150 € en Ko-fi para la Lite; la versión completa no irá a tiendas). **Donaciones**: ni botón ni enlace en la Lite ni en iOS (la landing de la Lite no publica la sección del café hasta tener producción en Google Play).
- 19-12: en la cita nueva «Escribe la cita» se enfoca **siempre** (`autoFocus={!vaultLevel}`).

## Estado

- **Última generada e instalada: 3.3.2** (24-12), comprobada.
- Al empezar otro chat: clonar el repo, leer `CLAUDE.md` y este fichero. Para generar: esperar a «genera».
