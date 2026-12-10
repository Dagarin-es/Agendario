# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

- **Avisos: terminar, posponer y ver los terminados** (pedido el 10-12, tras un aviso cuya notificación se descartó sin tocar sus botones y luego, al abrir el aviso para editarlo, no había forma de darlo por hecho ni de moverlo):
  - **Al abrir/editar un aviso**: botones **Hecho**, **Posponer** (otro día u hora, con atajos como «Mañana» y «Elegir…») y **Reabrir** si ya estaba hecho. Si el aviso está enlazado con Todoist, todo se refleja allí (cerrar, reabrir, cambiar la fecha); si no, funciona igual sin Todoist.
  - **Notificación del móvil**: además de «✓ Hecho» y «+1 hora», poder elegir otro día (p. ej. «Mañana» y «Elegir…», que abra el aviso con el selector de fecha).
  - **Ver los avisos terminados**: ahora desaparecen de la lista y no hay dónde verlos. Añadir un filtro/pestaña «Hechos» en Avisos (y en la ficha del contacto), con «Reabrir». El servidor ya guarda `doneAt` y ya sabe reabrir en Todoist; falta la vista. **Decidido el 10-12: los hechos se conservan para siempre** (de momento).
  - También se apunta para la Lite (sin Todoist) en `LITE.md`.

- **Citas: traer eventos de un calendario a Agendario** (idea del 10-12; hoy solo van de Agendario al calendario, y solo las creadas en Agendario). Decidido con Daniel:
  - **Entrada**: las dos formas. **Importación automática opcional por calendario** (se marca qué calendarios se traen) y **traer a mano** eventos sueltos («Traer a Agendario» desde la lista de eventos del calendario).
  - **Qué trae el evento**: título, inicio y fin, todo el día, lugar, notas, aviso (alarma) e **invitados** (con su email). Lo que **no** viene del calendario y se completa en Agendario: contactos, proyecto, resultado de la cita y adjuntos (siguen viviendo solo en Agendario, como hasta ahora).
  - **Contactos**: se emparejan los **invitados por email** con los contactos de Daniel; los que no se reconozcan, y si no hay invitados, se **sugiere un contacto según el nombre del título** para confirmarlo a mano (sin asignar nada a ciegas).
  - **Cambios después**: la cita **se mantiene sincronizada en las dos direcciones** (fecha, título, lugar, notas, aviso); lo añadido solo en Agendario (contactos, resultado, proyecto, adjuntos) se conserva. Evento borrado en el calendario → a decidir al hacerlo (p. ej. la cita queda sin calendario, como ya pasa hoy).
  - **Técnica a tener en cuenta**: cambia la regla actual «solo citas creadas en Agendario» (`CLAUDE.md`, «Citas y calendarios»); `lib/ical.ts` y `lib/gcal.ts` tendrían que leer también los invitados (ATTENDEE / `attendees`); evitar duplicados con un identificador por evento; filtrar por rango de fechas al importar (no traer años de historia) y cuidar el volumen; los eventos repetidos del calendario (Agendario no tiene repetición) hay que decidir cómo se tratan; no traer los eventos que ya son citas de Agendario. Probar con Fastmail (CalDAV) y Google Calendar.
  - **Lite**: no aplica (la Lite tiene citas sin calendario externo).

**Desarrollo parado por una temporada** (decidido por Daniel el 08-12, tras la 2.6.1).

- **Nueva cita: elegir participantes por etiqueta y en bloque** (pedido el 10-12): en el desplegable de participantes al crear una cita, poder **filtrar los contactos por etiqueta** y **marcar varios a la vez** (con «marcar todos los que se ven» al filtrar). También se apunta para la Lite (ver `LITE.md`, rama `lite`).

- **Donaciones con Ko-fi** (pedido el 09-12): enlace a la página de Ko-fi de Daniel **solo en la web (landing dagarin.es/agendario) y en la versión completa** (sección Acerca de / ajustes, enlace que abre el navegador). **Nada en la Lite ni en Google Play** (la política de pagos de Play puede dar aviso por enlazar a otro método de pago). Pendiente de Daniel: crear la cuenta de Ko-fi y dar la URL.

