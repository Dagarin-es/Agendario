# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

- **La barra inferior no se encoge** (Daniel, 06-12-2026): la píldora y la lupa se quedan siempre del mismo tamaño al desplazar, en app y web (quitar `useShrinkOnScroll`, `.lg-dock.is-small` y `.dock-small`).
- **Cristal en modo claro** (Daniel, 06-12-2026): apenas se aprecia. Darle una vuelta (tinte, canto, sombra, reflejo y ambiente de fondo) para que se note como en oscuro, sin perder legibilidad.
- **Más efecto cristal en todos los bordes del modo claro** y **menú más translúcido, con bordes de cristal** (Daniel, 06-12-2026). Antes de generar se le enseñan capturas para que elija (cristal, menú, portada y cabecera).
- **Portada de la ficha en el móvil** (Daniel, 06-12-2026): ha quedado demasiado cuadrada. Tiene que ser una banda más estrecha, con proporciones lo más parecidas posible a las de la web, para que no haya tanta diferencia entre web y app.
- **Elegido sobre las capturas** (Daniel, 06-12-2026): cristal y bordes de la **propuesta A** (nítido: canto blanco, línea fina, más sombra, ambiente de color y borde en las tarjetas, que siguen blancas). **Menú aprobado** en la segunda versión (blanco al 52 %, `blur(16px) saturate(2.2)`). Portada en **banda estrecha 3:1** con el **nombre un poco más arriba** (en la maqueta, `margin-bottom: -52px`), y **guías al encuadrar la portada** (botón atrás, «Editar», foto y zona que se funde). La proporción y las guías tienen que valer **igual en la web y en la APK**: portada con `aspect-ratio: 3` en lugar de altura fija (también en escritorio y en dos paneles) y guías que respeten lo que tapa cada una.
- **Lo de arriba, translúcido de cristal** (Daniel, 06-12-2026): donde hay barra fija bajo la cabecera (buscador y etiquetas en Contactos, pestañas de Regalos), la lista no debe desaparecer al llegar a la barra: tiene que pasar por detrás y verse a través, con cabecera y barra como una zona de cristal translúcido. Revisar también Fechas y demás pantallas con pestañas fijas, en app y web.

## Versión aparte, después del rediseño 2.0.0 (Daniel, 06-12-2026): citas, avisos de regalos y quitar la PWA

Los tres bloques de abajo (citas, avisos de regalos y quitar la PWA) van **juntos en una versión propia**, que se genera cuando Daniel lo diga y **no se mezcla con lo del rediseño** (lo de «Para la próxima versión»).

### Citas e historial de citas

Idea: crear desde la lista o la ficha de un contacto una **cita** («cita psicóloga»), que va al calendario que él elija y queda en un **historial de citas** en la ficha. Decidido con Daniel:

- **La cita vive en Agendario** (fuente de verdad) y el evento del calendario es su copia. Campos: título (el que se manda al calendario), descripción ampliada (solo en Agendario), fecha y hora (inicio/fin o todo el día), **varios contactos**, lugar y calendario destino.
- **Lugar**: se elige la dirección de cualquiera de los contactos de la cita **o de otro contacto** (restaurante, empresa), o se escribe a mano. Se copia como texto al crear la cita (si luego cambia la dirección del contacto, el historial no cambia) y se guarda el contacto de origen para abrirlo. Se exporta al calendario como **ubicación** del evento (`LOCATION`).
- **Ficha**: recuadro «Citas» con próximas e historial (título + descripción ampliada), de cada contacto participante. **Lista de contactos**: marca de «hay citas próximas» (sale de las citas de Agendario, no del calendario: los eventos que Agendario no ha creado no se ven).
- **Calendario conectado desde el servidor** (Ajustes), para que **web y APK funcionen igual** (nada de plugin de calendario en el móvil ni permisos de Android). El servidor guarda el UID/href del evento y puede **crearlo, editarlo y borrarlo** desde cualquier dispositivo. Una pieza por proveedor (como las cuentas de sincronización):
  1. **Fastmail por CalDAV** (primero; mirar si se reutiliza la cuenta y `lib/carddav.ts`; contraseña de aplicación).
  2. Google Calendar (después; ampliar el permiso del OAuth que ya hay en `lib/gmail.ts`; ojo a la verificación y caducidad de tokens de los permisos sensibles).
  3. Outlook/Microsoft 365: en suspenso, junto al resto de Outlook.
  - Suscribirse por URL `.ics` es solo lectura: no sirve para crear citas.
- **Avisos por cita**: puede tener **varios**, cada uno con su antelación y su vía: **correo, Telegram y notificación en el móvil**, y el **aviso del propio calendario es opcional** (se puede desactivar por cita, para no duplicar). Hoy el servidor **no tiene envío de correo ni de Telegram** (hay que añadir SMTP y un bot de Telegram en Ajustes, solo admin, con las claves guardadas cifradas y nunca en el código) y tampoco push. Para la notificación del móvil, **reutilizar primero el sistema de Avisos de la APK** (alarmas locales: `ReminderStore`/`ReminderReceiver`/`ReminderSyncWorker`) antes de montar Firebase o ntfy.
- Fuera de esta primera versión: citas recurrentes y sincronización de vuelta (cambios hechos en el calendario).
- Dividir en fases: (1) **canales de aviso comunes** (correo, Telegram, móvil; ver más abajo) + citas + historial + marca en lista + Fastmail; (2) Google Calendar; (3) lo que falte de notificaciones.

