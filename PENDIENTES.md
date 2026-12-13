# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

*(La 2.10.0 recoge todo lo apuntado el 13-12: widgets en fichas, Efemérides, sólido/cristal, exportar mis datos, ajustes por función, posponer «dentro de…», PIN y huella, borrar efeméride y fechas por cercanía. Antes, la 2.9.2 recogió los retoques del checklist de la 2.9.1: Lista primero en «Ver más», calendario en «Escribe la cita», Ctrl+Intro solo ahí, fuera el buscador de la cabecera web y letra mayor en el widget. Antes, la 2.9.1 recogió todo lo apuntado el 12-12: calendario elegido más claro en la cita, Intro cierra la selección, Ctrl/Cmd+Intro, lápiz de efemérides arriba, «Felicitar» en cada fecha importante, widgets de Favoritos y Próximas fechas a medida, fuera el de Regalo comprado y buscador en la cabecera web.)*

- **Enlaces de Google Maps de la app sin coordenadas** (arreglado en código el 13-12, sale en la 2.10.1): el enlace corto de la app (`maps.app.goo.gl/…`) redirige a `google.com/maps/place/<dirección>/data=!4m2!3m1!1s0x…` (solo el nombre y un identificador, sin `@lat,lon` ni `!3d!4d`) y el buscador no encontraba «C. Quitapenas, 121, Málaga-Este, 29017 Málaga». `routes/geo.ts` (`/geo/from-link`): `coordsFromPage` lee la página del lugar buscando las coordenadas y `placeQueries` prueba varias búsquedas (vía desabreviada «C.»→«Calle», sin barrio ni código postal, y el texto tal cual). Falta comprobarlo con el enlace real de Daniel (`https://maps.app.goo.gl/gQfhJPazHtu35atf7`) en su servidor.
- **Gmail: reconectar una cuenta cuyo permiso Google ha retirado** (apuntado el 13-12, a hacer en la 2.10.1): hoy una cuenta con `invalid_grant` sigue mostrándose «✓ Conectada» (en `lib/gmail.ts` `connected = !!a.refreshToken`, y el token retirado sigue guardado), así que `GmailSettings.tsx` no pinta el botón «Volver a conectar» (solo sale con `!a.connected`) y solo se ve el error rojo «Google ha retirado el permiso…» en la cuenta y en Fotos. Hacer: (1) el servidor marca la cuenta con `needsReconnect` al recibir `invalid_grant` (en `accessToken` y donde falle el token; se limpia al reconectar) y `GmailAccountStatus` lo devuelve; (2) la web, con `needsReconnect` o con un `lastError`/`photosError` de permiso, muestra un aviso ámbar «Google ha retirado el permiso» y el botón grande **«Volver a conectar»** (no depende de `connected`); (3) además, un botón fijo **«Revisar conexión»** en cada cuenta (comprueba el token al momento y dice si funciona o si hay que reconectar); (4) en la app sigue el aviso de hacerlo desde la web. Causa probable de que fallen las dos a la vez: la app de Google sigue en «Pruebas» (los permisos caducan a los 7 días); hay que pasarla a «En producción» en la pantalla de consentimiento de Google Cloud (se explicará en el texto de ayuda). Truco mientras tanto: «+ Añadir otra cuenta de Google» y elegir la misma dirección reutiliza la cuenta. **Lite: no aplica** (no hay sincronización con Gmail).
- **Widgets de fechas, retoques del 13-12 (tras verlos en el móvil)**: (1) **Próximas fechas con la foto del contacto de fondo**, como las fichas de Efemérides, cuando la tiene (texto en blanco sobre degradado inferior; sin foto, la ficha lisa de ahora con el círculo de iniciales o solo el texto). Hace falta mandar `hasPhoto` en cada `next` de `/api/upcoming/widgets` y precargar la foto grande (como `efemPhoto`/`prefetchEfem`, o con `ContactPhotos`). (2) **Letra más grande en los dos widgets** (Próximas fechas y Efemérides): subir nombre y subtexto en las fichas y ajustar el cálculo de tamaño según el hueco. (3) **Ancho mínimo de 3 celdas para la rejilla**: por debajo de 3 celdas de ancho, el widget enseña **un solo evento** (una ficha que llena el widget, la más próxima), con la letra grande; desde 3 celdas, la rejilla de ahora (`grid(w,h)` en `Widgets.java`: hoy 2 columnas desde 200 dp; ajustar el umbral a 3 celdas ≈ 250 dp y confirmar con Daniel si «solo un evento» es una ficha en total o una columna). (4) **Modo lista**: en la pantalla de ajustes del widget (`WidgetConfigActivity`, también al reconfigurar) una opción **Fichas / Lista** por widget; Lista = filas compactas (foto pequeña redonda, nombre, tipo y cuánto falta, semáforo) como la versión anterior de la 2.9.x, tantas filas como quepan; se guarda en prefs por `appWidgetId` (`wmode_`, borrado en `onDeleted`). Vale para Próximas fechas y, si encaja, Efemérides. **Lite: encaja** (anotado en `LITE.md`).
- **Citas en lenguaje natural**: pendiente de pulir con el uso: frases que el lector no entienda (tabla en `scripts/probar-citas.mts`; al añadir una frase nueva, añadirla allí).