## Decisiones tomadas el 09-12

- **F-Droid descartado** (ni oficial ni repositorio propio por ahora).
- **iOS**: se sigue como en `LITE.md` (idea lejana, solo con la Lite estable). Se valora usar Ko-fi (meta de apoyo) para costear la cuenta de Apple Developer (99 €/año); nada decidido.
- **Donaciones**: ni botón ni enlace en la Lite ni en iOS (Apple también rechaza a menudo los enlaces a Ko-fi).

## Para el próximo PDF de comprobaciones

Daniel dio por comprobado **todo lo de la 2.6.1** el 08-12 (y antes, todo lo anterior de las 2.x). Solo queda sin marcar lo de abajo; las pruebas de listas de deseos (regalos) las deja para más adelante.

- **De la 1.7.0 (llamadas)**:
  - Al colgar, tocar la notificación abre la pantalla sencilla de anotar (foto, nombre, empresa, teléfono, llamada y duración).
  - «Crear aviso» desde la llamada: queda en el contacto y enlazado a la llamada.
  - En Avisos se ve «De la llamada del…» con enlace, y en la ficha el despertador.
  - El botón «Aviso» de la notificación abre la misma pantalla, y funciona «Ver ficha completa».
  - Foto o iniciales en la notificación al colgar, en la llamada en curso y en Android Auto.
  - Llamadas de desconocidos: «Descartar» con Deshacer 5 s, descartar deslizando y pregunta si hay varias del mismo número.
- **De la 1.6.0 (listas de deseos)**:
  - «Entre varios»: un mismo deseo solo se puede elegir una vez.
  - «La sorpresa»: tú no ves quién ha elegido qué antes de la fecha.
  - Pasada la fecha, la revelación pasa los regalos a Recibidos.
  - «¿Falta alguien?»: sugerir invitados (máximo 5 pendientes).
  - «Añadir a mi Agendario» desde la página del invitado.
  - Pegar el enlace de la lista de otra persona y apuntar un regalo como comprado.
  - Regalos recibidos de personas que no están en tus contactos.

## Más adelante / tareas de Daniel

- **Purgar datos antiguos** (idea del 10-12, para más adelante): una opción en Ajustes para limpiar a mano (y quizá automática, con plazo elegido) los **avisos hechos**, el **registro de llamadas** y el **historial de modificaciones de los contactos**. Hoy los avisos hechos y las llamadas se guardan para siempre y el historial de contactos 60 días. Avisar antes de borrar y valorar copia previa. Aplicaría también a la Lite (anotado en `LITE.md`).
- **Revisión de seguridad cada dos meses** (pedida el 08-12): tarea programada el día 8 de los meses pares, la primera el 08-02-2027. Solo informa; no cambia nada.
- **Importar desde la Lite**: comprobado en la 2.6.1 (lo demás de la Lite, Google Play incluido, se lleva en otro chat). Si la Lite añade proyectos o etiquetas de dato, comprobar que la importación los trae.
- **Cambios de la completa que también valen para la Lite**: se apuntan en `LITE.md` (rama `lite`, sección «Pendiente para la próxima versión de la Lite»); la Lite no se toca hasta que Google Play la apruebe y Daniel lo diga.
- **Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7**: versiones mayores disponibles; probarlas aparte.
- **Norma fija**: cada versión lleva su entrada en `CHANGELOG.md`, apuntando ahí todos los cambios de la versión.
- **(En suspenso) Sincronizar con Outlook / Microsoft 365**, cuando llegue la cuenta de empresa: Microsoft Graph, solo Agendario → Outlook, carpeta «Agendario» y etiquetas como categorías, código de dispositivo; hace falta registrar una app en Microsoft Entra.
- Cuando la oficina pase a Outlook (principios de 2027): añadir la Gmail normal en el nuevo Outlook y dejar visibles solo sus contactos.
