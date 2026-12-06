# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión (será la **2.3.0**: todo lo de abajo + Gmail Calendar; Daniel decide no sacar una 2.2.2)

- **Flechas de las bandas (sigue fallando en la 2.2.1)**: el problema real es que el texto de las etiquetas sobresale un poco por los lados del recuadro de la banda (Contactos, y revisar Regalos y Fechas). Hay que contener el texto dentro de la píldora (recortar el desplazamiento al canto de la banda) y **centrar las flechas dentro de su píldora** (quitar el desplazamiento manual `margin-top:-3px` del glifo y centrar bien). Comprobar en claro y oscuro, web y app.
- **Botón «Adjuntar» con aspecto cristal** (nota de Daniel en el PDF de la 2.2.1): hoy usa `btn-ghost`; pasarlo a `glass glass-btn gb`, también en oscuro.
- **Lista de Contactos en la web: efecto al pasar el ratón** (captura de Daniel): hoy, al pasar por un contacto solo se marca la parte central de la fila y ni la casilla de selección ni los botones de la derecha (historial, mapa, favorito) cambian de color. Quitar ese cambio de color por zonas y hacer que **toda la fila se «levante»** (pequeño efecto de elevación: sombra y leve desplazamiento) al pasar el ratón. Si el contacto está **seleccionado/marcado**, que **toda la fila** cambie un poco de color (casilla y botones incluidos). Solo web (con ratón); claro y oscuro.
- Ideas ya comentadas para citas/calendario: **Gmail y Outlook directos** como cuentas de calendario (hoy solo CalDAV), **repetición** de citas (no pedida), y el **calendario de Outlook** cuando la oficina pase a Outlook (2027).
- **2.3.0 · Gmail Calendar** (ver sección de abajo): al añadir cuenta de calendario, **sugerir reutilizar** las cuentas de Gmail ya enlazadas (igual que con Fastmail). El **cuadro de selección de cuenta** lleva el estilo cristal.
- **2.3.0 · Revisión Glass completa**: repasar todos los cuadros, diálogos, menús, desplegables y botones de la app y la web y dejarlos con el estilo cristal. Hacerlo con las variables del tema (`var(--color-indigo-*)`, que cada tema de color sustituye) y **comprobar todos los temas de color**, en claro y oscuro: en `glass.css` hay sombras con el índigo fijo (`rgb(79 70 229 / …)`, p. ej. el relieve de botones) que no siguen al tema y hay que pasarlas a variables.


## Versión aparte (2.3.0): Gmail como calendario de las citas (acordado el 6-12-2026)

Añadir **Google Calendar** como destino de las citas, además de CalDAV: usar las cuentas de Gmail que ya están en Sincronización, ampliando el permiso de la app de Google con Calendar (comprobar si exige verificación). Mismo funcionamiento que Fastmail: se elige calendario al crear la cita; el evento lleva título, hora, lugar y personas en la descripción (sin invitaciones). Cerrar los detalles con Daniel antes de hacerlo. El calendario de Outlook sigue en suspenso hasta 2027.

## Para el próximo PDF de comprobaciones

El PDF de la 2.2.1 incluye lo nuevo y lo de abajo; lo que Daniel no confirme se mantiene en la siguiente lista, con casillas ☐.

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
