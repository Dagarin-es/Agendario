# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

- **Efemérides: galería de fotos y PDF** (Daniel, 12-12): en cada efeméride (`personal_events`, hoy con una sola foto) poder tener **varias imágenes** (galería con visor, orden y borrar) e **incluso algún PDF** (adjunto abrible/descargable). Idea técnica: reutilizar el sistema de adjuntos (`interaction_attachments`/`lib/attachments.ts`: tipo comprobado por bytes, 25 MB, miniatura con sharp) con una tabla nueva o columna `personal_event_id`, ponerla en `TABLES` de copias (tras `personal_events`) y mantener la foto actual como portada de la galería. **Lite**: encaja (anotado en `LITE.md`).
- **Citas — tanda del 12-12 (tras probar la 2.7.2)** (Daniel: «ya casi tenemos el componer»):
  - **Nombres largos**: «con Josep Salada y Fernando Flores» se cortaba en «Fernando» (la continuación tras una coma admitía pocas palabras). Debe coger el nombre completo.
  - **Título limpio**: no deben quedar palabras sueltas del texto en el título («dentro», «a», «el día»…). Quitar las palabras de enlace que quedan aisladas tras lo reconocido; y que «el día 23 de diciembre» se lea entero.
  - **✓ en «Empieza» y «Acaba»** (en «Desde»/«Hasta» si es todo el día), en vez de la fila de ✓ junto a «Cuándo».
  - **Calendario por texto**: poder decir en qué calendario se anota («en el calendario Trabajo»); se marca en la línea, se rellena «¿En qué calendario se guarda?» con ✓ y hay lista de calendarios al escribirlo. (**Lite**: no aplica, la Lite no tiene calendarios externos.)
  - **Dirección elegida**: la lista «Direcciones de las personas de la cita» solo debe verse mientras no haya lugar escrito. El botón **«Un contacto»** del lugar debe enseñar primero los contactos de la cita.
  - **Fallo al pulsar fuera de «Nueva cita»**: la ventana se cierra pero la ficha queda sin poder desplazarse (bloqueo de scroll). Arreglar el cierre de ventanas (contador de bloqueos en `Modal`).
  - **Límite de 4 citas en pantalla + «Ver más»** (futuras y pasadas; las futuras, las más cercanas primero), con ventana de dos vistas: (1) **calendario** con todos los días con cita marcados con un icono (futuras de un color, pasadas de otro; varias en un día → número entre paréntesis; pulsar un día muestra sus citas) y (2) **lista** con todas, con fecha de inicio elegible y botones «Hoy», «Solo futuras» y filtro por proyecto.
  - **Llamadas y apuntes (ficha)**: botones para filtrar «solo las que tienen anotaciones» y por proyecto.
  - **Lite**: encaja el límite de 4 + «Ver más» con calendario y lista, el filtro de Llamadas y apuntes, y los arreglos de nombre/título/✓ de «Escribe la cita» (anotado en `LITE.md`).
