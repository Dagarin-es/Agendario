# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

- **Editar contacto → «Webs y redes»: el desplegable del tipo queda descuadrado respecto al campo de texto** (Daniel, 05-12-2026, con captura). El selector («Instagram») es más bajo que el campo de la dirección y queda alineado arriba. Deben tener la misma altura y quedar alineados, con el botón ✕ centrado respecto a ambos. Revisar si pasa lo mismo en otras filas con tipo + texto (teléfonos, correos, direcciones, fechas) y comprobarlo en web y app Android.
- **Lista de contactos en la web: iconos de redes sociales y web** (Daniel, 05-12-2026, con captura). Aprovechando el ancho, mostrar en cada fila un icono por cada red social y web que tenga el contacto (Instagram, web, etc.); al pulsarlo se abre directamente en pestaña nueva, sin abrir la ficha ni marcar la fila. Solo los que tenga rellenos. Propuesta de sitio: a la izquierda de los iconos actuales (historial, ubicación, favorito). En pantallas estrechas se ocultan para no apretar la fila.
- **Direcciones en la web: los botones del tipo (Casa, Trabajo…) son enormes** (Daniel, 05-12-2026). Hacerlos más pequeños en la web, con tamaño ajustado al texto en vez de ocupar todo el ancho (componente `AddressTypeChips`, rejilla 3×2 desde la 1.10.0). En la app Android y pantallas estrechas se quedan como están.
- **Editar contacto en la web: al añadir la dirección de la empresa no se ve el mapa** (Daniel, 05-12-2026). El formulario (`ContactForm.tsx`) no pinta `MiniMap` en las direcciones: la enlazada solo muestra el texto y «De <empresa>», y las propias solo «Con punto en el mapa». Mostrar el mapa pequeño en cada dirección con punto, enlazadas incluidas, nada más añadirlas (sin tener que guardar). Si la dirección de la empresa no tiene punto, decirlo («Sin punto en el mapa: ponlo en la ficha de la empresa»).

## Para el próximo PDF de comprobaciones

El PDF de la 1.10.0 incluye lo nuevo y lo de abajo; lo que Daniel no confirme se mantiene en la siguiente lista, con casillas ☐.

- **Errores arreglados en la 1.10.0 sin probar en un móvil**: tarjeta .vcf (quien la recibe puede guardar el contacto; WhatsApp y WhatsApp Business, con y sin foto) y Compartir por Correo desde la app con el PDF adjunto.
- **De la 1.7.0 (llamadas)**:
  - Al colgar, tocar el aviso abre la pantalla sencilla de anotar (foto, nombre, empresa, teléfono, llamada y duración).
  - «Crear recordatorio» desde la llamada: queda en el contacto y enlazado a la llamada.
  - En Recordatorios se ve «De la llamada del…» con enlace, y en la ficha el despertador.
  - El botón «Recordatorio» del aviso abre la misma pantalla, y funciona «Ver ficha completa».
  - Foto o iniciales en el aviso al colgar, en la llamada en curso y en Android Auto.
  - Llamadas de desconocidos: «Descartar» con Deshacer 5 s, descartar deslizando y pregunta si hay varias del mismo número.
- **De la 1.6.0 (listas de deseos)**:
  - «Entre varios»: un mismo deseo solo se puede elegir una vez.
  - «La sorpresa»: tú no ves quién ha elegido qué antes de la fecha.
  - Pasada la fecha, la revelación pasa los regalos a Recibidos.
  - «¿Falta alguien?»: sugerir invitados (máximo 5 pendientes).
  - «Añadir a mi Agendario» desde la página del invitado.
  - Pegar el enlace de la lista de otra persona y apuntar un regalo como comprado.
  - Regalos recibidos de personas que no están en tus contactos.

## Versión 2.0.0: rediseño (después de la de errores)

