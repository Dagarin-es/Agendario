# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

- **Ficha: «Historial», «Portada» y «Borrar» alineados con los botones de acción** (falló la comprobación de la 2.1.0; Daniel dejó captura, 6 dic). La fila debe tener el mismo ancho que la de Llamar / WhatsApp / Correo / Compartir: «Historial» y «Portada» pegados a la izquierda (con el borde de «Llamar») y «Borrar» a la derecha, con el borde derecho de «Compartir», no al final de la pantalla (pantalla ancha/web).
- **Ficha · transición de la cabecera, solo web: nada de animación.** En la web no debe haber ninguna animación al desplazar: **dejar el nombre grande** (hay sitio) sin cápsula que lo sustituya. La transición continua foto/nombre → cápsula se mantiene solo en el móvil/app (Daniel no comentó fallo ahí; confirmar al probar).
- **Contactos (app): la fila de etiquetas debe ser una copia exacta de la banda de pestañas de Regalos (diseño y tamaño)** (falló la comprobación de la 2.1.0). Hoy son píldoras sueltas, más grandes y con reborde de color cada una. Regalos tiene una sola cápsula de cristal (`m3-subtabs-wrap banda-fija`), pestañas más pequeñas y sin reborde individual (solo la activa rellena), pegada a la cabecera. Reutilizar `.m3-subtabs`/`.m3-subtab`; el punto de color de cada etiqueta queda como pequeño indicador. Claro y oscuro.
- **Flechas de las pestañas (Regalos, Fechas, etiquetas de Contactos): una sola flecha, pequeña y discreta** (falló la comprobación de la 2.1.0). Hoy es un círculo grande con degradado (`.subtabs-more`, `glass.css` ~136-150) que tapa la pestaña «Regalar». Dejar una flecha de ~28 px en el lateral donde haya pestañas ocultas: píldora de cristal fina, icono de trazo fino, sin degradado grande ni sombra, sin tapar texto; si hay ocultas por ambos lados, una a cada lado.
- **Web · modo oscuro: el emoji del genio 🧞 casi no se ve** (pestaña «Deseos», tarjetas de deseos sin foto en `Wishes.tsx` ~línea 68 y título «🧞 Mis deseos»). Es azul/morado oscuro sobre cristal oscuro: darle en oscuro un halo o círculo claro semitransparente solo a ese icono. Comprobar en claro y oscuro.
- **Tarjetas de regalo: colores de la franja izquierda (aclarado por Daniel, 6 dic).** Hoy: ámbar (idea), verde (regalado), fucsia (recibido). Cambiar a: **Ideas sin asignar a nadie → naranja; Ideas asignadas a un contacto → verde; Regalados → azul (índigo); Recibidos → se queda como está (fucsia).** La franja sale de `data-st` en `.gcard` (`regalos.css`) y `IdeaCard` (`components/Gifts.tsx`); la distinción asignada/sin asignar usa `idea.contactId`. El verde que antes era de «regalado» pasa a ser el de «asignada», así que revisar también el color del botón activo del selector (`.gseg`, `data-k`) para que no se confundan. Claro y oscuro, en la pestaña Regalos y en la ficha del contacto.

## Versión aparte (2.2.0): citas, calendario y avisos (acordado el 6-12-2026)

Se hará en una versión separada, **cerrando antes los detalles con Daniel**. Temas acordados:

- **Citas con historial en la ficha**: varias personas por cita (varios contactos) y lugar.
- **Envío de las citas al calendario desde el servidor**: primero **Fastmail** (CalDAV) y después Outlook cuando llegue la cuenta de empresa (2027).
- **Avisos** relacionados con las citas (notificaciones, Android Auto, Todoist).
- **Quitar la PWA** (dejar web + app Android), a concretar.

## Para el próximo PDF de comprobaciones

El PDF de la 2.1.0 se revisó el 6-12-2026: lo confirmado se retira; lo que falló está arriba, en «Para la próxima versión», y se volverá a comprobar. Lo que Daniel no confirme se mantiene en la siguiente lista, con casillas ☐.

- **De la 2.1.0 (a repetir)**: alineación de Historial/Portada/Borrar, cabecera de la ficha en la web, etiquetas de Contactos como Regalos, flechas discretas de las pestañas y emoji del genio en oscuro.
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
