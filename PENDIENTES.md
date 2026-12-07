# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

La 2.4.2 ya está entregada (falta comprobarla en el PDF); todo lo de esta lista está **sin hacer**.

- **Landings (hechas el 07-12, falta guardarlas en el repositorio)**: Regalario ampliada («regalos + diario»), 65 capturas nuevas `-v242` y, en la de Agendario, `suffix: "-v242"` (con `suffixFor: {}`) y los dos textos del iPhone sin «instalar como app» (la PWA ya no existe). Los cambios de `docs/web/` y el guion nuevo `docs/web/capturas.py` + `capturas.sh` van en el zip de la próxima versión.
- **Avisos y citas puntuales en el móvil** (un aviso llegó 4 min tarde, al abrir la app): el manifiesto solo declara `SCHEDULE_EXACT_ALARM`, que en Android 14+ viene denegado y la app nunca lo pide, así que `ReminderStore.schedule` cae en `setAndAllowWhileIdle` (inexacta). Añadir `USE_EXACT_ALARM` y dejar `SCHEDULE_EXACT_ALARM` con `android:maxSdkVersion="32"` (vale también para `AppBadges`). Comprobar que, tras actualizar, las alarmas ya guardadas se reprograman, y probar un aviso con la app cerrada y el móvil en reposo. Si algún día la versión completa va a Google Play, ese permiso solo se admite en apps de calendario o alarma. **Confirmado por Daniel el 07-12**: activando «Alarmas y recordatorios» a mano ya funciona; quiere que el permiso se resuelva solo. De respaldo, si `canScheduleExactAlarms()` es falso, que la app lo pida ella (aviso con botón que abre `ACTION_REQUEST_SCHEDULE_EXACT_ALARM`).
- **Modo Colorido: «Compartir» con el icono de los 3 puntos** en azul claro (`#0ea5e9`, ya en `COLORS`) en vez de 📤: quitar `share` de `ICON_EMOJI` (`components/Icon.tsx`) y revisar que no quede ningún 📤 de «compartir» pintado como emoji (`Emo`/`EmoText` y textos sueltos). 📤 se queda solo para «subir».
- **Citas: aviso con tiempo personalizado** (p. ej. 45 minutos): en «Avisarme», añadir «Personalizado…» con un número y la unidad (minutos, horas o días; máximo 30 días). Solo es cambio en la web/app (`components/Appointments.tsx`): el servidor ya admite cualquier número de minutos. De paso: `appointmentReminderLabel` (shared) debe escribir bien los valores no redondos (90 → «1 hora y 30 minutos antes», no «1.5 horas») y el desplegable debe mostrar los valores que no estén en la lista (p. ej. traídos del calendario).
- **Tabla de emoji del modo Colorido**: Daniel pidió verla (está en `ICON_EMOJI`, `components/Icon.tsx`). Enseñada el 07-12-2026; cambiar solo lo que él diga.

## Proyectos (decidido con Daniel el 07-12-2026)

Bitácora personal de seguimiento (migración, enlace, informática, RRHH…): una base de datos de proyectos a la que enlazar las citas y llamadas que ya existen. Va dentro de Agendario (sin app ni servidor aparte), propuesta como 2.5.0.

- **Proyecto**: nombre, descripción corta, abierto o cerrado y **participantes** (contactos). Una persona puede estar en varios.
- **Entrada en el menú** (no se toca la barra inferior).
- **Listado** con buscador y, dentro de cada proyecto, la **bitácora** por fecha (citas, llamadas y notas).
- **Notas sueltas** del proyecto, sin llamada, cita ni persona.
- **Enlazar** desde las notas de una llamada (también la pantalla de al colgar) y desde la cita (notas finales). **Un solo proyecto** por llamada o cita, opcional.
- **Desplegable**: primero los proyectos en los que está esa persona, y se puede elegir cualquier otro.
- **Si se elige un proyecto en el que la persona no está**, preguntar: «¿Añadirla al proyecto?» o «Es puntual» (se enlaza la llamada o cita, pero no pasa a ser participante).
- **Pendientes**: crear un aviso desde el proyecto (va a Todoist si está conectado).
- **Exportar a PDF** (en el servidor ya está `pdfkit`).
- No olvidar: tablas nuevas en las copias de seguridad, participantes al combinar duplicados, manual y capturas.
- **Fuera por ahora**: Outlook, correos, subapartados y fases.

## Para el próximo PDF de comprobaciones

El PDF de la 2.4.2 incluye lo nuevo y lo de abajo; lo que Daniel no confirme se mantiene en la siguiente lista, con casillas ☐.

- **De la 2.4.1, 2.4.0 y 2.3.2**: ver el PDF de comprobaciones de la 2.4.1 (lo no confirmado pasa a la siguiente lista).
- **De la 2.3.1 (pendiente)**: «Ubicar en el mapa» en la app (se ve el mapa; «Estoy aquí» pide permiso y centra). Las otras pruebas de «Mapa y direcciones» ya están confirmadas.
- **De la 2.4.2**: ya confirmado por Daniel (foto en las notificaciones, píldora y mensaje «Sin conexión»). La edición sin conexión se da por cerrada: no volver a ponerla en la lista.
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
