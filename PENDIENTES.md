# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

- (La 2.4.1 ya entregada incluye todo lo anterior. Falta comprobarlo en el PDF.)
- **Selector «Asociar a la etiqueta» cortado y sin desplazamiento** (Daniel, 07-12-2026): en la ficha, al tocar el icono de etiqueta de un teléfono, el panel de `ItemTag.tsx` quedaba recortado por la tarjeta (`overflow` de `.ficha-join glass`) y no se podía desplazar. Solución preparada: panel en `<body>` con `createPortal` + `position: fixed` (mismo patrón que `LabelInput floating`), `maxHeight` según el hueco libre (deja 96 px para la barra inferior), `overflow-y-auto` + `overscroll-contain` en todo el panel, se recoloca al desplazar/redimensionar. Typecheck OK. Falta probarlo en el móvil.
- **Editar un regalo ya regalado no deja cambiar el nombre** (Daniel, 07-12-2026): `GivenEditDialog` (`components/Gifts.tsx`) solo tenía día, valoración, anotación y foto. Solución preparada: campo «Nombre del regalo» (`title`, obligatorio, 200 caracteres) que se envía en el mismo `PATCH /gift-ideas/:id` (el servidor ya lo aceptaba). Typecheck OK. Falta probarlo en el móvil. Mirar si los regalos recibidos tienen el mismo problema.
- **Orden del formulario de citas** (Daniel, 07-12-2026): «Avisarme» y «¿En qué calendario se guarda?» van justo debajo de Empieza/Acaba y antes de «Con quién». Preparado en `AppointmentDialog` (`components/Appointments.tsx`): se mueve el bloque «Aviso y calendario» (con sus avisos y la nota 📱) encima de «Con quién». Typecheck OK. Falta que Daniel confirme que era eso.
- **Aviso «Sin conexión» como píldora en la cabecera** (Daniel, 07-12-2026): el aviso fijo tapaba la fila de etiquetas de Contactos. Preparado: `OfflineBanner` ya no es una píldora fija bajo la cabecera, sino `.offline-chip` (roja, dos líneas «Sin / conexión», `styles.css`) dentro de la cabecera, entre la foto del usuario (o «atrás») y el título, en `AppShell` y `Layout` (web). Al pulsarla sale la ventana de antes con un titular nuevo: «N cambios sin enviar al servidor» (o «No hay cambios sin enviar»). Los otros estados usan la misma píldora: «Enviando / cambios» (ámbar) y «Cambios / fallidos» (roja). Typecheck OK. Falta verlo en el móvil: con la píldora el título de las pestañas se descentra un poco mientras está visible.
- **Manual**: sin regenerar desde la 2.3.2 (en la 2.4.0/2.4.1 cambian la ficha —Editar, asas, Añadir siempre visible, Webs y redes aparte—, la pantalla Editar, Regalos en dos columnas, el aviso «trabajando en local» y los botones de tipo de dirección). Se rehace en la próxima versión que toque el manual.
- **Tabla de emoji del modo Colorido**: Daniel pidió verla (está en `ICON_EMOJI`, `components/Icon.tsx`). Enseñársela en el siguiente mensaje y cambiar lo que no le guste.

## Para el próximo PDF de comprobaciones

El PDF de la 2.4.1 incluye lo nuevo y lo de abajo; lo que Daniel no confirme se mantiene en la siguiente lista, con casillas ☐.

- **De la 2.4.1, 2.4.0 y 2.3.2**: ver el PDF de comprobaciones de la 2.4.1 (lo no confirmado pasa a la siguiente lista).
- **De la 2.3.1 (pendiente)**: «Ubicar en el mapa» en la app (se ve el mapa; «Estoy aquí» pide permiso y centra). Las otras pruebas de «Mapa y direcciones» ya están confirmadas.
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

## Revisión en Google Play (cuando Daniel diga)

Google Play se plantea con **Agendario Lite** (ver `LITE.md`), sin registro de llamadas. Nada que hacer hasta que Daniel lo diga.

## Más adelante / tareas de Daniel

- **Capacitor 9, react-router 8, Vite 8, TypeScript 7**: versiones mayores disponibles; probarlas aparte.
- **Norma fija**: cada versión lleva su entrada en `CHANGELOG.md`, apuntando ahí todos los cambios de la versión.
- **(En suspenso) Sincronizar con Outlook / Microsoft 365**, cuando llegue la cuenta de empresa: Microsoft Graph, solo Agendario → Outlook, carpeta «Agendario» y etiquetas como categorías, código de dispositivo; hace falta registrar una app en Microsoft Entra.
- Cuando la oficina pase a Outlook (principios de 2027): añadir la Gmail normal en el nuevo Outlook y dejar visibles solo sus contactos.
