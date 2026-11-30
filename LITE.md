# Agendario Lite

Plan de la edición **Lite** (decidida por Daniel el 27-11-2026). **No se genera hasta que Daniel diga que toca esta versión.** Es la que se presentará en **Google Play**.

## Nombres

- **Agendario Lite**: la de esta hoja.
- **Agendario** (a secas): la de siempre, con servidor propio, web y registro de llamadas. Quien quiera todo, pasa a esta.

## Idea básica

- **Solo app Android**. Sin versión web (ni con ni sin servidor).
- **Un solo móvil**: los datos viven en el móvil (base de datos local, funciona sin conexión).
- **Google Drive como copia, no como sincronización**: copia automática en la carpeta privada de la app en Drive (appDataFolder, permiso `drive.appdata`; comprobar su clasificación en Google al hacerlo). Si se cambia de móvil, se restaura desde Drive y el móvil antiguo deja de copiar (marca de «dispositivo dueño» en Drive; al restaurar en otro, se avisa y el anterior queda fuera). Nunca escriben dos dispositivos a la vez: sin conflictos.
- **Copia siempre cifrada**, sin opción de no cifrar: contraseña obligatoria al activar la copia (age, como en la edición con servidor). Avisar con claridad de que, si se olvida, la copia no se puede recuperar; valorar un código de recuperación que se guarde aparte.

## Icono

- **Icono propio de la Lite**: el de Agendario (libreta índigo con lápiz) con algún cambio que la distinga (p. ej. una marca o etiqueta «Lite», otro tono). Proponer opciones a Daniel cuando nos pongamos con ella.

## Se mantiene (todo local)

Contactos, etiquetas (con subetiquetas y colores), favoritos, fechas y calendario, efemérides, regalos (ideas, regalados con valoración y anotación, recibidos con foto; lo de la versión con las tres pestañas), apuntes (sin llamadas), recordatorios con aviso en el móvil (alarmas locales), duplicados y combinar, historial, papelera, temas e iconos, exportar/importar .vcf, miniaturas de los enlaces de regalos (descargadas desde la propia app).

## Se quita

- Usuarios, inicio de sesión y compartir contactos (una persona, un móvil, sin contraseña de la app).
- Gmail, Fastmail y Todoist (escriben en servicios de fuera; el permiso de contactos de Google exige verificación pesada).
- Servidor CardDAV, enlace de calendario .ics y contraseñas de aplicación.
- Copias a NAS (NFS/SMB) y a Drive con rclone: las sustituye la copia cifrada en Drive.
- Crear listas de deseos para mandar a invitados (necesitan la página pública de un servidor). Sí se mantiene **Mis deseos** como lista personal y **ser invitado**: abrir la lista de otra persona («Añadir a mi Agendario») y que lo regalado se apunte en su ficha.
- Registro de llamadas y todo lo que cuelga de él: burbuja durante la llamada, aviso al colgar, números desconocidos, notas por Android Auto, adjuntos de llamada. Sin permisos `READ_CALL_LOG`, `PROCESS_OUTGOING_CALLS`, `SYSTEM_ALERT_WINDOW` ni servicio en primer plano `specialUse`.

## Se añade

- **«Pasar a Agendario»**: exportar todo en un fichero que el servidor importe tal cual (contactos, fotos, fechas, regalos, apuntes, recordatorios…), para cambiar a la edición completa sin perder nada.

## Idea: listas de deseos entre usuarios de la Lite (30-11-2026, por decidir)

Propuesta de Daniel: sin servidor no hay página para que los invitados marquen, pero sí se puede **mandar la lista ya hecha** (por WhatsApp, etc.) para que el invitado la incorpore a su Agendario Lite.
- **Enlace con la lista dentro**: los datos de la lista (título, ocasión, fecha y cada deseo con nombre, precio, enlace a la tienda, URL de la foto y nota pública; nunca la nota privada) van comprimidos en la parte del enlace tras `#`, que el navegador no envía a ningún servidor. Ej.: `https://dagarin.es/regalario/l#…`.
- **Con la Lite instalada**: el enlace abre la app (App Links) y ofrece «Añadir a mis listas de otras personas», asociada al contacto que la manda.
- **Sin la app**: la misma dirección muestra la lista en el navegador (solo lectura, se pinta con JavaScript a partir del `#`, sin guardar nada) con el botón «Descargar Agendario Lite» (Google Play). Tras instalar, abrir el enlace otra vez la importa (valorar Play Install Referrer para que entre sola).
- **Límite**: las fotos no caben en el enlace; van como URL de la tienda (si la tienda la quita, se ve el hueco).
- **Lo que no da**: la coordinación («lo regalo yo», que nadie repita y que el dueño no se entere). Opciones a decidir con Daniel: (a) nada, cada uno se organiza; (b) botón «Lo regalo yo» que lo apunta en mis regalos y prepara un mensaje de WhatsApp para avisar al resto de invitados; (c) un pequeño servicio de coordinación (rompe la idea de «sin servidor» y obliga a declararlo en Play).
- Sirve también al revés: un usuario de la edición completa podría mandar su lista así a quien solo tenga la Lite.

