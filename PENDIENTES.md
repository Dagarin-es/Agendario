# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

- (Nada pendiente de la 2.3.0: todo hecho. Falta comprobarlo en el PDF.)
- **Diálogo «Añadir cuenta de calendario»** (Daniel, 06-12-2026; `AddCalendarDialog` en `apps/web/src/components/Appointments.tsx`): los tres botones (Fastmail / Google Calendar / Otro calendario) se parten en dos líneas y no quedan bien. Sustituirlos por **un desplegable «Tipo de cuenta»** (cuadro de selección de cristal) con **Gmail, Fastmail y CalDAV**, y que **cambien las opciones** de debajo según el tipo (Gmail: cuenta de Google de Sincronización; Fastmail: reutilizar la de Sincronización u otra; CalDAV: servidor, usuario y contraseña). Sigue sugiriendo por defecto lo que ya está enlazado (Fastmail, si no Gmail). En el desplegable llamarlo **«Gmail»** (hoy sale «Google Calendar»).
  - **No tocar el aviso de Gmail ni el desplegable de cuentas**: Daniel confirma que ya están bien (el desplegable de cuentas indica cuáles necesitan el permiso nuevo del calendario). Solo cambian los botones por el desplegable.
- **Mapa de «Ubicar en el mapa» no se ve en la app y «Estoy aquí» da error** (Daniel, 07-12-2026, con captura del móvil). Dos causas:
  - **Mapa en blanco** (ni calles ni botones de zoom, solo se ven los selectores de capa): la 2.3.0 puso `modal-glass` en `MapPicker.tsx` (antes `bg-white shadow-xl`) y esa clase lleva `backdrop-filter: blur`. En el WebView de Android un ancestro con `backdrop-filter` hace que no se pinte el contenedor de Leaflet (usa `translate3d`). Arreglo: volver el recuadro del `MapPicker` a fondo sólido sin `backdrop-filter` (clase propia tipo `.modal-flat`, también en oscuro) y revisar que no haya más `backdrop-filter` por encima del mapa. Pendiente de confirmar en el móvil.
  - **«Estoy aquí»**: `AndroidManifest.xml` no declara `ACCESS_FINE_LOCATION` ni `ACCESS_COARSE_LOCATION`, así que el WebView no puede pedir la ubicación. Añadirlos (Capacitor ya pide el permiso en ejecución cuando la web usa `navigator.geolocation`) y cambiar el texto del error de la app («hace falta HTTPS y permiso»). Ojo: Play Console pedirá declararlo al hacer la Lite (solo si se mantiene el botón); la ubicación es aproximada o precisa solo en primer plano y solo al pulsar el botón.
- **Dirección desde Google Maps** (Daniel, 07-12-2026; las dos vías):
  - **Compartir desde Google Maps → Agendario** (Android): Agendario recibe el texto compartido (ya hay entrada `SEND text/plain`, como en «compartir → idea de regalo») y, si es un enlace de Google Maps, abre «Guardar dirección» con el nombre del sitio y la dirección. Pide **contacto** (o empresa) y **tipo** (casa, trabajo u otro); se ve en el mapa y se puede afinar la chincheta antes de guardar.
  - **Botón «Pegar enlace de Google Maps»** en las direcciones de la ficha y del formulario (web y app): mismo resultado, para el ordenador o si compartir falla. Admite enlace corto (`maps.app.goo.gl`), largo y de coordenadas.
  - **Servidor**: ruta nueva (p. ej. `POST /geo/from-link`) que **sigue el enlace corto** solo si el dominio es de Google Maps (lista cerrada, límite de redirecciones y tiempo, sin IPs internas), saca nombre y coordenadas de la URL larga (`/place/<nombre>/@lat,lon`, `!3d…!4d…`, `?q=lat,lon`) y busca calle, número y código postal con la búsqueda inversa de Photon (respeta `GEOCODER`/`GEOCODER_URL`). Si no salen coordenadas, usar el texto compartido como dirección escrita y avisar.
  - **Pruebas**: con enlaces reales cortos y largos (el servidor de Daniel debe llegar a Google), y que los dominios no permitidos se rechacen.
