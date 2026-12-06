# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

- **Menú (hoja de usuario): las etiquetas tienen un borde luminoso que se ve extraño** (visto en las comprobaciones 2.0.1, modo claro). Revisar el borde/brillo de las etiquetas dentro del menú (`glass.css`, `--glass-shine`) y dejarlo limpio, sin halo.
- **Ficha del contacto: dejar el diseño como está (a Daniel le gusta) y solo mover «Historial», «Portada» y «Borrar»** a la zona intermedia, entre la fila de botones (Llamar, WhatsApp, Correo, Compartir) y el recuadro de teléfonos/emails. «Borrar» más separado de los otros dos (para no pulsarlo sin querer). Nada de rediseñar la ficha.
- **Ficha de los regalos: rediseño ELEGIDO (6 dic).** **Tarjetas: opción D** (maqueta «Estado en segmentado»): tarjeta con franja de color a la izquierda según estado (ámbar idea · índigo comprado · verde regalado), miniatura de 60 px (o recuadro «＋ foto» si no tiene), título y precio, selector segmentado de cristal Idea / Comprado / Regalado con el activo relleno de índigo, y debajo chips de cristal «Abrir enlace», «Editar» y papelera. **Edición: opción B**: a la izquierda recuadro de foto (104 px, «Sin foto» punteado) y a la derecha tres botones de cristal: «Elegir de la galería», «Hacer foto» y «Foto del enlace»; debajo título, enlace, precio, notas, Cancelar/Guardar. **Ojo: la letra del precio** (y del enlace/«amazon.es») debe leerse bien: más grande y con más contraste (gris más oscuro, mínimo 14–15 px, también en oscuro). Aplicarlo a ideas, regalados y recibidos, en la ficha del contacto y en la pestaña Regalos. Maquetas en `/home/claude/maquetas/regalo/` (generador `regalo_gen.py`).
- **Error: al editar una idea de regalo que no tiene foto no deja añadirla.** Revisar `GiftEditDialog`/`ImagePicker` (debe poder subirse foto o poner enlace al editar una idea sin imagen, igual que al crearla).
- **Ficha de fechas: el interruptor «lleva regalo / no lleva regalo» apenas se nota** (pasa de amarillo muy suave a gris). Hacer el cambio claro: color de acento marcado (índigo/ámbar sólido), icono 🎁 apagado/tachado, texto «Con regalo / Sin regalo» y también en modo oscuro.

- **Ficha (móvil) · transición continua entre la cabecera grande y la cápsula de arriba (elegida la opción vistosa).** Hoy el nombre grande se desvanece y sube con `--p` (`useFichaScroll`), pero la foto y el nombre de la cápsula aparecen de golpe al cruzar un umbral. Hacer que **la foto y el nombre grandes se encojan y se desplacen hasta ocupar su sitio en la cápsula**, todo ligado a `--p` (posición, escala y opacidad interpoladas), de modo que al terminar coincidan con la cápsula y esta ya no «aparezca». Si no queda bien, plan B: fundido cruzado con `--p`. Enseñarlo en capturas por tramos.
- **Ficha · nombre largo: nunca en dos líneas.** Con un nombre largo la segunda línea se monta sobre la portada. El nombre (y la fila de cargo/empresa si pasa lo mismo) va en **una sola línea**: reducir un poco la letra si hace falta y, si aun así no cabe, cortar con puntos suspensivos y **al tocarlo se ve completo** (diálogo o desplegado). Revisar también la cápsula superior y el modo a dos paneles.

- **Diseño · más profundidad en los botones** (app y web, sobre todo en modo claro): reforzar un poco el relieve de cristal de los botones (sombra inferior algo más marcada, brillo superior y canto interior), en `glass.css` (`--glass-drop`, `--glass-shine`, `.lg-*`). Ha mejorado con la 2.0.1 pero un punto más. Solo botones y controles; no tocar tarjetas ni listas. Enseñar capturas antes/después.

- **App · hoja de usuario (menú): número de versión junto a «Acerca de Agendario»** (p. ej. «Acerca de Agendario · 2.0.1», con `APP_VERSION`, en gris y a la derecha de la fila).

- **App · Contactos: etiquetas pegadas a la cabecera y más grandes.** Ahora la fila de etiquetas (Favoritos, Todos, Personales…) queda muy separada de la cabecera y más pequeña que las pestañas de Regalos. Ponerla igual que Regalos: pegada a la cabecera, dentro de la misma lámina de cristal (`banda-fija`), con botones del mismo tamaño (referencia: capturas de Daniel, 6 dic).
- **App · Regalos (y pestañas con desplazamiento): quitar la banda azul de abajo.** Esa barra azul es la barra de desplazamiento y queda fea. Sustituirla por **flechas en los laterales, en píldora semitransparente de cristal**, que avisen de que se puede desplazar (‹ a la izquierda si hay pestañas ocultas por ese lado, › a la derecha). Ya existe `.subtabs-more` con flechas ‹ ›: reaprovecharlo, darle el estilo de cristal y ocultar la barra (`scrollbar-width: none`). Mismo comportamiento en Fechas y en la fila de etiquetas de Contactos si desborda.

- **Manual: recuadros grises y capturas «descentradas»** (visto en el PDF 2.0.1 en el visor de Daniel; en Poppler y en PDFium se ve bien, así que no se puede reproducir aquí). Causa probable: las **sombras difuminadas** (`box-shadow` en `figure.m img` de `estilo.css`, y en `.movil`, `.cristal` y el `filter: drop-shadow` del logo en `portada.html`) se guardan en el PDF como imágenes con máscara, y algunos visores (Vista Previa de Mac, Edge…) las pintan como un **rectángulo gris opaco** más grande que la captura y desplazado por el desfase de la sombra. Arreglo: quitar toda sombra difuminada y todo `filter` del manual; dejar solo bordes finos y fondos lisos (si se quiere relieve, hornear la sombra en el PNG de la captura). Comprobar el PDF con Vista Previa/Edge además de con pdftoppm. Revisar de paso la página 9, casi vacía por un salto de página antes del tema siguiente. **No regenerar el manual hasta la próxima versión.**

## Para el próximo PDF de comprobaciones

El PDF de la 2.0.1 incluye lo nuevo y lo de abajo; lo que Daniel no confirme se mantiene en la siguiente lista, con casillas ☐.

- **De la 2.0.1 (ajustes de diseño)**: píldora de tamaño fijo, cristal en claro y oscuro, menú translúcido, barras superiores translúcidas, portada 3:1 y guías al encuadrar (también en plegable y al compartir una imagen).
- **De la 2.0.0**: «Avisos» en notificaciones, Android Auto y Todoist; la lupa lleva al buscador; Historial, Portada y Borrar al final de la ficha; listas de deseos en oscuro; «Combinar todos» en singular.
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