- **Rediseño «Liquid Glass» con menú inferior en píldora** (Daniel, 04-12-2026). Volver de la banda fija (`.m3-band`) a la píldora flotante (como antes de la 1.4.0, `.m3-pill`), lo más parecida posible al Liquid Glass de Apple pensando en un posible iOS, y repasar menú, opciones y pantallas. **Elegida la opción B** (04-12-2026) sobre las maquetas (lienzo «Agendario Liquid Glass»: https://claude.ai/artifact/3c2mLurj3cd75yocYmyesr). Opción B: píldora Contactos · Regalos · Fechas · Avisos + Buscar en círculo aparte; foto arriba a la izquierda abre el menú como hoja; «Nuevo» y «Ordenar» en botones de cristal arriba; aviso de duplicados como accesorio sobre la píldora; al desplazar la píldora se encoge; pestañas internas como control segmentado. Las maquetas son bocetos: la versión final debe ser **más Liquid Glass** (más transparencias, bordes con brillo, reflejos). El cristal solo en controles, no en listas ni tarjetas; prever «reducir transparencia» y modo oscuro. **App Android y web**.
  - **«Recordatorios» pasa a llamarse «Avisos»** y hay que **revisarlo en toda la app**: web, app Android (notificaciones, Android Auto), servidor, manual y landings. Cuidado donde «aviso» ya significa otra cosa (aviso de duplicados, avisos del móvil) para que no confunda, y con la concordancia (el recordatorio → el aviso). Los nombres internos (tablas, rutas, API) no cambian.
  - **Incluye rehacer**: capturas de las landings (Agendario, Regalario, y «Un viaje personal» si lleva capturas) con sufijo nuevo, textos de la landing, manual (revisar todas las páginas con capturas de la app; `docs/manual/build-manual.py` parchea un PDF base: valorar rehacerlo desde fuentes) y README. Decidir número de versión (propuesta: 2.0.0).
  - **iOS (solo si se decide)**: el efecto en CSS es una imitación; para el cristal real haría falta una barra nativa (complemento de Capacitor), y el registro de llamadas no existiría en iOS. Revisa la decisión anterior de no hacer app para iOS.
- **Ficha con portada** (elegida en las maquetas del lienzo «Agendario Liquid Glass»): la disposición 4 (foto a la izquierda, nombre a la derecha) con la portada **difuminada** hacia el fondo, como en la 2, **sin ninguna línea ni corte** donde termina (difuminar la propia imagen con una máscara, no con una capa de color encima; comprobar en claro, oscuro y con temas). Al desplazar, la cabecera se encoge a una cápsula arriba con foto y nombre; **cuando está encogida del todo la portada desaparece** y queda un fondo neutro. **Sin portada**: misma disposición, con un difuminado suave del color del tema detrás, y la foto y el nombre **subidos justo debajo de la flecha de atrás**, sin dejar el hueco de la portada.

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

- **Agendario en PikaPods (02-12-2026, pendiente: Daniel lo revisa antes de decidir)**: para que cualquiera pueda tener Agendario sin homelab. PikaPods (pikapods.com, de Peakford Ltd, los de BorgBase) aloja apps de software libre ya preparadas, desde ~1,80 $/mes por horas, servidores en la UE y EE. UU., 5 $ de crédito de bienvenida, y comparte el 20 % de lo que cobra con los desarrolladores. Pasos a valorar: (1) escribirles para proponer Agendario (Docker con Postgres, imagen `dagarines/agendario` amd64/arm64, puerto 3002, volumen `/data`); (2) revisar qué piden (variables de entorno, sin pasos manuales, HTTPS, ¿subdominio para las listas de deseos?); (3) si entra, añadir en la landing «Sin servidor: en PikaPods» junto a Instalar. Alternativas gratuitas vistas: Oracle Cloud Always Free (2 OCPU/12 GB ARM, tarjeta, disponibilidad irregular) y Google Cloud e2-micro (1 GB, solo EE. UU.), que necesitarían un instalador en un comando y una guía. Descartados: Render (se duerme y la base de datos caduca) y Fly.io (sin plan gratuito).
- **Agendario Lite** (sin servidor, solo app, para Google Play): todo el plan en **`LITE.md`**. No se genera hasta que Daniel lo diga.
- **Norma fija**: cada versión lleva su entrada en `CHANGELOG.md` (lo que se ve en «Changelog»), apuntando ahí todos los cambios de la versión.
- Verificación de desarrollador Android: **hecha** (25-11-2026). `es.dagarin.agendario` registrado en Play Console con la clave de firma `BE:1E:…:09:75` verificada (y las 3 de Google por la app en borrador, que hay que conservar).
- **(En suspenso) Sincronizar con Outlook / Microsoft 365**, cuando llegue la cuenta de empresa. Decidido: Microsoft Graph (contactos del buzón), solo Agendario → Outlook, contactos dentro de una carpeta **«Agendario»** y cada etiqueta como **categoría**; conexión con código de dispositivo (microsoft.com/devicelogin). Encajaría como otro tipo de cuenta en la lista de cuentas de sincronización (una etiqueta podría ir a Google y a Outlook a la vez). Ojo: hace falta registrar una app en Microsoft Entra y, con la cuenta de empresa, seguramente que el administrador de TI la apruebe. Al pasar de Google a Outlook, no migrar los contactos con herramientas de Microsoft (saldrían duplicados): se pasan las etiquetas de cuenta y Agendario los crea.
- Cuando la oficina pase a Outlook (principios de 2027): añadir la Gmail normal en el nuevo Outlook y dejar visibles solo sus contactos (Personas → Configuración → «Mostrar solo estos contactos»).