- **«Borrar» de «Escribe la cita» a la izquierda** (Daniel, 12-12): el botón estaba a la derecha del cuadro y se iba el ratón sin querer; ahora va a la izquierda de la línea, con separación. **Hecho en el código del repositorio local, sin subir** (entra en la próxima versión; en la Lite aplica igual si lleva «Escribe la cita»).
- **Foto por defecto de la empresa al crear un contacto** (Daniel, 12-12): al **crear** un contacto **sin foto** cuya empresa es otro contacto de Agendario (empresa enlazada, `organizationContactId`, p. ej. la elegida al buscarla), se le pone por defecto **la foto de esa empresa** (copia independiente; luego se puede cambiar o quitar). Solo al crear y solo si la empresa tiene foto; nunca pisa una foto ya puesta ni se repone si se quita. Ir en la misma versión que «descargar / reutilizar foto» (misma copia de foto entre contactos). **Lite**: encaja (anotado en `LITE.md`).
- **Idea por decidir: IA opcional para entender la cita** (pregunta de Daniel, 12-12; sin decidir): cada persona pondría su propia clave de API (o un modelo local tipo Ollama) para que entienda frases libres. Planteamiento a valorar: solo como **respaldo cuando el lector normal no entienda**, enviando **solo la frase** (nunca contactos ni direcciones), con respuesta en el mismo formato `CitaTexto`; personas, proyecto y lugar se siguen resolviendo en local. Apagado por defecto. En la Lite habría que declararlo en Play (datos a un tercero). No se hace hasta usar la 2.7.2 unas semanas y ver cuánto se queda corto el lector.
- **Fotos de contacto: descargar en máxima resolución y reutilizar en otro contacto** (Daniel, 12-12): (1) botón **«Descargar foto»** en el visor de la foto (y en la ficha) que baje la imagen en la mayor resolución guardada (hoy se guarda reducida con sharp: comprobar qué tamaño se conserva y, si hace falta, guardar también el original o subir el límite); en la APK, guardar en descargas/galería (`MaterialYouPlugin`). (2) **«Usar la foto de otro contacto»**: en el selector de foto (`ImagePicker`/`PhotoCropper`), opción para elegir un contacto y copiar su foto (con recorte) al contacto actual; la copia es independiente (no enlazada) y el historial lo anota. Valorar lo mismo para la portada. **Lite**: encaja (anotado en `LITE.md`).
- **Cita rápida en el menú desplegable de la app** (Daniel, 12-12): hoy el botón «⚡ Cita rápida» está en Fechas → Citas (hecho en la 2.7.0); cuando se haga el menú desplegable de la app, moverlo allí (`AppointmentDialog quick`).
- **Selector múltiple de personas**: ya lo usan citas, proyectos, regalos recibidos y efemérides (`ContactMultiPicker`). Falta decidir si también en **Avisos** (`ReminderDialog`, un solo contacto) y en el selector de contacto de la ventana de «Un contacto» del lugar (es de uno solo, a propósito).
- **Citas en lenguaje natural**: pendiente de pulir con el uso: frases que el lector no entienda (la tabla de pruebas está en `scripts/probar-citas.mts`; al añadir una frase nueva, añadirla allí). La pantalla en vivo (2.7.1) se juzga con el uso: si algo de la tarjeta no queda claro, apuntarlo aquí.

- **Citas: traer eventos de un calendario a Agendario** (idea del 10-12; hoy solo van de Agendario al calendario, y solo las creadas en Agendario). Decidido con Daniel:
  - **Entrada**: las dos formas. **Importación automática opcional por calendario** (se marca qué calendarios se traen) y **traer a mano** eventos sueltos («Traer a Agendario» desde la lista de eventos del calendario).
  - **Qué trae el evento**: título, inicio y fin, todo el día, lugar, notas, aviso (alarma) e **invitados** (con su email). Lo que **no** viene del calendario y se completa en Agendario: contactos, proyecto, resultado de la cita y adjuntos (siguen viviendo solo en Agendario, como hasta ahora).
  - **Contactos**: se emparejan los **invitados por email** con los contactos de Daniel; los que no se reconozcan, y si no hay invitados, se **sugiere un contacto según el nombre del título** para confirmarlo a mano (sin asignar nada a ciegas).
  - **Cambios después**: la cita **se mantiene sincronizada en las dos direcciones** (fecha, título, lugar, notas, aviso); lo añadido solo en Agendario (contactos, resultado, proyecto, adjuntos) se conserva. Evento borrado en el calendario → a decidir al hacerlo (p. ej. la cita queda sin calendario, como ya pasa hoy).
  - **Técnica a tener en cuenta**: cambia la regla actual «solo citas creadas en Agendario» (`CLAUDE.md`, «Citas y calendarios»); `lib/ical.ts` y `lib/gcal.ts` tendrían que leer también los invitados (ATTENDEE / `attendees`); evitar duplicados con un identificador por evento; filtrar por rango de fechas al importar (no traer años de historia) y cuidar el volumen; los eventos repetidos del calendario (Agendario no tiene repetición) hay que decidir cómo se tratan; no traer los eventos que ya son citas de Agendario. Probar con Fastmail (CalDAV) y Google Calendar.
  - **Lite**: no aplica (la Lite tiene citas sin calendario externo).

**Desarrollo parado por una temporada** (decidido por Daniel el 08-12, tras la 2.6.1).

