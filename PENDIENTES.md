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

- **Botón «Sincronizar todo ahora»** (pedido el 12-12): un solo botón que lance a la vez **todas las vías de sincronización que Daniel tenga configuradas** (cuentas de Fastmail/CardDAV, cuentas de Gmail, calendarios de las citas y Todoist; en la app, también refrescar los avisos y alarmas del móvil), sin tener que ir una por una. Solo ejecuta las que existan y estén activas. Al terminar, muestra el resultado de cada vía (bien, con error o nada que hacer), con el error concreto si falla. Ya existen las llamadas por vía (`POST /sync/:id/run`, `POST /gmail/sync`, `POST /calendar-sync`, empuje y sondeo de Todoist): falta una ruta que las encadene, con cerrojo para que no se pisen con las automáticas. Ponerlo en Ajustes › Sincronización y, a ser posible, accesible desde el menú. **Límite que hay que decir en la pantalla**: Agendario no puede forzar la sincronización de Google del propio móvil (la que lleva los contactos a la agenda de Android y a WhatsApp); eso lo hace el móvil por su cuenta.

- **Citas: buscar el lugar también entre los contactos** (pedido el 12-12): al elegir el lugar de una cita, además del buscador de direcciones (Photon) y el mapa, poder **buscar entre los contactos de Daniel** (un restaurante, un local, una empresa que tiene en la agenda), porque a veces el sitio no es una dirección suelta sino un contacto. Al elegir uno, se rellena el lugar con su nombre y su dirección (con las coordenadas si la tiene geolocalizada) y, si el contacto tiene varias direcciones, se pregunta cuál. Valorar: buscar por nombre, empresa y dirección; mostrarlos en una sección aparte («En tus contactos») encima de los resultados del buscador; y **proponer añadir ese contacto como participante** de la cita (sin hacerlo solo). Si el contacto no tiene dirección, avisar. Mirar `AddressSearch.tsx` (`AddressDialog`) y el campo de lugar de `AppointmentDialog`; el lugar de la cita guarda `locationText`, `locationLat` y `locationLon`.
  - **Lite**: también aplica (anotado en `LITE.md`).

- **Citas: preguntar primero el proyecto** (pedido el 12-12): al crear una cita, el campo **Proyecto** va **antes** de «Con quién» (hoy está al final del formulario). Al elegir proyecto, el desplegable de personas muestra **primero los participantes de ese proyecto** y después el resto (`ContactPicker` ya admite `first`; falta que `AppointmentDialog` coloque el proyecto arriba y le pase sus participantes). Sin proyecto, el desplegable queda como ahora. Conviene que, si se cambia el proyecto con personas ya elegidas, no se pierda ninguna. Encaja con el selector múltiple de participantes apuntado arriba.
  - **Lite**: no aplica; los proyectos son solo de la completa.