- **Compartir un perfil de red social → URL del contacto** (Daniel, 07-12-2026; **solo en el móvil**, todas las redes): Instagram, Facebook, LinkedIn, X y TikTok. Agendario recibe el texto compartido (entrada `SEND text/plain` que ya existe) y, si es un enlace de una de esas redes, abre «Guardar perfil de …» con el enlace **ya limpio**; se elige el contacto y se añade a sus webs con la etiqueta de la red («Instagram», «Facebook», «LinkedIn», «X»; TikTok es etiqueta nueva). Si el contacto ya tiene esa etiqueta, preguntar: sustituir o añadir otra.
  - **Limpieza**: quitar el código de seguimiento que añade cada red al compartir (`?igsh=…`, `utm_*`, `fbclid`, `si=`, `s=`/`t=` de X, `trk=`/`utm` de LinkedIn, `_t`/`_r`/`is_from_webapp` de TikTok…). Norma sencilla: se quita todo lo que va detrás del `?` y del `#`, salvo parámetros que identifiquen el perfil (p. ej. `facebook.com/profile.php?id=…`, que se conserva). Se guarda en forma canónica (`https://www.instagram.com/usuario/`, `https://x.com/usuario`, `https://www.linkedin.com/in/usuario/`, etc.), sin barra ni dominio móvil (`m.`, `mobile.`, `vm.tiktok.com` corto se sigue una vez si es de TikTok).
  - **Solo perfiles**: reels, publicaciones, historias, anuncios o búsquedas no tienen usuario en la ruta: avisar de que no es un perfil y dejar elegir entre guardarlo como web normal (también limpio) o cancelar.
  - **Sin salir a internet** salvo el enlace corto de TikTok y las redirecciones de Facebook (`fb.me`, `facebook.com/share/…`) si hicieran falta; el resto se resuelve leyendo la dirección. No se comprueba que el perfil exista.
  - La limpieza vive en `packages/shared` (para poder usarla también al pegar a mano una URL en una web del contacto) y el reparto del texto compartido es el mismo que el de Google Maps/regalos: un único receptor que decide por el dominio. Pruebas con enlaces reales de cada red.
- **Corregir la ruta en los textos de Gmail/Google** (Daniel, 07-12-2026): la cuenta de Gmail y su botón «📆 Añadir permiso del calendario» están en **Ajustes › Aplicaciones externas** (`GmailSettings` va en la pestaña `apps`), no en Sincronización. Textos a cambiar:
  - `Appointments.tsx` (`AddCalendarDialog`): el aviso amarillo «Esta cuenta se conectó antes de que Agendario usara el calendario…» y el de «Primero conecta tu cuenta de Google en Ajustes › Sincronización (Gmail)…».
  - `apps/server/src/lib/gcal.ts` (líneas 50 y 124): los errores dicen «En Ajustes → Sincronización pulsa «Volver a conectar»…»; además el botón se llama «📆 Añadir permiso del calendario», no «Volver a conectar».
  - `CHANGELOG.md` 2.3.0 (y manual si lo menciona): «En Ajustes → Sincronización, en cada cuenta, aparece «📆 Añadir permiso del calendario»».
  - Solo cambia la ruta y el nombre del botón; el resto del texto de los avisos se queda como está.
- **Cita de Google que no se actualiza al editarla** (Daniel, 07-12-2026, captura: chip rojo «⚠️ Google Calendar · Calendario principal (principal)» en una cita de todo el día). Crear funciona, **editar falla** (`putEvent` con `PATCH` en `lib/gcal.ts`). El motivo real está guardado en `syncError` de la cita pero **solo se ve como globo al pasar el ratón** por el chip (`SyncBadge`), y en el móvil no se ve nunca.
  - **Mostrar el error**: en `SyncBadge` poner el texto del error visible (debajo del chip o al tocarlo) y un botón «Reintentar» que lance `syncAppointment`.
  - **Mensaje real (Daniel, 07-12-2026)**: «Google no ha aceptado el evento (respuesta 400): invalid start time». Confirma el sospechoso (1): el `PATCH` mezcla el `start`/`end` nuevo con el que ya tiene el evento (`date` + `dateTime`/`timeZone`) y Google lo rechaza. **Arreglo**: en `toGoogle` (`lib/gcal.ts`) mandar siempre el campo contrario a `null` (`start: {date, dateTime: null, timeZone: null}` y al revés) y lo mismo en `end`; probar también el caso de que Google ya tenga el evento con zona horaria propia.
  - **Otros sospechosos (menos probables)**: (1) `PATCH` de Google **fusiona** los objetos `start`/`end`: si la cita pasa de hora a «todo el día» (o al revés) se queda con `date` y `dateTime` a la vez y Google lo rechaza (400); arreglo: enviar `start`/`end` con el campo contrario a `null`, o usar `PUT` con el evento completo; (2) la cabecera `If-Match` con el ETag guardado; (3) el evento recreado en el calendario tras un 404. Probar con el Google simulado (`/tmp/pw/mockgoogle.mjs`) los cambios hora↔todo el día, título, lugar y aviso.