- **Cumpleaños dentro de «Fechas importantes» y widgets de Android** (pedidos el 11-12 por testers de la beta de la Lite): el detalle y las dudas están en `LITE.md` (rama `lite`, sección «Pendiente para la próxima versión de la Lite»). En la completa: el cumpleaños se podría mostrar y editar entre las fechas importantes sin cambiar el campo `birthday` (que usan Gmail, CardDAV, .vcf y las copias), y los widgets (fechas con semáforo de regalo, y uno grande con la foto y el enlace del regalo) valdrían también para la APK.
- **Felicitación el mismo día** (propuesta el 11-12 por un tester de la beta de la Lite; **decidido: se hará**): no habrá envío automático de WhatsApp ni correo, pero sí una **notificación a las 9:00** («Hoy es el cumpleaños de … ¿Quieres felicitarle?») con botones según las acciones por defecto del contacto (llamar, WhatsApp, correo) y un **«Recordármelo dentro de…»**. Detalle en `LITE.md`.
- **Semáforo de los widgets** (decidido el 11-12): gris o sin color mientras falta mucho; ámbar a un mes (≤30 días) sin regalo; rojo a 15 días (≤15) sin regalo; verde con el regalo comprado. Además, widget de **Favoritos** (tocar abre la ficha) y de **idea rápida de regalo**.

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

**Nuevo de la 2.7.2 (sin comprobar)**:

- «Escribe la cita» **sin tarjeta**: lo entendido se marca en la línea (día y hora azul, nombres índigo, proyecto violeta, lugar rosa; ámbar si falta decidir) y el formulario lleva ✓ en título, Cuándo (día/hora/duración), Proyecto, Con quién y Dónde; la ✓ desaparece si tocas el campo a mano.
- Varias personas en la misma línea: «con Josep y Marta», «con Josep, Marta y Ana», «con josep y marta» (en minúsculas), y «con Marta, llevar café» deja «llevar café» en el título.
- Teclado en la web: al escribir un nombre, un proyecto tras «proyecto» o un lugar tras «en» sale la lista debajo; ↑ ↓ para moverse, Tab o Intro elige (el nombre queda completo y marcado en la línea), Esc cierra la lista sin cerrar la ventana. En el móvil, tocar la sugerencia.
- Avisos cortos bajo el cuadro: día que no cuadra, fecha pasada, «¿Qué “Josep”?», «no encuentro a…», «¿Dónde exactamente?».
- Frases largas: el cuadro crece y las marcas siguen alineadas con el texto (también en el móvil y en modo oscuro).

**Nuevo de la 2.7.1 (sin comprobar)**:

- «Escribe la cita» en vivo: la tarjeta «Así va quedando la cita» (Título, Día, Hora, Duración, Personas, Proyecto, Lugar) se llena según escribes; las personas salen como fichas con ✕ (probar «con Josep y Marta» y un nombre que coincida con varios); el formulario de debajo se rellena solo y **no pisa lo que cambies a mano**.
- Lugar: al escribir «en …» salen «En tus contactos» y «Direcciones del buscador»; el contacto que **es** la empresa va antes que sus trabajadores (también en «Un contacto» y en el buscador de personas).

**Nuevo de la 2.7.0 (sin comprobar)**:

- Citas: «Escribe la cita» (frases con día, hora, duración, personas, proyecto y lugar), «Cita rápida», día de la semana que no cuadra, varios «Josep», «en su casa / en mi oficina / en el trabajo».
- Selector múltiple de personas (citas, proyectos, regalos recibidos, efemérides): filtro por etiqueta, Elegidos, quitar uno, Añadir/Cancelar.
- Cita: proyecto antes que las personas; lugar «Un contacto» (con su dirección y la oferta de añadirlo).
- Avisos: Hecho / Posponer / Reabrir al editar, pestaña «Hechos», botón «Hechos» en la ficha, reflejo en Todoist.
- App: botón «Otro día…» en la notificación de un aviso (instalar la APK 2.7.0).
- Ajustes → Sincronización → «Sincronizar todo ahora» con cada vía (Fastmail/CardDAV, Gmail, calendarios, Todoist).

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