- **Citas en lenguaje natural y «Cita rápida»** (idea del 12-12; decidido con Daniel: lector local, sin IA): escribir la cita como una frase, p. ej. «El martes 23 a las 10:30 cita de 1 hora con Josep para el proyecto integración en Tecnovisión», y que Agendario **proponga** la cita; nada se guarda sin que Daniel la revise.
  - **Lector local** (sin IA, sin salir del servidor, gratis, privado, funciona sin conexión): reglas en castellano en `packages/shared` (código puro, sirve a la web, la app y la Lite). Entiende: **fecha** (hoy, mañana, pasado mañana, «el martes 23», «23 de diciembre», «el 23», «el próximo martes», «dentro de 3 días»); **hora** («a las 10:30», «10.30», «a las 5 de la tarde», «a mediodía»); **duración** («de 1 hora», «hora y media», «45 minutos», «de 10:30 a 11:30»); «todo el día»; **personas** tras «con» (varias: «con Josep y Marta»); **proyecto** tras «para el proyecto…» / «del proyecto…»; **lugar** («en…»). Lo que sobra es el título. Zona horaria Europe/Madrid.
  - **Reglas de prudencia**: lo que no entienda se deja **en blanco** para rellenarlo a mano; si hay varias opciones (varios «Josep»), se **muestra la lista** y elige él; sin hora de fin, duración por defecto (a decidir; 1 hora); fecha pasada → se pregunta o se propone la siguiente. **Si el día de la semana no coincide con el número** (p. ej. «martes 23» cuando el 23 de diciembre de 2026 es miércoles), avisar: «¿el martes 22 o el miércoles 23?». **Ambigüedad «en»**: en «proyecto integración en Tecnovisión», «en Tecnovisión» puede ser parte del nombre del proyecto o el lugar → probar primero el **nombre de proyecto más largo que exista** y, si no, tratarlo como lugar (buscando también entre los contactos, ver el apunte del lugar).
  - **Lugar con «en»** (añadido el 12-12): al escribir «en», ir **buscando entre los contactos** (por nombre, apodo y empresa) por si se está escribiendo un sitio que es un contacto (un restaurante, un local), y ofrecer también las direcciones del buscador. Además, **«en su casa», «en su trabajo», «en su oficina»…** (y «en casa de Josep»): «su» es **la persona de la cita**; se coge **la dirección de ese contacto según el tipo** (Casa, Trabajo u otra etiqueta de dirección, `AddressTypeChips`). Reglas: si la cita tiene **varias personas** y no está claro de quién, preguntar; si el contacto **no tiene** una dirección de ese tipo, avisarlo y enseñar las que sí tiene; «trabajo» también puede salir de la **dirección de la empresa enlazada** (`CompanyAddress`); si el tipo tiene **varias direcciones**, elegir una. Se guardan las coordenadas si la dirección está geolocalizada. **Confirmado el 12-12**: también «**en mi casa**», «**en mi oficina**» (con el contacto propio, `users.me_contact_id`; si no lo tiene definido, avisar y dejar elegirlo) y las formas sin «su»: «**en el trabajo**», «**en la oficina**», «**en casa**» (o «en la casa») **de alguno de los contactos de la cita**: se miran las direcciones de los participantes y, si solo una persona tiene una de ese tipo, se propone; si varias, se muestra la lista «Casa de Josep · Trabajo de Marta…» para elegir. Va junto al apunte «Citas: buscar el lugar también entre los contactos».
  - **Autocompletar mientras escribe**: al detectar «con» y seguir escribiendo, ir mostrando la lista de contactos que coinciden (por nombre, apodo y empresa); lo mismo con los proyectos tras «proyecto». Lo elegido se queda como etiqueta (chip) que se puede quitar.
  - **Dos entradas, mismo lector**: (1) un **cuadro «Escribe la cita» arriba de la ventana de nueva cita**, que va rellenando el formulario de debajo (fecha, hora, personas, proyecto, lugar) y se revisa antes de guardar; si la ventana se abre **desde la ficha de un contacto**, esa persona ya viene como participante y las que se añadan en la frase son **personas más**. (2) un botón **«Cita rápida»** accesible desde cualquier sitio, **sin elegir contacto antes**: abre un cuadro solo para escribir y muestra la cita propuesta en una tarjeta con «Crear» y «Editar». **«Cita rápida» irá en el menú desplegable de la app cuando se haga ese menú** (Daniel, 12-12); mientras tanto, ponerlo en un sitio fácil de alcanzar (p. ej. un botón en la pestaña de citas de Fechas) y dejarlo preparado para moverlo.
  - **Comprobación**: al no haber tests automáticos, dejar una **tabla de frases de ejemplo** con el resultado esperado (en el propio código o en `docs/`) y probarla al hacerlo.
  - **Lite**: **sí aplica**, menos el proyecto (los proyectos son solo de la completa): anotado en `LITE.md`.

**Desarrollo parado por una temporada** (decidido por Daniel el 08-12, tras la 2.6.1).

- **Cumpleaños dentro de «Fechas importantes» y widgets de Android** (pedidos el 11-12 por testers de la beta de la Lite): el detalle y las dudas están en `LITE.md` (rama `lite`, sección «Pendiente para la próxima versión de la Lite»). En la completa: el cumpleaños se podría mostrar y editar entre las fechas importantes sin cambiar el campo `birthday` (que usan Gmail, CardDAV, .vcf y las copias), y los widgets (fechas con semáforo de regalo, y uno grande con la foto y el enlace del regalo) valdrían también para la APK.
- **Felicitación el mismo día** (propuesta el 11-12 por un tester de la beta de la Lite; **decidido: se hará**): no habrá envío automático de WhatsApp ni correo, pero sí una **notificación a las 9:00** («Hoy es el cumpleaños de … ¿Quieres felicitarle?») con botones según las acciones por defecto del contacto (llamar, WhatsApp, correo) y un **«Recordármelo dentro de…»**. Detalle en `LITE.md`.
- **Semáforo de los widgets** (decidido el 11-12): gris o sin color mientras falta mucho; ámbar a un mes (≤30 días) sin regalo; rojo a 15 días (≤15) sin regalo; verde con el regalo comprado. Además, widget de **Favoritos** (tocar abre la ficha) y de **idea rápida de regalo**.

