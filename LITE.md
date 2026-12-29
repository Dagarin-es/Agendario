# Agendario Lite

## 2.0.0 (28-12-2026): al día con Agendario 3.6.1

Unida `main` en `lite`. Widgets (copiados de `apps/mobile` al compilar, `copiarWidgets` en `build.gradle`), llamar directo, escribir a una etiqueta (`components/TagMessage.tsx`; en la completa sigue pendiente), permisos en Ajustes.

**Fuera de la 2.0**: contactos privados (más adelante), sincronización con la agenda del móvil (2.1), listas de deseos con buzón en la nube (más adelante) y widgets de calendario. Las listas de pendientes de más abajo son anteriores.

Plan de la edición **Lite** (decidida por Daniel el 27-11-2026). **No se genera hasta que Daniel diga que toca esta versión.** Es la que se presentará en **Google Play**.

## Decisiones del 08-12-2026

- **Se empieza a preparar la Lite.** Siguiente paso: prueba técnica de la base de datos en el móvil.
- **Citas**: entran, sin calendario externo. **Proyectos**: solo en la completa.
- **Idioma**: solo castellano al principio.
- **Distribución**: de momento, botón de descarga de la APK en su propia landing. Google Play, bastante más adelante. Registrar `es.dagarin.agendario.lite` en Play Console (verificación de desarrollador, misma clave). Propuesta por confirmar: que la app avise de versiones nuevas.
- **Sincronización con la agenda del móvil**: lo último que se hace y **desactivada por defecto** (copia `.vcf` y aviso antes de activarla). Mientras tanto, importar contactos sin escribir en la agenda.
- **Mismo repositorio**; el código, en la rama `lite` (ver «Primera versión local»).
- **Landing y manual** propios. La landing anima a pasar a la completa y dice claro que exige servidor propio.
- Ojo al probar las dos en el mismo móvil: la agenda de Android es común (la completa manda contactos a Gmail).
- Orden: prueba técnica → app local, icono y copia en Drive → Pasar a Agendario (la completa necesita importarlo) → manual y landing → sincronización con la agenda. Play, después.

## Prueba técnica de la base de datos (08-12-2026)

- **PGlite 0.6.2 (PostgreSQL en el móvil) funciona**: las 41 migraciones del servidor se aplican sin cambios (44 tablas).
- Crear las tablas en el móvil es lento (21 s en escritorio): **incluir en la app una base ya creada** (`dumpDataDir`, ~5 MB, cargada con `loadDataDir`).
- **Sin `relaxedDurability`** y con `await syncToFs()` tras la primera carga: si no, un cierre inmediato deja la base vacía. La app real debe detectar una base vacía y volver a cargar la plantilla.
- Con 3000 contactos, en navegador de escritorio con CPU frenada x4: arranque 2,0 s, lista 0,3 s, guardar 0,3 s, copia 1,9 s (5,3 MB). La APK ocupa ~15 MB.
- **Medido en el móvil de Daniel** (SM-F971B, Android 17): arranque 0,5 s (también la 1ª vez), importar 3000 contactos 0,3 s, lista 67 ms, guardar 66 ms, copia 0,3 s; la marca se conserva tras cerrar la app del todo. **Decidido: PGlite**; no hace falta comparar con SQLite.
- El código del servidor no es copiar y pegar: 26 de 63 ficheros de `routes/` y `lib/` usan módulos de Node o nativos (sharp, crypto, ficheros, pdfkit…); varios son de funciones que la Lite no lleva.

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

## Listas de deseos en la Lite (decidido el 30-11-2026)

- Se valoró mandar la lista «ya hecha» dentro de un enlace entre usuarios de la Lite (sin servidor), pero **Daniel lo descartó**: no convencía ninguna forma de coordinar quién regala qué sin servidor. **Se sigue como hasta ahora**: las listas de deseos con enlace para invitados son de la edición con servidor; los invitados las abren en el navegador, sin app ni cuenta.

## Listas de deseos compartidas con un «buzón» en la nube (apuntado el 25-12-2026)

**Cuándo**: solo cuando se cumplan las tres cosas: (1) la Lite aprobada, (2) publicada en Google Play y (3) al día con todos los cambios hechos en `main`. No empezar antes.

**Idea**: que quien solo tiene la APK pueda compartir sus listas de deseos sin montar servidor. A la nube suben **solo las listas**, no el resto de los datos. Daniel cree que probará con **Cloudflare** (Workers + D1, plan gratuito). El hosting de IONOS queda como alternativa. El servidor de casa no se usa para esto.

**Diseño propuesto (por confirmar al empezar)**:
- La app publica la lista y genera los enlaces; los invitados la abren en el navegador, sin app ni cuenta.
- Lista cifrada en el móvil, con la clave detrás del `#` del enlace.
- El buzón solo sabe qué deseo está cogido (sin duplicados) y no se lo dice al dueño hasta la fecha de revelar.
- Borrado automático pasado un tiempo y límites contra abusos.
- Fotos reducidas en el móvil. Pieza aparte y pequeña, aprovechando la página de invitado actual.

**Decidido el 25-12**:
- No habrá versión intermedia: es la Lite con una opción que **se activa aparte**. Los avisos (qué sube, qué se queda en el móvil y exención de responsabilidad) salen **al activarla**; sin activarla no sube nada.
- A la nube van solo las listas (deseos, invitados y qué está reservado). Coste cero para Daniel: plan gratuito de Cloudflare.
- Las claves para gestionar las listas tienen que ir en la copia de Drive, para no perderlas al cambiar de móvil.
- Para usar un subdominio de dagarin.es sin mover el DNS de IONOS: probar con Cloudflare Pages y un registro CNAME.
- La exención no sustituye a la política de privacidad ni a las obligaciones del RGPD.

**Antes de hacerlo**: comprobar los límites del plan gratuito de Cloudflare vigentes; actualizar la privacidad (RGPD), la ficha de Play (seguridad de los datos) y el mensaje «todo se queda en tu móvil»; elegir un subdominio nuevo (`regalario.dagarin.es` ya apunta a las listas de casa).

Sustituye, cuando se haga, a lo decidido el 30-11 (en la Lite no se crean listas para invitados), que se descartó porque sin servidor no había forma de coordinar.

## Agenda del móvil: sincronización en las dos direcciones (decidido el 05-12-2026)

- La Lite **escribe en la agenda del móvil y lee de ella**: lo creado, cambiado o borrado en cualquiera de los dos sitios pasa al otro. Así no hay dos agendas y WhatsApp y el teléfono lo ven todo.
- Propuesta técnica: trabajar sobre la cuenta que ya usa la persona (p. ej. Google), sin crear copias en otra cuenta, para no duplicar; detectar cambios con las versiones de `ContactsContract` y los borrados con `DeletedContacts`, con disparador de WorkManager. Permisos `READ_CONTACTS` y `WRITE_CONTACTS`.
- Regalos, apuntes, efemérides, historial, etc. se quedan solo en Agendario (la agenda de Android no los admite).
- Seguridad obligatoria: copia `.vcf` antes de la primera sincronización; borrados a la papelera; nunca borrados en masa sin confirmar; conflictos (mismo dato cambiado en los dos sitios) con elección, como en Fastmail; tocar solo los campos que Agendario entiende.
- Al restaurar en otro móvil, volver a emparejar por teléfono/email (los identificadores de Android cambian).
- Empezar con una prueba técnica.

## Para alguien que no conoce a Daniel (apuntado el 05-12-2026, por decidir)

- Asistente inicial: permiso explicado, elegir cuentas, fotos/cumpleaños/grupos/destacados, copia `.vcf`, duplicados, copia en Drive y avisos (saltables). Alternativa sin permisos: importar `.vcf`.
- Idioma (solo hispanohablantes o traducir); prefijo, moneda y fechas según el móvil; mapa mundial en vez del IGN; santoral solo si el móvil está en español.
- Sin avisos de «autoalojado» llamativos; ayuda dentro de la app y política de privacidad propia.
- Código de recuperación de la copia; copia a archivo para quien no tenga Google; botón «Probar aviso» (ahorro de batería).
- La página de invitado de las listas de deseos tiene que abrir también la Lite (otro `applicationId`).
- Play: justificar el permiso de contactos (gestor de contactos) al apuntar a Android 17; prueba cerrada con al menos 12 testers 14 días seguidos (reclutar 15–20).

## Donaciones (decidido el 09-12-2026; actualizado el 10-12-2026)