## Cosas para más adelante

- **Cita rápida en el menú desplegable de la app**: hoy está en Fechas → Citas; cuando haya menú desplegable, moverla allí (`AppointmentDialog quick`).
- **Purgar datos antiguos** (idea del 10-12): opción en Ajustes para limpiar avisos hechos, registro de llamadas e historial de contactos, a mano y quizá automática. Avisar antes y valorar copia previa. Aplicaría también a la Lite.
- **Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7**: versiones mayores; probarlas aparte.
- **(En suspenso) Outlook / Microsoft 365** cuando llegue la cuenta de empresa (Microsoft Graph, Agendario → Outlook, código de dispositivo, app en Entra). Cuando la oficina pase a Outlook (principios de 2027): añadir la Gmail normal en el nuevo Outlook.
- **Revisión de seguridad cada dos meses**: tarea programada el día 8 de los meses pares (primera, 08-02-2027); solo informa.
- **Importar desde la Lite**: si la Lite añade proyectos o etiquetas de dato, comprobar que la importación los trae.

## Pendiente de la Lite

Todo en `LITE.md` (rama `lite`), parado hasta que Google Play apruebe la producción y Daniel lo diga (cumpleaños en Fechas importantes, widgets, felicitación, galería en efemérides, avisos con varias personas, sincronizar los contactos del móvil…). **Ko-fi: nunca en la landing de la Lite.**

## Decisiones tomadas el 12-12

- **IA opcional para entender la cita: descartada** (ni clave de API propia ni modelo local tipo Ollama). El lector de citas sigue siendo el normal (`leerCita`); solo se pule con frases nuevas en `scripts/probar-citas.mts`. Tampoco aplica a la Lite.

## Decisiones tomadas el 09-12

- **F-Droid descartado** (ni oficial ni repositorio propio por ahora).
- **iOS**: se sigue como en `LITE.md` (idea lejana, solo con la Lite estable). **Actualizado el 10-12**: ya hay meta en Ko-fi (150 €) para costear la cuenta de Apple Developer y hacer la **Lite** para iPhone, solo si se llega; la versión completa no irá a ninguna tienda.
- **Donaciones**: ni botón ni enlace en la Lite ni en iOS (Apple también rechaza a menudo los enlaces a Ko-fi). *Matizado el 10-12: la landing de la Lite sí llevaría la sección del café, pero no se publica hasta tener producción en Google Play.*

## Comprobaciones

Todo lo de la 2.9.x dado por comprobado por Daniel (12-12). De la 2.10.0 queda por comprobar lo del PDF `agendario-2.10.0-comprobaciones.pdf`; además: capturas de Ajustes del manual sin rehacer.
