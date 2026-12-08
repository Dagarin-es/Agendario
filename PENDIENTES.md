# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

- **«Traer de Agendario Lite»** (08-12): en **Ajustes › Sincronización** (web y app), subir el fichero de copia de la Lite y escribir su contraseña. **Solo añade datos al usuario que importa**: no borra ni sustituye nada ni toca a otros usuarios; antes de importar, resumen (contactos, regalos, citas, apuntes) y confirmación. Los repetidos se resuelven luego en Duplicados. No sirve la restauración de copias (el manifiesto dice `app: "agendario-lite"` y debe seguir rechazándose allí). Formato: `tar.gz` cifrado con age (contraseña) con `manifest.json`, las tablas del servidor en JSON, `photos/` y `attachments/` (ver `lite/src/motor/copias.ts` en la rama `lite`). Hay que poner ids nuevos, cambiar el usuario, respetar jerarquía de etiquetas y que importar dos veces el mismo fichero no reviente. La Lite ya explica estos pasos (Beta 15): **no lanzar la Lite antes de que salga esto**.
- **Desplegables con el mismo estilo que el de «Proyecto»** (08-12): quedan desplegables con el aspecto por defecto del sistema, como el tipo en «Llamadas y apuntes» (`Interactions.tsx`). Cambiar **todos** los `<select>` de la web y la app (ocasión de regalo, fechas y relaciones, avisos y calendarios de las citas, etiquetas, ordenar, importar, combinar, Ajustes y sincronización…) por un desplegable propio común, a partir de `ProjectSelect`. Comprobarlo en claro y oscuro, en web y app, dentro de ventanas (que la lista no se recorte) y en las listas largas (día, mes).

## Para el próximo PDF de comprobaciones

Daniel dio por comprobado **todo lo de la 2.6.0** el 08-12 (y antes, todo lo anterior de las 2.x). Solo queda sin marcar lo de abajo, que se mantiene en la siguiente lista con casillas ☐.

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