### Avisos de regalos con antelación (va con los canales de aviso de las citas)

- Avisar de que **se acerca un evento y aún no hay regalo**: «Faltan X días para el cumpleaños de Fulano y no has comprado nada». Se avisa solo si el regalo no está en «comprado» ni «regalado»; al marcarlo, deja de avisar.
- Antelación configurable (varios avisos, p. ej. 30, 14, 7 y 3 días) y la vía de cada uno: correo, Telegram o notificación en el móvil, igual que en las citas.
- Hoy la APK ya avisa a las 9:00 de cumpleaños a 0–6 días sin regalo (`DailyReceiver`, `AppBadges`, datos de `/api/upcoming`): **generalizarlo** (servidor + canales) en vez de duplicarlo; mirar `lib/events.ts` (`pendingGifts`, `eventDate ?? givenAt`).
- Pieza común con las citas: **un solo sistema de canales** (SMTP, bot de Telegram y móvil) en Ajustes, solo admin, con las claves cifradas y nunca en el código.

### Quitar la PWA del todo

- Daniel la quiere fuera: **solo web normal y APK**. Fuera `vite-plugin-pwa` (`apps/web/vite.config.ts`, `package.json`), el manifiesto, el service worker, la caché de workbox, el `share_target` (la APK ya comparte con su propio `.ShareGift`) y los textos de «instalar como app» (README, landing, manual, `CLAUDE.md`, «Acerca de» si lo dice).
- **Ojo con los navegadores que ya la tienen instalada**: su service worker seguiría sirviendo la versión vieja. Primero una versión con el plugin en modo **`selfDestroying`** (el service worker se desregistra y borra la caché) y comprobarlo en Edge/Mac; después, otra sin plugin. Comprobar qué hace el navegador si `sw.js` desaparece (404) antes de quitarlo del todo.
- Mantener lo que no depende de la PWA: modo sin conexión de la APK (`lib/offline.ts`, idb-keyval) y `manifest`/iconos solo si hacen falta para algo más (si no, fuera).

## Decisión: sin versión para iPhone ni Mac (Daniel, 06-12-2026)

- **Descartada de momento** (sustituye a «posibilidad abierta» del 04-12-2026). Habría que hacerla casi desde cero; si algún día se hace, **será la edición Lite** (ver `LITE.md`). En el Mac se usa la web normal.

## Para el próximo PDF de comprobaciones

El PDF de la 2.0.0 incluye lo nuevo y lo de abajo; lo que Daniel no confirme se mantiene en la siguiente lista, con casillas ☐.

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

- **Agendario en PikaPods (02-12-2026, pendiente: Daniel lo revisa antes de decidir)**: para que cualquiera pueda tener Agendario sin homelab. PikaPods (pikapods.com, de Peakford Ltd, los de BorgBase) aloja apps de software libre ya preparadas, desde ~1,80 $/mes por horas, servidores en la UE y EE. UU., 5 $ de crédito de bienvenida, y comparte el 20 % de lo que cobra con los desarrolladores. Pasos a valorar: (1) escribirles para proponer Agendario (Docker con Postgres, imagen `dagarines/agendario` amd64/arm64, puerto 3002, volumen `/data`); (2) revisar qué piden (variables de entorno, sin pasos manuales, HTTPS, ¿subdominio para las listas de deseos?); (3) si entra, añadir en la landing «Sin servidor: en PikaPods» junto a Instalar. Alternativas gratuitas vistas: Oracle Cloud Always Free (2 OCPU/12 GB ARM, tarjeta, disponibilidad irregular) y Google Cloud e2-micro (1 GB, solo EE. UU.), que necesitarían un instalador en un comando y una guía. Descartados: Render (se duerme y la base de datos caduca) y Fly.io (sin plan gratuito).
- **Agendario Lite** (sin servidor, solo app, para Google Play): todo el plan en **`LITE.md`**. No se genera hasta que Daniel lo diga.
- **Norma fija**: cada versión lleva su entrada en `CHANGELOG.md` (lo que se ve en «Changelog»), apuntando ahí todos los cambios de la versión.
- Verificación de desarrollador Android: **hecha** (25-11-2026). `es.dagarin.agendario` registrado en Play Console con la clave de firma `BE:1E:…:09:75` verificada (y las 3 de Google por la app en borrador, que hay que conservar).
- **(En suspenso) Sincronizar con Outlook / Microsoft 365**, cuando llegue la cuenta de empresa. Decidido: Microsoft Graph (contactos del buzón), solo Agendario → Outlook, contactos dentro de una carpeta **«Agendario»** y cada etiqueta como **categoría**; conexión con código de dispositivo (microsoft.com/devicelogin). Encajaría como otro tipo de cuenta en la lista de cuentas de sincronización (una etiqueta podría ir a Google y a Outlook a la vez). Ojo: hace falta registrar una app en Microsoft Entra y, con la cuenta de empresa, seguramente que el administrador de TI la apruebe. Al pasar de Google a Outlook, no migrar los contactos con herramientas de Microsoft (saldrían duplicados): se pasan las etiquetas de cuenta y Agendario los crea.
- Cuando la oficina pase a Outlook (principios de 2027): añadir la Gmail normal en el nuevo Outlook y dejar visibles solo sus contactos (Personas → Configuración → «Mostrar solo estos contactos»).