- **29-12-2026: Daniel cierra la cuenta de Ko-fi y se ha quitado de todas las webs; lo que sigue sobre Ko-fi queda anulado.**
- **Ko-fi solo en la web (dagarin.es/agendario) y en la versión completa.** **Ni botón ni enlace en la app Lite, en Google Play ni en iOS**: la política de pagos de Play puede dar aviso por enlazar a otro método de pago, y Apple tampoco los admite bien. Daniel prefiere no arriesgar la Lite.
- **10-12**: página creada, **ko-fi.com/dagarin**, con la meta de **150 €** «¿Quieres Agendario Lite en tu iPhone?» (cuenta de Apple Developer, unos 120 €/año, más comisiones de PayPal). Mensaje: solo una propina, la Lite es y seguirá siendo gratis, y la versión para iPhone **solo se hará si se llega a la meta**.
- **Landing de la Lite**: Daniel pidió la sección «Solo si te apetece» (`#cafe`) y el enlace en el pie; está preparada en `docs/web/lite-landing.html`, pero **esa landing es la web que Google Play enseña en la ficha**, y choca con lo decidido arriba. **No publicarla en WordPress hasta que Google apruebe la producción** (o decidirlo de nuevo). Dentro de la app Lite, nada.
- **F-Droid descartado** (ni oficial ni repositorio propio por ahora).

## Técnica (a valorar al empezar)

- Reaprovechar el código del servidor con **PGlite** (Postgres dentro de la app) + Drizzle, o SQLite nativo. Decidir con una prueba antes de empezar.
- Mismo repositorio, otra variante de compilación (otro `applicationId`, p. ej. `es.dagarin.agendario.lite`, para poder tener las dos instaladas); firma con la misma clave por GitHub Actions.
- Revisar qué permisos quedan (notificaciones, alarmas exactas para los recordatorios) y justificar cada uno en Play.

## iPhone / App Store (idea posible, no probable; apuntado el 03-12-2026)

**Estado**: solo una posibilidad lejana. Daniel lo valoraría únicamente si compensa el coste, porque estar en la App Store sería un **capricho propio, no una necesidad**. No se prepara nada para iOS: la Lite se hace primero para Android (plan de arriba) y, con la app ya estable, se vuelve a valorar.

**Financiación con Ko-fi (meta abierta el 10-12-2026; la idea era del 09-12)**: abrir en Ko-fi una **meta («Goal») «Agendario para iPhone»** cuyo primer objetivo sea la cuenta de Apple Developer (99 €/año), **solo cuando la Lite esté estable en Android** y solo visible en la web y en la versión completa (nunca en la Lite, Play ni iOS). Dejar claro en la meta que, si no se llega, el dinero va a mantener Agendario; no prometer fecha ni aprobación de Apple. Nada decidido: Daniel dijo que lo de las metas queda para después.

**Alternativa ya disponible para iPhone**: la edición con servidor funciona como PWA (añadir a pantalla de inicio), sin pasar por la App Store.

**¿Entraría en la App Store?** Probablemente sí, pero sin garantía. Conclusiones de la consulta (03-12-2026; no se leyó el texto oficial completo de las normas, solo fuentes que lo citan; **volver a comprobar antes de decidir**):
- Una agenda de contactos es una categoría normal. La Lite no tiene registro de llamadas (iOS no lo permite), servidor ni cuentas, y los datos quedan en el móvil: la ficha de privacidad sería sencilla.
- Norma 5.1.2: Apple prohíbe usar los contactos del usuario para montar una base de datos propia o para vender o ceder. No es el caso: todo es del usuario, y la copia cifrada va a su propio almacenamiento por decisión suya.
- **Riesgo principal: norma 4.2 («funcionalidad mínima»)**. Agendario es web envuelta con Capacitor y Apple rechaza las apps que no ofrecen más que su web; hay apps de Capacitor rechazadas aun con funciones nativas. La Lite se defiende por funcionar sin conexión con base de datos local, recordatorios en el móvil, fotos, importar/exportar `.vcf` y compartir hacia la app; convendría reforzarla con algo claramente de iPhone (importar desde los contactos de iOS, un widget).
- Revisar la norma 4.8 (inicios de sesión de terceros) por si el acceso a Google solo para copias la activara; Apple también exige política de privacidad y enlace de soporte (sirve la de dagarin.es con retoques).

**Trabajo técnico que habría que hacer** (aparte de la cuenta de desarrollador de Apple):
- Un Mac con Xcode y el proyecto iOS de Capacitor.
- Rehacer lo nativo de Android: compartir hacia la app (en iOS, una extensión de compartir en Swift), el tema Material You, las alarmas y los iconos alternativos.
- **Límite de iOS: 64 notificaciones locales pendientes a la vez**; los recordatorios tendrían que programarse por tandas.
- La copia en Google Drive es menos natural en iPhone: lo normal sería iCloud o un archivo cifrado que el usuario guarda donde quiera.
- Ficha de privacidad en App Store Connect, capturas y revisión de Apple (con posibles rechazos y reenvíos).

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

## Primera versión local (08-12-2026)

- Icono elegido: **C3** (libreta con los colores invertidos y banda rosa «LITE»): `lite/scripts/iconos.mjs`.
- **El código de Lite vive solo en la rama `lite`** (decisión de Daniel, 08-12-2026, para no poner en riesgo
  Agendario). Para trabajar en Lite: `git checkout lite`. Las mejoras van de `main` a `lite`
  (`git merge main` estando en `lite`), **nunca al revés sin que Daniel lo pida**. Sin etiquetas `v*` en `lite`.
- Código en `lite/`, fuera de los workspaces (no cambia cómo se compila Agendario ni la imagen Docker):
  `src/motor/` usa las rutas reales del servidor sobre PGlite; la interfaz es `apps/web` con `VITE_LITE=1` (`isLite`).
  Compilar: `cd lite && npm install && npm run apk`.
- Ya funciona: contactos, etiquetas, favoritos, relaciones, fechas, direcciones, importar .vcf (sin fotos),
  duplicados, historial y papelera.
- Falta: fotos, exportar y compartir, regalos, fechas/calendario, avisos, citas, notas, copia en Drive,
  Pasar a Agendario, firma definitiva (la APK de prueba habrá que desinstalarla).


### Beta 2 (08-12-2026, lite 0.2.0)
- Probada la 1 en el móvil de Daniel: 1000 contactos importados; llamar, WhatsApp y correo funcionan.
- Barra «Importando X de Y» bajo la cabecera (`lib/importJob.ts` + `ImportBar`): la importación sigue aunque se salga de «Importar».
- Importar es mucho más rápido: la base se vuelca al almacenamiento una vez por lote (`enBloque` en `lite/src/motor/db.ts`).
- Fotos y portadas: reducidas con el lienzo y guardadas en un IndexedDB aparte (`motor/photos.ts`); `lite/src/imagenes.ts` pone las imágenes en la página.
- Firma de depuración (provisional): las pruebas se instalan una encima de otra desde este entorno.

### Beta 3 (08-12-2026, lite 0.3.0)
- El .vcf exportado e importado conserva la jerarquía de etiquetas («Personales › Plana»): `tagPaths`/`ensureTagPath` en `lib/tags.ts`.
  **La completa necesita este mismo cambio** (apuntado en `PENDIENTES.md` de `main`).
- Exportar .vcf (todo, por etiqueta o selección): `components/LiteFiles.tsx` + `FicherosPlugin.java` (guardar en el móvil o compartir).
- Compartir una ficha: texto, PDF, correo y tarjeta (PDF con el código del servidor y pdfkit de navegador, `motor/pdfkit.ts`).
- Banda «LITE» del icono algo más grande.
- Siguiente: regalos.
- **Nombres**: las entregas de Lite se llaman «Beta N» (en la app y en el fichero `agendario-lite-betaN.apk`), no «prueba N» (Daniel, 08-12-2026).

### Beta 4 (08-12-2026, lite 0.4.0)
- Al abrir la app asomaba medio segundo la pantalla de inicio de sesión (mientras se recuperaba la caché): Lite ya no la muestra nunca.

### Beta 5 (08-12-2026, lite 0.5.0)
- **Regalos**: pestaña nueva y recuadro en la ficha (ideas, comprado, regalado, recibidos, gustos, fotos, valoración), con las rutas del servidor.
- Enlaces de tiendas: `lib/linkpreview.ts` del servidor con la red de Android (`motor/red.ts`) para sacar título, precio y foto. Sin icono de las webs (`motor/siteicon.ts`).
- Mis deseos sí; las listas para invitados no (necesitan servidor). Las listas que te mandan otros se abren igual.
- «Compartir» desde otra app: «Idea de regalo (Lite)» y «Poner en un contacto (Lite)».
- La ficha en PDF lleva la portada (casilla «Foto y portada»). **La completa necesita este cambio** (apuntado en `PENDIENTES.md` de `main`).
- Siguiente: fechas y calendario.