- **2.3.1: coherencia de toda la interfaz** (Daniel, 07-12-2026). La próxima versión es la **2.3.1** e incluye todo lo pendiente de arriba.
  - **General**
    - **Botones de borrar**: siempre a la **derecha**, siempre en **tonos rojos**, con **confirmación** y el **icono de la papelera**. Revisar todas las pantallas y ventanas (hoy hay botones de borrar de distinto aspecto y sitio).
    - **Estilo de iconos: «Minimalista» y «Colorido»** (Ajustes › Apariencia; **arranca en Minimalista**, decidido por Daniel por verse más claro en claro y oscuro). Minimalista: todos los iconos en **un solo color, el del tema elegido**, sin emojis de colores. Colorido: **todos los iconos con colores**, incluidos los que hoy son monocromos (hay que dar color a los que ahora no lo tienen). Hoy es incoherente: las pestañas Teléfono/Mail son monocromas y los iconos de llamadas y citas van en color (captura 1 de Daniel, ya recibida: en la ficha, **Teléfonos y Emails** llevan icono monocromo, mientras que **Otros**, **Llamadas y apuntes**, **Citas** y la etiqueta «🏷 +» llevan emojis de colores). Implica sustituir los emojis por el juego de iconos propio (`Icon`) o teñirlos según el estilo; afecta a pestañas (Contactos, Regalos, Fechas, Ajustes), ficha, menús y botones.
  - **Ficha del contacto**
    - «Llamadas y apuntes» sin el efecto Glass que sí tiene «Teléfonos/Mails»: darle el mismo.
    - «Teléfonos/Mails»: hay una **banda que separa los botones de los cuadros que se abren abajo**. Que aparezcan juntos, como en «Llamadas», **manteniendo el Glass**.
    - **Botones de arriba de la ficha sin Glass**; los de abajo ni sombreado. Darles Glass y sombra.
    - **Web, pantalla poco alta**: la cabecera de la ficha es demasiado grande. Reducirla y **alinear Historial y Portada con los botones de llamada**.
    - Botones de **llamada y apunte**: no se entiende que sirven para **añadir**. Poner **«+ Añadir…»** (o «+» delante).
    - **Ningún botón de añadir de la ficha** tiene Glass: ponerlo en todos.
    - **Formulario de edición del contacto**: casi ningún botón tiene Glass; ponerlo.
  - **Regalos**
    - Pestañas con su opción minimalista/colorido (el mismo estilo de iconos de arriba).
    - Pestaña **«Regalar»**: algo más de Glass en los botones.
    - **«Ideas»**: algo de Glass en la barra **Todas / Sin asignar / Asignados** y **añadir «Comprados»** a esa barra.
    - **Nuevo código de color de las fichas de regalo**: 🔴 rojo = idea sin asignar · 🟡 amarillo = idea asignada · 🟢 verde = comprado · 🔵 azul = regalado / recibido. Aplicar en todas las listas y fichas de regalo, claro y oscuro.
    - Pestaña **«Regalados»**: si el regalo tiene enlace, que salga el **botón de ir a la tienda** (el mismo `StoreLink` de las ideas) en lugar del enlace suelto.
    - **«Ideas»**: el contacto se ve demasiado pequeño. Que ocupe **una línea completa bajo el regalo, justo encima de la barra de estado** (comprado, regalado…).
  - **Ajustes: espacio en disco** (nuevo)
    - **Dónde**: en **Ajustes › Copias** (solo administrador), siempre consultable, haya aviso o no. **El porcentaje del aviso se puede ajustar** ahí mismo (por defecto 10 %; Daniel lo quiere para poder hacer pruebas: p. ej. subirlo al 90 % para que salte el banner y la notificación sin llenar el disco). Guardar el ajuste en la configuración del servidor.
    - Mostrar el **tamaño total del disco** donde está `/opt/agendario/data` y el **espacio libre** (en el contenedor: `statfs` sobre el volumen de datos). Desglose de lo que ocupa Agendario: **base de datos/contactos, fotos de contacto, adjuntos de citas, fotos de regalos**, copias de seguridad locales y resto. Solo administrador.
    - **Alerta cuando quede menos del límite libre (10 % por defecto, ajustable)**: **notificación en la app Android** y **aviso dentro de Agendario** como **banner en la cabecera**, y solo ahí (decidido por Daniel): mientras el espacio libre esté bajo el límite, la cabecera se **amplía una línea por debajo** para mostrarlo (solo al administrador), en web y app, con un toque que lleva a Ajustes › espacio en disco; se quita solo al recuperarse. Nada de avisos por pantallas. Comprobación periódica en el servidor (p. ej. cada hora, y al abrir el apartado o cambiar el porcentaje, para probar sin esperar), un solo aviso hasta que se recupere por encima del límite (con un margen de 2 puntos para no repetir), y quitar el aviso cuando se resuelva. No se cubre correo ni Home Assistant (descartados por Daniel).
