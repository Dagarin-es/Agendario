# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

La 2.5.0 está entregada. Apuntado el 08-12 (avisos de regalos por comprar, `AppBadges`):

- **Fallo: avisa fuera de plazo** (saltó a 9 días). `refreshGifts` toma el plazo por tramo (`d <= 15` → 15), así que un plazo no enviado salta cualquier día del tramo (p. ej. nada más instalar). Debe avisar solo a **30, 15 y 7 días**, con como mucho 1 día de margen si el móvil no pudo a su hora.
- **Poder configurarlo en la app**: activar o desactivar y elegir cuáles de 30, 15 y 7. Hoy solo se puede apagar el canal desde los ajustes de Android. **El de «cumpleaños esta semana sin regalo» (0 a 6 días, a diario) se mantiene, pero con un botón en la notificación para que no avise más** (decidido por Daniel el 08-12, 16:27; hacerlo igual que en Lite).
- **Foto del contacto en la notificación** (o iniciales), como en avisos y citas (`ContactPhotos`); con varias personas, una notificación por persona. Revisar lo mismo en la de cumpleaños de la semana.
- **Fallo: el .vcf exportado pierde la jerarquía de etiquetas** (detectado el 08-12 al pasar contactos a la Lite). `lib/export.ts` escribe solo el nombre en `CATEGORIES`; debe escribir la ruta («Personales › Plana») y la importación entenderla. Ya está hecho en la rama `lite` (`tagPaths`/`ensureTagPath` en `lib/tags.ts`, `export.ts`, `import.ts`, `dav.ts`): traer solo esos cuatro ficheros.
- **La ficha en PDF debe incluir la portada** si el contacto la tiene (pedido el 08-12; también en Lite). Va con la casilla de la foto («Foto y portada»). Ya está hecho en la rama `lite`: traer `lib/share.ts`, el cambio de `routes/contacts.ts` (ruta `share`) y el de `shareGroups` en `packages/shared`.
- **Fallo: al compartir desde Amazon, al guardar sale a la pantalla principal del móvil** en vez de volver a Amazon (lo vio Daniel el 08-12 a las 16:14; ese mismo día antes volvía bien). En Lite pasaba lo mismo: la app se abría **dentro de la ventana de Amazon** y `moveTaskToBack` se llevaba las dos. Arreglo ya hecho en `lite` (`CompartirActivity`, sin pantalla, a la que apuntan `.ShareGift`/`.ShareImage` y que pasa lo compartido a `MainActivity` con `NEW_TASK`): hacer lo mismo en `apps/mobile`, sin tocar los iconos por tema. **Daniel confirmó a las 16:22 que en Lite ya va bien.** Poner además «Guardando…» en el botón «Guardar en Mis deseos» (`ShareGift.tsx`).
- **Fotos: codificar al momento** (arreglado en Lite y confirmado el 08-12): `toBlob` espera a un «rato libre» que en el WebView de Android puede no llegar hasta que se toca la pantalla. En la completa afecta al recorte de fotos y portadas: traer de `lite` `apps/web/src/lib/canvasBlob.ts` y el cambio de `PhotoCropper.tsx`.
- **La guía para recortar la portada sigue mostrando el botón «Editar»**, que ya no existe en la ficha (visto en Lite el 08-12): quitar esa zona de `CoverGuides` en `PhotoCropper.tsx`.
- **Fallo: el aviso de cumpleaños de la semana incluye los marcados «No regalar»** (`birthdaysWithoutGift` solo descarta `bought`/`given`; con «No regalar» el estado llega vacío): avisar solo con `none` o `ideas`.
- **Personalizar los proyectos** (pedido el 08-12): cada proyecto puede llevar un **color** y un **emoji**, opcionales. Propuesta: los 20 colores de las etiquetas y el selector de emojis que ya existe (`EmojiPicker`); se ven en la lista, en la cabecera del proyecto, en el distintivo de llamadas, citas y avisos enlazados y en el desplegable (ahí el emoji). Necesita migración (dos columnas anulables en `projects`).
- **Proyectos: participantes primero al elegir contacto** (pedido el 08-12): al crear un **aviso o una cita desde un proyecto**, el selector muestra primero a los **participantes del proyecto** y después el resto de contactos; **al buscar, se busca en todos los contactos** (`ContactPicker`, `ReminderDialog` y `AppointmentDialog`).
- **Desplegable de proyectos más bonito** (anotado por Daniel en el PDF de la 2.5.0, el 08-12): la lista para elegir proyecto al escribir una llamada o apunte se ve muy grande; hacerla más compacta y vistosa, con el **color y el emoji de cada proyecto**. El desplegable del sistema no pinta colores: usar uno propio (`ProjectSelect` en `ProjectLinks.tsx`, vale `Dropdown.tsx`), igual en llamada, cita y al colgar.

## Para el próximo PDF de comprobaciones

Daniel confirmó el 07-12 que de las versiones 2.x anteriores a la 2.5.0 no queda nada por probar. **Todo lo de la 2.5.0 lo dio por comprobado el 08-12** (PDF marcado). Lo que no confirme de esto se mantiene en la siguiente lista, con casillas ☐.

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