### Beta 6 (08-12-2026, lite 0.6.0)
- Al compartir desde una tienda, el formulario salía «Sin foto» y la idea se guardaba sin ella: `useLinkImage` comprobaba la imagen con un `new Image()` que en Lite no tiene servidor detrás. **Cualquier imagen de la API fuera del DOM tiene que pedirse al motor** (`getFile`).

### Beta 7 (08-12-2026, lite 0.7.0)
- Al guardar lo compartido, Lite salía a la pantalla principal del móvil en vez de volver a Amazon (la completa sí vuelve; no se ha dado con la causa). Ahora apunta la app que comparte (`getReferrer`) y la vuelve a abrir (`MaterialYouPlugin.shareSource`, solo lo rellena Lite; `queries` MAIN/LAUNCHER). **Sin probar en un móvil.**

### Beta 8 (08-12-2026, lite 0.8.0)
- **Causa real** (vídeo de Daniel): al compartir, Lite se abría **dentro de la ventana de Amazon**; `moveTaskToBack` se llevaba las dos y salía la pantalla principal, y podía haber dos Lite a la vez sobre la misma base. Ahora todo entra por `CompartirActivity` (sin pantalla), que lo pasa a la ventana propia de Lite. Se quita el apaño de la Beta 7. **Cualquier otra entrada a Lite desde fuera debe pasar por ahí.**
- El botón dice «Guardando…» y la página leída para la vista previa se reutiliza al guardar (`motor/red.ts`).

### Beta 9 (08-12-2026, lite 0.9.0)
- Guardar lo compartido tardaba muchísimo (con la Beta 8, antes «hasta tocar la pantalla»). Causa más probable: `convertToBlob`/`toBlob` codifican en tareas de «rato libre», que en el WebView apenas llegan con la pantalla quieta. Ahora todo usa `lib/canvasBlob.ts` (`toDataURL`). **No usar `toBlob` en Lite.** En el navegador de pruebas el guardado ya tardaba 0,4 s, así que solo se confirma en el móvil.

### Beta 10
- Pestañas **Fechas** (Eventos y Efemérides; Citas llega después) y **Avisos**.
- Notificaciones sin servidor: `lib/liteAvisos.ts` entrega a Android los avisos y las fechas de 366 días tras cada cambio; `Avisos`, `AvisosPlugin`, `AvisosReceiver` y `AccionReceiver` en `lite/android`. «Hecho» y «+1 hora» se apuntan al abrir la app.
- Regalos por comprar solo a 30, 15 y 7 días (1 día de margen), configurables; semana del cumpleaños con «No avisar más» (calla solo ese cumpleaños). Una notificación por persona, con foto o iniciales. Las fechas «No regalar» no avisan.
- Sin la notificación-resumen de «avisos pasados de fecha» de la completa.
- Quitada la zona «Editar» de la guía de portada.
- Para Google Play: revisar `USE_EXACT_ALARM`.

### Beta 11

- Citas (pestaña en Fechas y en la ficha) sin calendarios externos, con aviso en el móvil («Entendido» y «Cómo llegar»), resultado y adjuntos.
- Apuntes en la ficha (sin tipo «llamada») con fotos y archivos; «Últimas notas» en el menú.
- Adjuntos guardados en IndexedDB (`agendario-lite-adjuntos`): **la copia de seguridad tiene que incluirlos**.
- Arreglo: las efemérides no funcionaban en la Beta 10 (faltaba su ruta).

### Beta 12

- Ajustes › Copias: copia cifrada (age, contraseña de 8+) a un fichero `agendario-lite-AAAA-MM-DD_HHMM.tar.gz.age`, y restaurarla (sustituye todo).
- Misma forma que la copia de Agendario (`db.json`, `photos/`, `attachments/`) más `preferencias.json`. El manifiesto dice `agendario-lite`, así Agendario completo la rechaza en «Restaurar»; «Pasar a Agendario» tendrá que importarla.
- La lista y el orden de las tablas se leen de `apps/server/src/lib/backup.ts` al compilar.
- Siguiente: firma definitiva (GitHub Actions) y Google Drive (`drive.appdata`).

### Beta 13 (firma definitiva)

- La APK la firma GitHub Actions (`.github/workflows/lite-apk.yml`) con la misma clave que Agendario. Se lanza al subir `lite/package.json`; se publica en la prerelease fija `Agendario-lite-Beta` (pedido por Daniel el 08-12-2026; nunca `latest`, sin etiquetas `v*`). Enlace: https://github.com/Dagarin-es/Agendario/releases/download/Agendario-lite-Beta/Agendario-lite-Beta.apk
- Al publicar Lite con Release: `make_latest: false` (la landing y el README de Agendario usan `releases/latest`).

### Decidido para Google Drive (Daniel, 08-12-2026)

- Carpeta **oculta** (`drive.appdata`). Quien quiera ver su copia tiene la manual.
- **Copias automáticas** como en Agendario: periodicidad y número de copias a conservar. Sin servidor, se harán al abrir la app cuando toquen (las genera la propia app).
- Muy bien explicado en la app y en el manual: es para gente sin conocimientos. El registro en Google lo hace Daniel una sola vez.
- SHA-1 del certificado (pública, para el registro de Android en Google): `07848de2cd9bd59ebe43bfb45de26002275a53ff`, paquete `es.dagarin.agendario.lite`.
- **Copia automática al abrir** (pedido por Daniel): si toca copia, pantalla «Llevo X tiempo sin hacer copia. Dame un momento para hacerla», con barra de progreso, y entra sola al terminar. Botón «Cancelar» que pregunta «¿Estás seguro de querer cancelar?» mientras la copia sigue haciéndose; si termina mientras lo piensa, se queda hecha y entra. Solo si ha cambiado algo desde la última (propuesta de Claude).
- Google: proyecto nuevo «Agendario Lite», aparte del de Agendario; cliente Android (paquete + SHA-1), permiso `drive.appdata`, público externo y publicado. Sin logo hasta la verificación de marca (en el lanzamiento).

### Beta 14: Google Drive y copia automática

- `DrivePlugin.java` (`play-services-auth` 22.0.0, `AuthorizationClient`, sin claves en el código) y `apps/web/src/lib/liteDrive.ts` (API de Drive, `appDataFolder`, subida reanudable, retención).
- Ajustes del móvil en `agendario-lite-drive` (incluye la contraseña de las copias; no viaja en las copias; `allowBackup=false`).
- La copia automática no se hace con la agenda vacía (para no desplazar copias buenas en un móvil nuevo).
- **Antes del lanzamiento**: añadir Lite y su uso de Drive a la política de privacidad, verificación de marca en Google (con logo) y capturas de los pasos en el manual.

### Beta 15: «Pasar a Agendario»

- Menú: «Pasar a Agendario», «Acerca de Agendario Lite» y la versión aparte (`LITE_BETA` en `lib/platform.ts`, un solo sitio).
- Ajustes › Copias: recuadro «Pasar a Agendario» con los tres pasos; crea el fichero de copia de siempre.
- La completa tiene que importarlo en **Ajustes › Sincronización › Traer de Agendario Lite**, solo añadiendo al usuario (apuntado en `PENDIENTES.md` de `main`). **No lanzar la Lite antes de que salga esa versión de Agendario.**

### Beta 16: color propio

- Maqueta de web elegida por Daniel: **B, «coral y arena»** (la web, el manual y la app van a juego). Icono elegido: **3, «chocolate»** (libreta coral sobre `#4A2114`, banda ámbar). `lite/scripts/iconos.mjs` genera lanzador, arranque y los SVG de la app.
- Tema «Coral» solo en Lite y puesto de fábrica (`lib/liteColor.ts`, una vez); índigo y los demás siguen en Apariencia. El icono no cambia con el tema.
- El botón del menú muestra el icono en vez de las iniciales del usuario interno («MA», de «Mi agenda»).
- Decidido: web ya publicada con botón de descarga de la APK; versión 1.0 para capturas y manual; solo en castellano; sincronización con la agenda del móvil, más adelante. Google Play después de web y manual (prueba cerrada: 12 probadores, 14 días; subir la clave actual a Play App Signing; quitar `USE_EXACT_ALARM`).
- Webs: Lite (dagarin.es/agendario-lite), «De Lite a Agendario» y privacidad, en `docs/web/` de esta rama; banner «¿No tienes servidor ni ganas de liarte? Prueba Agendario Lite» en la landing de Agendario (esa va en `main`).

### 1.0 (08-12-2026)