- Ideas ya comentadas para citas/calendario: **Outlook directo** como cuenta de calendario (cuando la oficina pase a Outlook, 2027) y **repetición** de citas (no pedida).
- Pendiente de rehacer: las **capturas del manual** de Ajustes (la banda de pestañas cambió) y de las citas.

## Para el próximo PDF de comprobaciones

El PDF de la 2.3.0 ya está revisado por Daniel (07-12-2026): lo que marcó OK se da por bueno y lo demás pasa a la lista, con casillas ☐. El PDF de la siguiente versión incluye lo nuevo y lo de abajo.

- **De la 2.3.0 (fallaron o sin confirmar)**: Google Calendar, con las correcciones de esta versión:
  - Editar la cita en Agendario → cambia en Google (hasta un minuto) y, al revés, editar el evento en Google → cambia en Agendario (hasta 5 minutos o «Revisar ahora»). *(Falló: «invalid start time».)*
  - Una cita de **todo el día de varios días** sale bien en Google. *(Falló.)*
  - Cambiar una cita entre **hora y todo el día** (y al revés) y volver a editarla: se actualiza sin error.
  - Mover la cita a otro calendario de Google → desaparece del antiguo y sale en el nuevo (y también al volver al primero). *(Falló.)*
  - Borrar la cita borra el evento; borrar el evento en Google deja la cita en Agendario sin calendario. *(Falló.)*
  - Lo que añadas al evento en Google (p. ej. un enlace de videollamada) **no se pierde** al editar la cita en Agendario. *(Falló.)*
  - Ajustes → Sincronización → Calendarios muestra la cuenta de Google **con su estado** (y el chip rojo de la cita enseña el error y tiene «Reintentar»). *(Falló; Daniel anotó «Está en aplicaciones externas, no en sincronización»: la ruta de Gmail se corrige en los textos, ver arriba. Pendiente de confirmar con Daniel a cuál de las dos casillas se refería.)*
- **De la próxima versión (comprobaciones nuevas)**: se añaden al generar, una por cada cambio de «Para la próxima versión»: desplegable «Tipo de cuenta» del calendario (Gmail, Fastmail, CalDAV y sus opciones); mapa de «Ubicar en el mapa» visible en la app y «Estoy aquí» (pide permiso de ubicación); compartir desde Google Maps y pegar enlace de Google Maps; compartir perfiles de Instagram, Facebook, LinkedIn, X y TikTok sin código de seguimiento; rutas de Gmail en los avisos («Ajustes › Aplicaciones externas»).
- **De la 2.2.0 (sin confirmar)**: Fastmail: editar la cita en Agendario → cambia en Fastmail; editar en Fastmail → cambia en Agendario; cambiar de calendario; borrar cita ↔ evento. Avisos: notificación de Agendario con foto, hora, lugar y personas (a veces fallaba; en la 2.2.1 hay un aviso de respaldo).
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

> **Cambio (27-11-2026)**: Google Play se plantea con **Agendario Lite** (ver `LITE.md`), sin registro de llamadas. Lo de abajo sobre permisos de llamadas, vídeo y usuario de demostración en el servidor queda como referencia y se rehará para la Lite.

