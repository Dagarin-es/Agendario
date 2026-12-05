# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

- **La barra inferior no se encoge** (Daniel, 06-12-2026): la píldora y la lupa se quedan siempre del mismo tamaño al desplazar, en app y web (quitar `useShrinkOnScroll`, `.lg-dock.is-small` y `.dock-small`).
- **Cristal en modo claro** (Daniel, 06-12-2026): apenas se aprecia. Darle una vuelta (tinte, canto, sombra, reflejo y ambiente de fondo) para que se note como en oscuro, sin perder legibilidad.
- **Más efecto cristal en todos los bordes del modo claro** y **menú más translúcido, con bordes de cristal** (Daniel, 06-12-2026). Antes de generar se le enseñan capturas para que elija (cristal, menú, portada y cabecera).
- **Portada de la ficha en el móvil** (Daniel, 06-12-2026): ha quedado demasiado cuadrada. Tiene que ser una banda más estrecha, con proporciones lo más parecidas posible a las de la web, para que no haya tanta diferencia entre web y app.
- **Lo de arriba, translúcido de cristal** (Daniel, 06-12-2026): donde hay barra fija bajo la cabecera (buscador y etiquetas en Contactos, pestañas de Regalos), la lista no debe desaparecer al llegar a la barra: tiene que pasar por detrás y verse a través, con cabecera y barra como una zona de cristal translúcido. Revisar también Fechas y demás pantallas con pestañas fijas, en app y web.
- **Rehacer el manual completo, con fuentes propias** (Daniel, 06-12-2026). Todas las fuentes en `docs/manual/` (HTML por temas, no por versiones: instalar, contactos, ficha, llamadas y avisos, fechas, regalos y deseos, sincronización, copias, ajustes…), sin depender del PDF de la 1.1. Todas las capturas del diseño 2.0 con datos inventados, y guardar en el repositorio el guion que crea esos datos y el que hace las capturas, para repetirlas sin trabajo manual. Revisar el PDF página a página. En cada versión solo se retoca lo que cambie (anotarlo en `CLAUDE.md`, y quitar de allí lo del PDF base y los capítulos por versión). Corregir también en `CLAUDE.md` que la reserva de la línea 1.x es la etiqueta `v1.10.1` (no hay `v1.10.0` ni rama `rama-1.x`).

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