- Primera versión pública. `LITE_VERSION` y las direcciones de la web en `lib/platform.ts`; versión en `lite/package.json`.
- Al día con Agendario 2.6.1 (que ya trae «Traer de Agendario Lite»). `lib/liteImport` se sustituye en `motor/`.
- **La base del móvil se migra al abrir** (`motor/db.ts`): antes solo la plantilla llevaba las tablas nuevas.
- Se publica en la Release `Agendario-lite` (prerelease, nunca `latest`): https://github.com/Dagarin-es/Agendario/releases/download/Agendario-lite/Agendario-lite.apk
- Capturas y manual: `docs/manual-lite/` (`guiones/capturas.py` con la app compilada con `VITE_CAPTURAS=1`).

- **Web en dagalab.es** (27-12-2026): las tres páginas se publican en dagalab.es/agendario-lite/ (repositorio `Dagarin-es/dagalab`), con imágenes en `agendario-lite/img/` y manual en `agendario-lite/manual/`. Al cambiarlas aquí, copiarlas allí. **No borrar las páginas de dagarin.es/agendario-lite**: la de privacidad puede ser la registrada en Google Play.
- **Webs** (08-12-2026): `python3 docs/web/lite/hacer.py` genera `docs/web/lite-landing.html` (dagarin.es/agendario-lite), `lite-completa.html` (/completa), `lite-privacidad.html` (/privacidad) y las imágenes `docs/web/img/lite-*-v10b.webp` desde las capturas del manual. Cambiar `SUF` si se rehacen capturas.

### Pendiente para la próxima versión de la Lite

- **(29-12) Enlaces de dagarin.es a dagalab.es** (aprobado por Daniel): en `apps/web/src/lib/platform.ts`, `LITE_WEB` → `https://dagalab.es/agendario-lite/`, `LITE_COMPLETA` → `https://dagalab.es/agendario-lite/completa/`, `LITE_PRIVACIDAD` → `https://dagalab.es/agendario-lite/privacidad/` y `LITE_MANUAL` → `https://dagalab.es/agendario-lite/manual/Agendario-Lite-Manual.pdf`; en `components/LiteCopias.tsx`, «Cómo se instala» → `https://dagalab.es/agendario/#instalar`; en `.github/workflows/lite-apk.yml`, el enlace de las notas. `SelfHosted.tsx` y `wishPage.ts` llegan con `main`. Hasta que se publique, la 2.0.0 sigue abriendo las páginas y el PDF de dagarin.es: no borrarlos sin redirigirlos.
- **(27-12, pedido para la completa; encajan)**: marcar citas como **canceladas** con motivo e icono (sin eventos de calendarios externos); en el móvil, **botones de la ficha solo con icono** en una línea; **icono de «Duplicar»** de dos cuadrados solapados en vez del «+». Además: botón **«Notas»** en la ficha para cambiarlas sin entrar en Editar, y los botones **a la izquierda con «Borrar» a la derecha** (encajan los dos). Sin hacer hasta que Google Play apruebe la Lite y Daniel lo diga.
- **(27-12, segunda tanda)**: **«Guardar» bajo el motivo al cancelar una cita**: encaja junto con la cancelación. **Calendario**: botones en la cabecera (actualizar · filtro · hoy) y selector Agenda · Semana · Mes fijo al desplazar: encajan si la Lite recibe la vista de calendario; «actualizar» no aplica (sin calendarios externos). Sin hacer hasta que Google Play apruebe la Lite y Daniel lo diga.
- **(27-12) Efemérides con enlace a una web** (pedido para la completa): **encaja** (la Lite tiene efemérides; el dato viaja también en «Pasar a Agendario»). Sin hacer hasta que Google Play apruebe la Lite y Daniel lo diga.
- **(26-12) Botón «Hoy» del mes en Fechas** (pedido para la completa; **encaja**, mismo código en `Upcoming.tsx`): a la izquierda de la flecha «›», para que las flechas no se muevan al aparecer. Sin hacer hasta que Google Play apruebe la Lite y Daniel lo diga.
- **(26-12) Calendario** (vista Agenda por defecto, orden Agenda · Semana · Mes, número de semana del año): la Lite **aún no tiene** vista de calendario; si la recibe al traer `main`, **encajan**. El botón de sincronizar y cambiar el nombre de los calendarios **no aplican** (sin calendarios externos).
- **(19-12, de la completa) Foco en «Escribe la cita»**: al traer ese cuadro a la Lite, que en una cita nueva se enfoque **siempre** (hoy la Lite aún no lo tiene y enfoca el título).

- **(26-12) Sombras cortadas en los botones de la ficha** (web de la completa): **hoy no afecta** a la Lite, que no tiene el contenedor que las recorta (`.ficha-subclip`); al traer `main`, traer ya el arreglo y revisar las sombras.
- **Buscador de contactos** (pedido el 24-12 para Agendario; **encaja**, mismo código en `ContactList.tsx`): la ✕ junto al cuadro borra lo escrito y deja el cursor en el buscador (con el cuadro vacío lo cerraría, por confirmar), y el primer contacto de los resultados no debe quedar tapado por el cuadro. Sin hacer hasta que Google Play apruebe la Lite y Daniel lo diga.
- **Efemérides con galería de fotos y PDF** (Daniel, 12-12): varias imágenes por efeméride, con visor, y algún PDF. Encaja en la Lite (todo local): guardar los ficheros en el almacenamiento de la app, con miniatura, y reutilizar el sistema de adjuntos que ya usan las llamadas. Misma idea que en la completa (`PENDIENTES.md`, rama `main`).
- **Botón «Editar» directo en cada recuadro de efeméride** (Daniel, 12-12): para no abrirla y luego pulsar Editar. Encaja en la Lite tal cual.
- **Citas: distinguir si la dirección viene del buscador o de un contacto** (Daniel, 12-12): rótulo o icono distinto en cada fila de las listas de direcciones de la cita. Encaja en la Lite (el buscador y los contactos son los mismos).
- **«Solo con anotaciones» sin indicar que está activo** (Daniel, 12-12): en oscuro el botón marcado apenas se distingue; al hacer el filtro de Llamadas y apuntes en la Lite, que el estado activo se vea claro (relleno, ✓ o borde) en claro y oscuro.
- **Sincronizar los contactos del móvil** (Daniel, 12-12; **para cuando Google Play apruebe la Lite**, no antes): que la Lite pueda leer los contactos de la agenda de Android (permiso `READ_CONTACTS`) y mantenerlos al día con los de Agendario Lite, en la dirección que se decida (a valorar: solo traerlos, o también escribirlos). Dudas a resolver entonces: qué pasa con los duplicados, qué campos viajan (la agenda de Android no admite regalos, apuntes ni efemérides) y cómo se justifica el permiso en Play (ficha de datos y política de privacidad).
- **Citas, tanda del 12-12** (pedida por Daniel para Agendario; **encaja en la Lite salvo lo del calendario por texto**): arreglos de «Escribe la cita» (nombres largos, título sin palabras sueltas, ✓ en «Empieza»/«Acaba», lista de direcciones solo mientras no hay lugar, «Un contacto» con los de la cita primero), **límite de 4 citas en pantalla + «Ver más»** (futuras más cercanas primero) con ventana de **calendario** (días con cita con icono: futuras/pasadas de distinto color, número si hay varias) y **lista** (fecha de inicio, «Hoy», «Solo futuras», proyecto), y en Llamadas y apuntes filtros «con anotaciones» y por proyecto. **No aplica**: poder decir el calendario en el texto (la Lite no tiene calendarios externos). Sin hacer hasta que Google Play apruebe la Lite y Daniel lo diga.

- **Foto de la empresa por defecto en contactos nuevos** (pedido por Daniel el 12-12 para Agendario; **encaja en la Lite**, todo local): al crear un contacto sin foto cuya empresa es otro contacto, se le copia la foto de la empresa (independiente; se puede cambiar). No se hace hasta que Google Play apruebe la Lite y Daniel lo diga.

- **«Escribe la cita» 2.ª vuelta** (pedido por Daniel el 12-12 para Agendario; **encaja en la Lite**): varias personas en la misma línea («con Josep y Marta»), rellenar los campos del formulario con un ✓ en cada uno en vez de la tarjeta resumen, y en la web de ordenador sugerencias con ↑/↓ y Tab/Enter que dejan el nombre marcado en la línea. **IA opcional** (clave propia o modelo local): **descartada por Daniel el 12-12**, tampoco en la Lite.

- **Foto del contacto: descargar en máxima resolución y reutilizar en otro contacto** (pedido por Daniel el 12-12 para Agendario; **encaja en la Lite**, todo es local): botón «Descargar foto» en el visor (guardar en descargas/galería con el máximo tamaño guardado; revisar si la Lite también reduce al guardar) y, en el selector de foto, opción «Usar la foto de otro contacto» (copia independiente, con recorte). No se hace hasta que Google Play apruebe la Lite y Daniel lo diga.