- **Organizar una revisión en Google Play (prueba interna)**, para instalar y actualizar la app desde Play Store sin el aviso de «app no fiable». Se intenta **una sola vez**: si Google la rechaza, no se insiste y se sigue con la APK (el registro de desarrollador ya cubre la instalación en 2027). Más adelante, cuando esté más terminada, se valorará una **versión Lite sin llamadas** para Play (de momento no).
  - **Compilación para Play**: GitHub Actions genera también el AAB firmado con la misma clave (secretos de siempre) y lo deja en la Release (o lo sube a la pista de prueba interna con la API de Play Console, si es sencillo y seguro: credenciales solo como secreto de GitHub). Revisar Play App Signing para conservar la clave actual (`BE:1E:…:09:75`) y no obligar a desinstalar.
  - **Formulario de declaración de permisos** (`READ_CALL_LOG`, `PROCESS_OUTGOING_CALLS`): redactarlo enfocado al uso como **CRM de negocio** (excepción «Enterprise archive, business & enterprise CRM»): el registro de llamadas y las notas en la ficha de cada contacto son la función principal. Repasar también lo que pida Play para `SYSTEM_ALERT_WINDOW`, el servicio en primer plano `specialUse`, `SCHEDULE_EXACT_ALARM` y `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`, la ficha de la tienda, la seguridad de los datos y la política de privacidad (dagarin.es/agendario/privacidad: dirección confirmada por Daniel el 02-12-2026).
  - **Vídeo de demostración** (obligatorio, YouTube oculto, 1–2 min): guion para Daniel (llamada → aviso al colgar → nota → ficha con la llamada; número desconocido → guardarlo). Daniel lo graba con la app en castellano y **sin hablar** (solo grabación de pantalla); Claude le prepara el guion con los tiempos y, con el vídeo que le pase, le añade **subtítulos en inglés** (grabados en la imagen con ffmpeg, y también un .srt para YouTube). Sin doblaje.
  - **En inglés para los revisores**: el formulario de declaración de permisos, las instrucciones de acceso del usuario de demostración y la ficha de la tienda (además de la ficha en castellano). La app sigue en castellano (traducirla entera se descarta de momento: mucho trabajo y no decide la aprobación).
  - **Acceso para los revisores**: usuario de demostración en su servidor (accesible desde internet) con contactos inventados y sin ver nada real (ojo a los contactos públicos/compartidos); instrucciones de acceso para el formulario. Mantenerlo mientras dure la revisión.
  - Lista de testers de la prueba interna (por email) y pasos para que Daniel instale desde el enlace de invitación.

## Más adelante / tareas de Daniel

- **Capacitor 9, react-router 8, Vite 8, TypeScript 7**: versiones mayores disponibles; probarlas aparte.

- **Agendario Lite** (sin servidor, solo app, para Google Play): todo el plan en **`LITE.md`**. No se genera hasta que Daniel lo diga.
- **Norma fija**: cada versión lleva su entrada en `CHANGELOG.md` (lo que se ve en «Changelog»), apuntando ahí todos los cambios de la versión.
- Verificación de desarrollador Android: **hecha** (25-11-2026). `es.dagarin.agendario` registrado en Play Console con la clave de firma `BE:1E:…:09:75` verificada (y las 3 de Google por la app en borrador, que hay que conservar).
- **(En suspenso) Sincronizar con Outlook / Microsoft 365**, cuando llegue la cuenta de empresa. Decidido: Microsoft Graph (contactos del buzón), solo Agendario → Outlook, contactos dentro de una carpeta **«Agendario»** y cada etiqueta como **categoría**; conexión con código de dispositivo (microsoft.com/devicelogin). Encajaría como otro tipo de cuenta en la lista de cuentas de sincronización (una etiqueta podría ir a Google y a Outlook a la vez). Ojo: hace falta registrar una app en Microsoft Entra y, con la cuenta de empresa, seguramente que el administrador de TI la apruebe. Al pasar de Google a Outlook, no migrar los contactos con herramientas de Microsoft (saldrían duplicados): se pasan las etiquetas de cuenta y Agendario los crea.
- Cuando la oficina pase a Outlook (principios de 2027): añadir la Gmail normal en el nuevo Outlook y dejar visibles solo sus contactos (Personas → Configuración → «Mostrar solo estos contactos»).