- **Nueva cita: elegir participantes por etiqueta y de uno en uno hasta juntar varios** (pedido el 10-12 y ampliado el 12-12; vale para citas y para cualquier otro sitio donde se elijan participantes o contactos, p. ej. avisos, proyectos o regalos recibidos de varios contactos): el selector de contactos pasa a ser de **selección múltiple con lista de elegidos**:
  - Se puede **filtrar por etiqueta** y buscar por nombre; al filtrar, un «marcar todos los que se ven».
  - Cada contacto que se señala **sube a la lista de elegidos** (arriba o en un recuadro aparte), sin cerrar el buscador: se busca otro, se señala y sube también, tantas veces como haga falta.
  - En la lista de elegidos se puede **quitar uno** que haya subido por error (con una ✕), sin perder el resto.
  - Al pie, dos botones: **«Añadir participantes seleccionados»** (confirma y cierra, con el número entre paréntesis) y **«Cancelar»** (cierra sin cambiar nada).
  - Reutilizar o ampliar `ContactPicker` (hoy ya tiene `first`: participantes delante) para que sirva igual en todos los sitios. También se apunta para la Lite (`LITE.md`).

- **Donaciones con Ko-fi** (pedido el 09-12; página creada el 10-12): **ko-fi.com/dagarin** («Agendario - By Dagarin»), con PayPal (Daniel no usa Stripe por ahora), café por defecto de 3 € y **meta de 150 € «¿Quieres Agendario Lite en tu iPhone?»** (cubre la cuenta de Apple Developer, unos 120 €/año, más las comisiones de PayPal). Mensaje fijo en todas partes: **es solo una propina, Agendario y Lite son y seguirán siendo gratis, y la versión para iPhone (será la Lite; la completa necesita servidor y permisos que no encajan en las tiendas) solo se hará si se llega a la meta.** Queda:
  - **Landings** (preparadas el 10-12; Daniel las sube a WordPress): sección nueva `#cafe` («Solo si te apetece») justo antes del pie y enlace «☕ Invítame a un café» en el pie, en `docs/web/agendario-landing.html`, `agendario_en.html` (en inglés) y `regalario-landing.html`. Pasarlas al repositorio con la próxima versión (el zip las sustituye; si no van dentro se pierde el cambio).
  - **App completa**: enlace a Ko-fi en Acerca de / Ajustes (abre el navegador; solo la completa).
  - **Lite**: ver `LITE.md`. Daniel pidió también la sección en la landing de la Lite (`lite-landing.html`, rama `lite`), pero choca con lo decidido el 09-12 («ni enlace en la Lite ni en Play»): esa landing es la web que Google Play enseña como contacto de la app. **Recomendado no publicarla en WordPress hasta que Google apruebe la producción** (o decidirlo de nuevo).
  - La página de Ko-fi lleva textos en castellano con una línea en inglés (Ko-fi solo existe en inglés) y dos galerías de capturas (Agendario y Lite).

## Decisiones tomadas el 09-12

- **F-Droid descartado** (ni oficial ni repositorio propio por ahora).
- **iOS**: se sigue como en `LITE.md` (idea lejana, solo con la Lite estable). **Actualizado el 10-12**: ya hay meta en Ko-fi (150 €) para costear la cuenta de Apple Developer y hacer la **Lite** para iPhone, solo si se llega; la versión completa no irá a ninguna tienda.
- **Donaciones**: ni botón ni enlace en la Lite ni en iOS (Apple también rechaza a menudo los enlaces a Ko-fi). *Matizado el 10-12: la landing de la Lite sí llevaría la sección del café, pero no se publica hasta tener producción en Google Play.*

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