## Técnica (a valorar al empezar)

- Reaprovechar el código del servidor con **PGlite** (Postgres dentro de la app) + Drizzle, o SQLite nativo. Decidir con una prueba antes de empezar.
- Mismo repositorio, otra variante de compilación (otro `applicationId`, p. ej. `es.dagarin.agendario.lite`, para poder tener las dos instaladas); firma con la misma clave por GitHub Actions.
- Revisar qué permisos quedan (notificaciones, alarmas exactas para los recordatorios) y justificar cada uno en Play.

## Google Play

- La revisión de Google Play se plantea **con la Lite**. Lo apuntado en `PENDIENTES.md` («Revisión en Google Play») sobre el formulario de permisos de llamadas, el vídeo de llamadas y el usuario de demostración en el servidor **ya no aplica**: se rehará para la Lite (ficha de la tienda, seguridad de los datos, privacidad con Drive, capturas).

### Calidad adaptable en Google Play (plegables y pantallas grandes)

Fuente: blog de Android Developers, noviembre de 2026 (https://developer.android.com/blog/posts/google-play-adaptive-quality-standards). Guardado el 28-11-2026. **Revisar antes de enviar la Lite**, por si ha cambiado.

**Fechas**
- **Abril de 2027**: las apps nuevas y las actualizaciones deben cumplir el **nivel 3 («Adaptable»)** en plegables. Si no, **no se pueden publicar ni actualizar** y pueden perder visibilidad en la tienda (las ya publicadas que no se actualicen siguen descargándose). Desde esa fecha, la ficha necesita además **3 capturas de plegable + 2 de móvil normal**.
- **Agosto de 2027**: apps nuevas y actualizaciones con **targetSdk 37 (Android 17)**. Desaparece la opción de bloquear la orientación o el cambio de tamaño en pantallas grandes: la app tiene que adaptarse a cualquier tamaño.
- Ya (noviembre de 2026): se pueden subir capturas de plegable en Play Console; cumplir los niveles 2 o 1 permite pedir la insignia de pantalla grande.

**Nivel 3 (obligatorio) — lo que tiene que cumplir la Lite**
- Usar toda la pantalla, sin bandas negras ni modo de compatibilidad (en Capacitor: no fijar `screenOrientation` ni `resizeableActivity="false"` en el manifiesto; la web ya es adaptable).
- **Conservar el estado** al girar, plegar/desplegar y cambiar de tamaño: posición del desplazamiento, texto que se esté escribiendo, pestaña y pantalla abiertas. En Capacitor, comprobar que la actividad no se recrea perdiendo lo escrito (`configChanges` en el manifiesto y estado guardado en la web).
- Funcionar en **multiventana** (pantalla dividida y ventana flotante).

**Niveles 2 y 1 (opcionales, dan insignia)**: diseño a varios paneles en pantalla grande sin elementos estirados (lista de contactos + ficha al lado), teclado, ratón, trackpad y lápiz; el nivel 1 (posturas de mesa/libro, imagen en imagen, varias instancias) es para apps de vídeo, lectura o multitarea: no aplica.

**Capturas para la ficha** (se pueden sacar del emulador de Android con perfil de plegable)
- Móvil normal: vertical 9:16 (obligatoria; la horizontal 16:9 es opcional).
- Plegable con pantalla interior 1:1 (tipo Pixel Fold / Z Fold Ultra): al menos una desplegada a 1:1.
- Plegable con pantalla interior 4:3 (tipo Z Fold): al menos una desplegada a 4:3 y una vertical de la exterior plegada a 10:16 (horizontal 16:10 opcional).
- Probar con plegables 1:1 y 4:3 del emulador, o con Android Device Streaming: plegar, desplegar y girar sin perder nada.

**Enlaces**: nivel 3 https://developer.android.com/docs/quality-guidelines/adaptive-app-quality/tier-3 · nivel 2 https://developer.android.com/docs/quality-guidelines/adaptive-app-quality/tier-2 · capturas con Android CLI y emulador https://developer.android.com/google/play/requirements/screenshots-android-cli · normas de capturas de Play https://support.google.com/googleplay/android-developer/answer/9866151 · preparar la app para cambio de tamaño (Android 17) https://android-developers.googleblog.com/2026/02/prepare-your-app-for-resizability-and.html

**Estado comprobado en la APK actual (28-11-2026)**, la base de la que saldrá la Lite: no bloquea la orientación ni el cambio de tamaño (sin `screenOrientation` ni `resizeableActivity="false"`), así que usa toda la pantalla y admite multiventana; la actividad principal declara `configChanges` (orientación, tamaño, pantalla…), así que al girar o plegar no se recrea y no se pierde lo escrito. Falta: **subir `targetSdkVersion` de 36 a 37** antes de agosto de 2027 (cuando Capacitor lo admita), **probarla en los plegables 1:1 y 4:3 del emulador** (plegar, desplegar, girar y pantalla dividida, con un formulario a medio escribir) y **sacar las 3 capturas de plegable** para la ficha.