- **Hecho ya en la completa 2.7.0 (13-12, entregada pero aún sin instalar/etiquetar), para reutilizar en la Lite cuando Google la apruebe**: lector de citas `packages/shared/src/citaTexto.ts` (código puro; la Lite no tiene proyectos, así que ignorar `proyecto`) con su tabla de pruebas `scripts/probar-citas.mts`; selector múltiple `ContactMultiPicker.tsx`; avisos Hecho/Posponer/Reabrir y pestaña «Hechos» (`Reminders.tsx`, sin Todoist). Lo demás de esa versión (Sincronizar todo, Todoist, calendarios) no aplica. La Lite no se toca hasta que Daniel lo diga.
- Ficha aplastada en plegable o tablet en vertical (600–720 px): **ya corregido en el código** (dos columnas solo desde 720 px). Va en el paquete de Google Play; falta en la APK de la web. Pasa igual en la completa (apuntado en `PENDIENTES.md`).
- **Avisos: terminar, posponer y ver los terminados** (pedido el 10-12; sin Todoist, que la Lite no lo tiene): al abrir/editar un aviso, botones Hecho, Posponer (otro día u hora, «Mañana» y «Elegir…») y Reabrir; la notificación, además de «Hecho» y «+1 hora», con opción de otro día; y un filtro «Hechos» en Avisos con «Reabrir». Se hace primero en la completa (`PENDIENTES.md`). Los hechos se conservan para siempre (decidido el 10-12). Mirar antes cómo guarda la Lite los avisos hechos.
- **Nueva cita: participantes por etiqueta y de uno en uno hasta juntar varios** (pedido el 10-12, ampliado el 12-12; ver `PENDIENTES.md`): selector de contactos con selección múltiple: filtrar por etiqueta y buscar, señalar uno y que suba a la lista de elegidos, quitar uno por error, y botones «Añadir participantes seleccionados» y «Cancelar». Vale para citas y para cualquier otro sitio donde se elijan contactos. Se hace primero en la completa. **Daniel avisará cuando Google Play apruebe la Lite; hasta entonces no se toca**, y entonces se hacen de golpe todos los cambios apuntados aquí.
- **Purgar datos antiguos** (idea del 10-12, para más adelante): opción en Ajustes para limpiar avisos hechos, registro de llamadas (no hay en la Lite) e historial de modificaciones de contactos. Se hace primero en la completa (`PENDIENTES.md`).
- **Cumpleaños dentro de «Fechas importantes»** (pedido el 11-12 por un tester de la beta): hoy el cumpleaños se escribe en la ficha («Editar») y las demás fechas importantes van en su apartado. Pasarlo a **Fechas importantes** para que todas las fechas se vean y se editen en el mismo sitio. A decidir al hacerlo: seguir guardándolo en el campo `birthday` del contacto (así no cambia la copia de seguridad, la importación/exportación .vcf `BDAY`, «Pasar a Agendario» ni la sincronización con el móvil) y solo mover dónde se muestra y se edita, con el contacto con cumpleaños apareciendo como una fila más («Cumpleaños») con su regalo, emoji y recordatorio. Al editar, quitar el campo de «Editar». Valdría también para la completa (apuntado en `PENDIENTES.md`).
- **Widgets de Android** (pedido el 11-12, «de lo primero que me han pedido»). Propuesta de Daniel: **dos widgets**, con **semáforo** en ambos. **Semáforo decidido el 11-12**: **sin color o gris** mientras falta mucho; **ámbar** cuando falta **un mes** (≤30 días) y no hay regalo; **rojo** cuando faltan **15 días** (≤15) y no hay regalo; **verde** cuando el regalo está comprado:
  - **Pequeño/sencillo**: próximas fechas importantes de contactos, con nombre, fecha, días que faltan y, si hay que regalar, si está **pendiente de comprar o comprado**.
  - **Grande**: el regalo comprado (si lo hay) con su **foto y enlace**, la foto del contacto en pequeño, y el mismo semáforo.
  - **Más widgets (aprobados por Daniel el 11-12)**: **Favoritos** (4–6 contactos con foto; tocar abre **la ficha del contacto en Agendario**) y **Apuntar idea rápida de regalo** (botón que abre directamente el alta de idea). Quedan como posibles, sin decidir: **Avisos de hoy** (con «Hecho» desde el widget) y **Próxima cita**. Orden: los dos de Daniel, después Favoritos y la idea rápida.
  - **Técnica a tener en cuenta**: los datos viven en PGlite dentro del WebView, que el widget nativo no puede leer. Hay que hacer como con los avisos (`ReminderStore`): la app web guarda una **foto reducida de los datos del widget** (JSON en preferencias nativas, miniaturas con `ContactPhotos`) cada vez que cambian y a diario (`DailyReceiver`), y el widget (`AppWidgetProvider`, tamaños redimensionables) solo la pinta. Sin conexión, sin servidor. Falta decidir qué se muestra en fechas sin regalo (p. ej. un cumpleaños sin regalo previsto). Valdría también para la completa.

- **Felicitación el mismo día** (propuesta de un tester de la beta, 11-12; **decidido por Daniel el 11-12: se hará**). Daniel **no quiere envíos automáticos** de WhatsApp o correo, pero sí una **notificación por la mañana, sobre las 9:00**, del tipo «Hoy es el cumpleaños de … ¿Quieres felicitarle?», con botones según las **acciones por defecto** del contacto (**llamar, WhatsApp, correo**) y un botón **«Recordármelo dentro de…»** (posponer unas horas o a otro momento). Encaja con lo que ya hay: `DailyReceiver` (9:00) y las acciones por defecto de Ajustes. A decidir al hacerlo: si vale para aniversarios y otras fechas importantes (no solo cumpleaños), si se une a la notificación de regalo ya existente, y los plazos del «Recordármelo». Valdría también para la completa (apuntado en `PENDIENTES.md`).

- **Botón «Sincronizar todo ahora»** (pedido el 12-12 para la completa; ver `PENDIENTES.md`): en la Lite solo tendría sentido cuando exista la sincronización con la agenda del móvil (y, si se quiere, para lanzar a la vez la copia en Drive). Valorarlo entonces.
- **Citas: buscar el lugar también entre los contactos** (pedido el 12-12): al elegir el lugar de una cita, poder buscar entre los contactos (un restaurante, un local) y rellenar el lugar con su nombre y dirección; proponer añadirlo como participante. Se hace primero en la completa (`PENDIENTES.md`).
- **«Escribe la cita» / «Cita rápida»: componer la cita a la vista mientras se escribe** (pedido el 12-12): tarjeta en vivo con Día, Hora, Duración, Personas (fichas con ✕, y «¿qué Josep?» si hay varios), Lugar visible desde que se escribe «en …» (con mejor búsqueda) y formulario que se rellena solo sin pisar lo tocado a mano. **Sin la parte del proyecto.** Se hace primero en la completa (`PENDIENTES.md`).
- **Lugar de la cita: la empresa antes que sus trabajadores** (pedido el 12-12): al buscar el lugar entre los contactos (y en las sugerencias de «en …» de «Escribe la cita»), si hay un contacto que es la empresa buscada, sale el primero, antes de los contactos que trabajan en ella. Se hace primero en la completa (`PENDIENTES.md`).
- **Citas en lenguaje natural y «Cita rápida»** (idea del 12-12; ver `PENDIENTES.md` para el detalle): escribir la cita como una frase («el martes 23 a las 10:30 de 1 hora con Josep») y que la app proponga fecha, hora, duración, personas y lugar para revisar antes de guardar. Lector local en castellano en `packages/shared` (sirve igual a la Lite, sin conexión y sin IA). **Sin la parte del proyecto**, porque los proyectos son solo de la completa. Botón «Cita rápida» accesible sin elegir contacto antes (en el menú de la app cuando exista). Incluye el lugar con «en»: buscar entre los contactos y entender «en su casa» o «en su trabajo» (la dirección de la persona de la cita según su tipo; también «en mi casa», «en mi oficina» y «en el trabajo» de alguno de los contactos de la cita). Se hace primero en la completa.
- Ficha en móviles estrechos (unos 390 px): el nombre se corta junto al distintivo «1 aviso» y las direcciones de webs y redes se parten a media palabra. Pasa igual en la completa (apuntado también en `PENDIENTES.md`).
- **Tanda del 12-12 (noche, pedida por Daniel para la completa)**: (1) **lápiz de «Editar» de las efemérides arriba a la derecha** (se descuadra en algunas fichas): **encaja**, mismo cambio que en la completa; (2) **«Felicitar el mismo día» como casilla en cada fecha importante** (aniversarios, etc., no solo el cumpleaños) para la notificación de las 9:00: **encaja**; (3) **Intro cierra la selección** (dirección/sugerencia elegida y lo que se escribe después no reabre la búsqueda) en «Escribe la cita»: **encaja**; (4) **calendario elegido más claro** al crear la cita y (5) **Ctrl/Cmd+Intro para guardar la cita**: **no aplican** (la Lite no tiene calendarios externos y es solo móvil, sin teclado habitual; el atajo solo valdría si se abriera la web en un ordenador). Sin hacer hasta que Google Play apruebe la Lite y Daniel lo diga.
- **Tanda del 12-12 (22:00, pedida por Daniel para la completa)**: **widget «Regalo comprado» descartado en la completa (12-12): en la Lite no hacerlo** (de los dos widgets pensados, solo el de próximas fechas); el de **Próximas fechas redimensionable (2, 4, 6… filas con la letra más grande según el alto)** encaja; **widget de Favoritos más redimensionable y con fotos más grandes**: **encaja**, se tendrá en cuenta al hacer los widgets de la Lite (rejilla según el tamaño, fotos a buena resolución). **Buscador de contactos en la cabecera web**: **no aplica** (la Lite es solo móvil y ya tiene la lupa). Sin hacer hasta que Google Play apruebe la Lite y Daniel lo diga.

## Pedidos del 13-12 (valorados para la Lite)

- **Exportar «mis datos»** (copia manual solo de datos, sin ajustes ni sincronización; ver `PENDIENTES.md`): **encaja y casi ya está hecho**: la Lite no tiene usuarios y «Pasar a Agendario» ya genera un fichero con todos los datos. Al hacerlo, que el fichero `.agendario` de la completa y el de la Lite sean **el mismo formato** (así se puede ir y venir entre las dos) y que en Ajustes › Copias haya un botón «Exportar mis datos» con casillas de qué incluir y cifrado opcional.
- **Replantear los ajustes** (Daniel eligió el 13-12 la opción B «Por función»; maqueta https://claude.ai/artifact/Hy4pjDNQw334Fp3zknFwwC): **solo encaja la parte de «Datos» y «Apariencia»**. La Lite no tiene Gmail, Fastmail, CardDAV, calendarios, Todoist, usuarios ni servidor. Al hacerlo, ordenar sus pocos ajustes igual: Datos (exportar, importar, copia en Drive, Pasar a Agendario) · Fechas (lo de fechas que hoy esté en Apariencia) · Apariencia · Avisos y gestos.
- **Posponer un aviso por el tiempo que se quiera** («Dentro de…» con número y unidad, recordando la última): **encaja** (la Lite tiene avisos con Hecho/Posponer/«Otro día…», alarmas locales). Aplicarlo en su ventana de posponer y en la acción «Otro día…» de la notificación.

- **PIN y huella para abrir la app, opcionales** (pedido el 13-12; detalle en `PENDIENTES.md`): **encaja del todo y tiene aún más sentido en la Lite**, porque todos los datos viven en el móvil. Ajustes › Privacidad: desactivado por defecto, PIN de 4–8 cifras y huella o cara con `BiometricPrompt`, bloqueo al abrir o tras 0 s / 1 / 5 / 15 min, ocultar contenido en «apps recientes» y capturas (`FLAG_SECURE`), y «¿Olvidaste el PIN?» → borrar los datos del móvil y restaurar desde la copia (no hay servidor al que volver a entrar, así que hay que avisarlo con claridad antes de activarlo y recomendar tener una copia en Drive). Las notificaciones de avisos y los widgets no piden PIN. Es un bloqueo de pantalla, no cifra la base de datos local: decirlo en el manual.

- **Botón «Borrar» en el formulario de la efeméride** (pedido el 13-12; ver `PENDIENTES.md`): **encaja** (la Lite tiene efemérides con el mismo formulario). Comprobar primero si en la Lite también falta, y añadirlo abajo a la izquierda, a la altura de Cancelar y Guardar, solo al editar.

## Puesta al día con la completa (revisión del 13-12)

La rama `lite` lleva el código de la completa **2.6.1** más sus propias 1.0.1 y 1.0.2. **Todo lo hecho en la completa de la 2.6.2 a la 2.9.2, y lo que se apunte en `PENDIENTES.md`, está sin traer.** Cuando Google Play apruebe la Lite y Daniel lo diga, se hace de golpe con `git merge main` en `lite`. Lo de arriba («Pendiente para la próxima versión de la Lite») dice **qué** se trae; esta lista es lo que **no llega solo con el merge**:

1. **Migraciones 0042** (`interaction_attachments.personal_event_id`), **0043** (`reminders.other_contact_ids`) y **0044** (`calendar_accounts.import_urls`, sin uso en la Lite): la base del móvil se migra al abrir (`motor/db.ts`), pero hay que **regenerar la plantilla** y probar restaurando una copia de la 1.0.x. Comprobar también que **«Traer de Agendario Lite»** de la completa (`lib/liteImport.ts`) lee las columnas nuevas.
2. **Ficheros que `motor/` sustituye** (`liteImport`, `red`, `siteicon`, `photos`, `pdfkit`…): los cambios de `main` en sus originales no llegan; revisarlos a mano. Sobre todo las **fotos**: la completa guarda además el original (hasta 4096 px) y copia fotos entre contactos; la Lite las guarda en IndexedDB (`motor/photos.ts`), así que hay que adaptar «Descargar foto», «Foto de otro contacto» y la foto de la empresa por defecto.
3. **Android nativo propio de la Lite** (`Avisos.java`, `AvisosReceiver`, `AccionReceiver`, `liteAvisos.ts`): Hecho/Posponer/«Otro día…», avisos con varias personas (`otherContactIds`), felicitación de las 9:00 y los **widgets** (los datos salen de la base local, no de `/api/upcoming/widgets`): Próximas fechas y Efemérides en fichas 2×2, Favoritos, idea rápida y el ajuste sólido/cristal. Semáforo del regalo, como en la completa (`WidgetStore.state`): **verde** comprado o regalado, **rojo** ≤15 días sin comprar, **ámbar** ≤30 días sin comprar, **gris** falta más o no hay regalo previsto. Permisos nuevos en Play: ninguno previsto, comprobarlo.
4. **Copia de seguridad y «Pasar a Agendario»**: que incluyan los adjuntos de efemérides y las preferencias nuevas (felicitar, widgets, avisos); probar copiar, restaurar y pasar.
5. **Lo que trae la completa y la Lite no lleva** (quitarlo o dejarlo apagado): Proyectos y `projectId`, calendarios externos y «Traer eventos» (`calendarImport`), Todoist, «Sincronizar todo» (hasta que exista la sincronización con la agenda), calendario dicho en el texto de la cita, Ctrl/Cmd+Intro, buscador de la cabecera web, IA (descartada) y el widget «Regalo comprado» (descartado).
6. **Dependencias**: la completa ha ido subiendo (Hono 4.13.26, tar 8.1.8, TanStack Query, lucide-react…) y las versiones mayores siguen pendientes de probar. Al hacer el merge, revisar también `lite/package.json` y `npm audit` de la Lite (PGlite, `play-services-auth`).
7. **Después del merge**: subir `LITE_VERSION` y `lite/package.json` (1.1.0), CHANGELOG, rehacer las capturas del manual (`docs/manual-lite`, `VITE_CAPTURAS=1`) y de la web (`docs/web/lite/hacer.py`, cambiar `SUF`), repasar la ficha de Play y la política de privacidad si cambia algo, y volver a probar en plegables 1:1 y 4:3 (calidad adaptable, nivel 3) con las pantallas nuevas.

## Comentarios de la beta (para el informe a Google)

Al pedir el acceso a producción, Google pregunta por la prueba cerrada (cómo se reclutó a los testers, qué comentarios llegaron y qué se cambió). Aquí se van apuntando, con fecha, para redactar el informe sin tener que acordarse.

- **Cómo se reclutó**: lista de correos de Google de conocidos y compañeros (18 en la lista el 10-12), invitados por WhatsApp (estado del 10-12) y por correo con el enlace de Play. Canal «Prueba cerrada - Alpha», versión 1.0.2.
- **Fechas**: prueba publicada el 10-12-2026; 4 testers aceptados el 10-12 por la noche. **12 testers aceptados el 12-12-2026** (la noche del 11-12 eran 11; el tick del panel apareció el 12-12 por la mañana, al instalarla un par de personas más). Fin de los 14 días, contando con prudencia desde el 12-12: **26-12-2026**; el botón «Solicitar acceso a producción» se activará solo cuando Google lo dé por cumplido. En Play, la lista «Testers Lite» tiene 22 correos y Estadísticas marcaba 6 usuarios con la app descargada el 10-12 (los datos llegan con 1–2 días de retraso; Google no muestra quién es quién). Seguimiento en el Excel de Daniel.
- **Comentarios recibidos**:
  - 11-12: pedir que el **cumpleaños** esté en «Fechas importantes» y no en la ficha → apuntado arriba.
  - 11-12: **widgets** (lo primero que piden) → apuntado arriba con la propuesta de dos widgets y semáforo.
  - 11-12: **notificación de felicitación** a las 9:00 con llamar/WhatsApp/correo y «Recordármelo» (sin envío automático) → apuntado arriba como mejora propuesta.
  - Apuntado el 25-12 (sugerencias recibidas durante la prueba): **ficha más cómoda en móviles estrechos** y arreglo de la **✕ del buscador**; **avisos**: Hecho, posponer el tiempo que se quiera, reabrir, ver los hechos y avisos con varias personas; **PIN y huella**.
  - Balance al 25-12: unas 12 personas la usan con más o menos asiduidad; nadie ha informado de errores, cuelgues ni pérdida de datos.
- **Cambios hechos por los comentarios** (versión 1.1.0, 25-12): cumpleaños en «Fechas importantes»; notificación de felicitación a las 9:00; avisos (Hecho, Posponer «Dentro de…», Hechos, Reabrir, varias personas); PIN y huella; ficha en móviles estrechos y ✕ del buscador. **Pendientes**: los widgets.

## Envío a Google Play (preparado el 08-12-2026)

- Paquete de Play: `bundleRelease -Pplay` (sin `USE_EXACT_ALARM`; versionCode = el de la APK + 1). Lo compila `.github/workflows/lite-play.yml` al cambiar `lite/play.txt` y queda como artefacto `Agendario-lite-play` (30 días). **No toca la APK de la web.**
- En `docs/google-play/`: textos, imágenes (`hacer.py`, tras las capturas del manual) y la guía en PDF (`guia.py`).
- Antes de subir el primer paquete: poner la clave propia en la firma de apps de Play (SHA-1 `07:84:8D:…:53:FF`).
- Prueba cerrada: 12 probadores o más, 14 días seguidos; luego, solicitar producción.
- La corrección de las dos columnas (solo desde 720 px) va en el paquete de Play; la APK de la web la recibirá en su próxima versión.
- Antes de abril de 2027: capturas de plegable (ver arriba).

## Versión 1.0.1 (09-12-2026)

- **Buscador de direcciones y chincheta**: no funcionaban en la app (el WebView bloquea las peticiones a otras webs). `routes/geo.ts` usa ahora la red de Android (`motor/red.ts`, que añade `json()` y un `body` con `cancel`).
- **Copia con caja fuerte**: la ventana «haciendo la copia» lleva una muñequita guardando un sobre en una caja fuerte (SVG con CSS, sin movimiento si el móvil reduce animaciones).
- **Agenda vacía**: aviso «Esto está muy vacío» con guía para exportar un .vcf desde Contactos e importarlo (`LiteAgendaVacia.tsx`). **Sin permiso de contactos**; el permiso llegará con la sincronización.
- Ficha en plegable/tablet en vertical (dos columnas solo desde 720 px).
- Salen a la vez la APK de la web (GitHub, `lite-apk.yml`) y el paquete de Play (`lite-play.yml`, versionCode 1000002).

## Versión 1.0.2 (09-12-2026)

- Si el buscador de direcciones (Photon) no responde, sale una ventana con icono de error: «Hay un error en el servicio de búsqueda… vuelve en unos minutos o búscala en el mapa» (`SearchErrorDialog.tsx`; `Modal` con `high` para ir por encima del mapa). Solo con el error 424 del servidor; sin conexión sigue el aviso pequeño. Decidido **no** añadir buscador de respaldo (Daniel, 09-12): Photon falló ese día (conecta pero no contesta).
- El aviso de agenda vacía recalca: «Tus datos son tuyos: Agendario Lite solo los guarda en tu móvil».
- Probado por Daniel: mapa en la ficha con chincheta y «Sí, guíame».

- **Hecho en la completa 2.9.0 (12-12), para reutilizar en la Lite cuando Google la apruebe y Daniel lo diga**: **avisos con varias personas** (campo `otherContactIds` con `ContactMultiPicker`; en la Lite, mismo cambio en la tabla de avisos), **efemérides con galería y botón «Editar» directo**, **cumpleaños dentro de «Fechas importantes»**, **widgets de Android** (`WidgetStore.java`/`Widgets.java`: próximas fechas con semáforo, regalo comprado con foto y enlace, favoritos e idea rápida; en la Lite los datos saldrían de la base local en vez de `/api/upcoming/widgets`) y **felicitación del día a las 9:00** (`Felicitacion.java`, botones según la app de mensajería, «Más tarde» 3 h). **No aplica a la Lite**: traer eventos de calendarios externos (no tiene calendarios) ni el origen de direcciones del buscador si no usa Photon.
- **Tanda del 12-12 (noche)**: **«Todas las citas» con la Lista a la izquierda y abierta por defecto, y el Calendario a la derecha**: encaja si la Lite tiene la ventana «Ver más» de citas (mismo cambio que en la completa, `PENDIENTES.md`). Sin hacer hasta que Google Play apruebe la Lite y Daniel lo diga.
- **Checklist 2.9.1 (12-12, noche)**: **widget Próximas fechas con la letra algo mayor siempre**: encaja (widgets de la Lite). **Calendario en «Escribe la cita»**, **Ctrl+Intro solo en ese cuadro** y **quitar el buscador de la cabecera**: no aplican (sin calendarios externos, sin teclado y sin cabecera web). Sin hacer hasta que Google Play apruebe la Lite y Daniel lo diga.
- **Fechas importantes de la ficha ordenadas de la más próxima a la más lejana, desde hoy** (pedido el 12-12, noche, para la completa): **encaja** en la Lite, mismo cambio en la lista de fechas importantes de la ficha. Sin hacer hasta que Google Play apruebe la Lite y Daniel lo diga.
- **Widgets en fichas de 2×2: Próximas fechas y Efemérides** (pedido el 13-12 para la completa; maqueta: https://claude.ai/artifact/59UD4JNYqYCvmnhXSY2BeK): **encaja**, se tendrá en cuenta al hacer los widgets de la Lite. Próximas fechas con la **foto del contacto**, cuánto falta, día, nombre, tipo de fecha y semáforo; **ancho 2 = una columna, 4 = dos; altura de 2 en 2**; orden de la más próxima a la más lejana desde hoy. Efemérides con la foto de la efeméride a toda la ficha, los años que se cumplen y lo que falta. Los datos saldrían de la base local (foto reducida en las preferencias nativas, como en los demás widgets). **Aspecto sólido o cristal, a elegir por el usuario** (decidido el 13-12 para la completa): pantalla de ajuste al poner el widget (Fondo Sólido/Cristal y, con cristal, Transparencia Suave/Media/Intensa), **que también se abre desde el menú de pulsación larga del widget ya puesto** (`android:widgetFeatures="reconfigurable"`, Android 9+; depende del lanzador); en Android el cristal es translúcido, sin desenfoque. En el de **Efemérides**, el usuario elige además si **ve la imagen o no**. Sin hacer hasta que Google Play apruebe la Lite y Daniel lo diga.

- **Widgets de fechas, retoques del 13-12 (pedidos para la completa)**: **encajan todos** en los widgets de la Lite. (1) Próximas fechas con la **foto del contacto de fondo** si la tiene (como las fichas de Efemérides); (2) **letra más grande** en Próximas fechas y Efemérides; (3) **con menos de 3 celdas de ancho, un solo evento** (una ficha grande; desde 3 celdas, rejilla); (4) **modo lista** (Fichas / Lista) en la pantalla de ajuste de cada widget, por `appWidgetId`. Los datos saldrían de la base local (foto reducida en preferencias nativas). Sin hacer hasta que Google Play apruebe la Lite y Daniel lo diga.
- **Aclaraciones del 13-12 a los widgets de fechas y comprobaciones de la 2.10.0 (para la Lite)**: por debajo de 3 celdas de ancho, **una ficha grande con un solo evento por fila; si el widget es alto (3 filas o más), varias fichas una encima de otra**; el **modo lista** (Fichas / Lista) vale para **Próximas fechas y Efemérides**. Además encajan en la Lite: **botones con efecto cristal en las ventanas de editar y ver una efeméride** y un **mensaje claro de «contraseña incorrecta»** al restaurar una copia cifrada. Sin hacer hasta que Google Play apruebe la Lite y Daniel lo diga.
- **Calendarios de Google: reconectar sin borrar, rótulo del botón y elegir qué calendarios aparecen** (pedido el 13-12 para la completa): **no aplica a la Lite**, que no tiene calendarios externos (solo el calendario de fechas propio). Nada que hacer.
- **Vista de calendario con todos los calendarios (pedida el 15-12 para la completa)**: la versión completa leerá los calendarios de Fastmail/Google por servidor y los superpondrá con sus colores en Citas. **En la Lite no encaja tal cual** (no tiene servidor ni calendarios externos). **Si más adelante se quiere**, la vía más sencilla en Android no sería Google con OAuth (los permisos de calendario de Google son «sensibles» y exigen verificación), sino **leer el calendario del propio móvil** (`CalendarContract`, permiso `READ_CALENDAR`): trae todas las cuentas que el móvil ya sincroniza (Google, Fastmail con DAVx5, Outlook) con sus colores, sin iniciar sesión ni servidor. Comprobar antes la política de permisos de Google Play vigente. Sin hacer hasta que Google Play apruebe la Lite y Daniel lo diga.

- **Pedido el 16-12 (de la completa; para la Lite cuando Google la apruebe y Daniel lo diga)**: **llamar directo desde la app** (permiso `CALL_PHONE`, solo app) y **escribir el mensaje dentro de la app** y enviarlo por WhatsApp (se abre el chat con el texto puesto) o por la app de correo, preguntando al volver «¿Lo enviaste?» y guardando un apunte con el texto en la línea de tiempo del contacto. No depende del servidor, encaja. **No aplica a la Lite**: compartir contactos entre usuarios (la Lite es de un solo usuario) y los widgets de calendario (no lee calendarios externos hasta que conecte con Google).
- **Asistente de permisos en la primera instalación (pedido el 16-12 para la completa)**: **encaja** en la Lite. Un paso más del asistente inicial, solo en la app: «Ahora vamos a pedirte algunos permisos»; antes de cada ventana de Android, una ventana propia que explica **para qué sirve el permiso y qué pasa si no se da** (notificaciones, alarmas exactas, registro de llamadas y estado del teléfono, mostrar sobre otras apps, llamar directamente, ubicación si se usa, batería sin restricción). «Dar permiso» / «Ahora no», y estado de cada permiso en Ajustes para pedirlo después. Sin cambios hasta que Google Play apruebe la Lite y Daniel lo diga.
- **Elegir SIM al llamar (pedido el 16-12 para la completa)**: **encaja** en la Lite si marca directamente. Con más de una SIM/eSIM activa, ventana previa con la lista de SIM para elegir con cuál se llama (`SubscriptionManager` + `EXTRA_PHONE_ACCOUNT_HANDLE`); con una sola, marca sin preguntar. **Decidido el 16-12:** la ventana sale siempre con más de una SIM y deja marcada la última usada con ese contacto (sin usarla sola); si ya no existe, se pregunta como la primera vez. Sin cambios hasta que Google Play apruebe la Lite y Daniel lo diga.
- **MCP para hablar con Agendario (idea del 16-12 para la completa, versión mayor)**: **no aplica** a la Lite: necesita un servidor propio al que conectar la IA con un token, y la Lite no tiene servidor. Si algún día se quisiera algo parecido en la Lite, sería otro diseño (p. ej. exportar un informe de llamadas en PDF, que sí podría encajar). Android Auto: cerrado, tampoco se promociona en la Lite.
- **Pedido el 24-12 (de la completa; para la Lite cuando Google la apruebe y Daniel lo diga)**: **Fechas › Citas como la línea de tiempo**: al entrar, en hoy; abajo las futuras y subiendo las pasadas. **Encaja**: la Lite tiene citas.
- Pedido el 24-12: diseño de cita «carril de horas» (hora a la izquierda, notas previas destacadas en futuras, resultado en pasadas, adjuntos, sin etiquetas) y el mismo en la bitácora al abrir un proyecto. Encaja: la Lite tiene citas; lo de proyectos, cuando la Lite tenga proyectos. En el proyecto, icono del tipo (cita, llamada, mensaje, reunión, nota) bajo la hora.

- **Pulgar en las citas pasadas sin resultado** (pedido el 24-12 para Agendario; **encaja en la Lite**, que tiene citas con resultado y es todo local): pulgar arriba, neutro o pulgar abajo con un toque, en el sitio de «Falta anotar el resultado». No se hace hasta que Google Play apruebe y Daniel lo diga.
- **Fechas › Citas sin el letrero «Citas»** (pedido el 24-12 para Agendario; **encaja en la Lite**): el menú superior ya dice dónde se está. Lo de subir los botones junto a las pestañas es solo de la web y no aplica. No se hace hasta que Google Play apruebe y Daniel lo diga.
- **Quitar el botón «Cita rápida»** (pedido el 24-12 para Agendario): si la Lite lo tiene al ponerla al día, quitarlo también; «Nueva cita» hace lo mismo. No se hace hasta que Google Play apruebe y Daniel lo diga.

- (24-12, de la versión completa) Si la Lite incorpora citas o el pulgar: botones Hoy y Nueva cita en la cabecera (en el móvil solo iconos), pulgares pequeños y alineados con el título. No aplica mientras no tenga citas.

## Versión 1.1.0 (25-12-2026)

- Todo lo de «Cambios hechos por los comentarios». Traído de la completa a mano (sin fusionar `main`): migraciones **0042 y 0043** (las dos; drizzle solo aplica las de `when` posterior a la última), `lock.ts`, `LockScreen`, `PrivacySettings`, avisos y fechas de la ficha.
- El PIN en la Lite **no tiene salida de emergencia** (no hay cuenta): olvidado = borrar datos de la app y restaurar una copia. No cifra los datos.
- La felicitación la programa `Avisos.java` (canal «felicitar», «Más tarde» 3 h); teléfono, correo y chat los manda `lib/liteAvisos.ts`. Sin probar en móvil real: felicitación, «Otro día…» y huella.
- Probado en el navegador: actualizar desde la 1.0.2 con datos, avisos, posponer, PIN y huella imitada; compila la APK de depuración.
- `docs/web/lite-landing.html` está retocada a mano desde hace varias versiones: **no ejecutar `docs/web/lite/hacer.py`** sin pasarle antes esos cambios, o se pierden.

## Información en los mensajes de error (apuntado el 25-12-2026)
Como en la completa: junto a los mensajes de error, una (i) en un círculo que explique qué es y cómo solucionarlo. En la Lite no hay sesión ni servidor, así que aplica a los errores propios (copia en Drive, permisos, importar…).

## Apuntado el 26-12 (completa y Lite)

- **Ficha › Regalos: pestañas en una línea** (botones más pequeños para que «Gustos» no salte de fila). Aplica: mismo código.
- **Distribución de la ficha a medida** (confirmada): secciones debajo de Direcciones, asa en cada una, siempre por contacto; en el móvil solo el orden y restablecer. Aplica.
- **Ficha: pestaña «Redes y webs» en lugar de «Otros»** y sin el recuadro de abajo; el apodo, bajo el nombre. Aplica.
- **Gustos: color favorito y tallas** (de qué prenda y qué talla). Aplica.

## Estado (26-12, 17:30)

- **Solicitud de acceso a producción enviada a Google el 26-12** (11:28); esperando respuesta. Nada de la Lite se toca hasta que la aprueben y Daniel lo diga.

## Apuntado el 28-12 (completa y Lite)

- **Ficha › Teléfonos y Emails: «Llamar» y «Correo» en cada dato en lugar de «Borrar»**; borrar pasa a la ventana del lápiz (con confirmación). Correos largos en dos líneas. Aplica: mismo código.

- **(28-12) «Enviar a una etiqueta» por WhatsApp** (uno a uno, con el texto puesto). Aplica: no necesita servidor.

## Lista de pendientes tras publicar la 2.0 (29-12; la que vale)

- **Sincronización con la agenda del móvil** (2.1).
- **Contactos privados** (más adelante).
- **Listas de deseos con «buzón» en la nube** (más adelante).
- **Widgets de calendario**.
- **Textos anticuados en la app**: `DirectCallSetting.tsx` remite a «Ajustes › Cuenta › Permisos de la app» (en la Lite es Ajustes › Contactos); `LiteCopias.tsx` («Pasar a Agendario») dice «Ajustes › Sincronización › Traer de Agendario Lite» (ahora es Ajustes › Datos). Al arreglar el segundo, quitar el retoque de la captura «pasar» en `docs/manual-lite/guiones/capturas.py`.
