# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

- **Ventana de error del buscador de direcciones**, apuntado el 09-12 (ya hecho en la Lite 1.0.2, rama `lite`): si Photon no responde (error 424), en vez del texto rojo sale una ventana con icono de error: «Hay un error en el servicio de búsqueda… vuelve a intentarlo en unos minutos o búscala directamente en el mapa». Ficheros: `components/SearchErrorDialog.tsx` (nuevo), `AddressSearch.tsx`, `MapPicker.tsx` y la propiedad `high` de `Modal` en `Dialogs.tsx` (z-70, para ir por encima del mapa). Sin buscador de respaldo (decidido por Daniel). Photon estuvo sin contestar el 09-12 (también en la completa).
- **Ficha en móviles estrechos** (unos 390 px), apuntado el 08-12; pasa igual en la Lite:
  - El nombre se corta cuando al lado está el distintivo «1 aviso» («Carla Mo…»).
  - Las direcciones de webs y redes se parten a media palabra.
- **Ficha aplastada en plegable o tablet en vertical** (app, anchos de 600 a 720 px), apuntado el 08-12: la lista y la ficha salen a la vez y la ficha no cabe. Arreglo ya hecho en la rama `lite` (`AppShell.tsx`: dos columnas solo desde 720 px); aplicar lo mismo.

**Desarrollo parado por una temporada** (decidido por Daniel el 08-12, tras la 2.6.1).

## Para el próximo PDF de comprobaciones

Daniel dio por comprobado **todo lo de la 2.6.1** el 08-12 (y antes, todo lo anterior de las 2.x). Solo queda sin marcar lo de abajo; las pruebas de listas de deseos (regalos) las deja para más adelante.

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

## Más adelante / tareas de Daniel

- **Revisión de seguridad cada dos meses** (pedida el 08-12): tarea programada el día 8 de los meses pares, la primera el 08-02-2027. Solo informa; no cambia nada.
- **Importar desde la Lite**: comprobado en la 2.6.1 (lo demás de la Lite, Google Play incluido, se lleva en otro chat). Si la Lite añade proyectos o etiquetas de dato, comprobar que la importación los trae.
- **Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7**: versiones mayores disponibles; probarlas aparte.
- **Norma fija**: cada versión lleva su entrada en `CHANGELOG.md`, apuntando ahí todos los cambios de la versión.
- **(En suspenso) Sincronizar con Outlook / Microsoft 365**, cuando llegue la cuenta de empresa: Microsoft Graph, solo Agendario → Outlook, carpeta «Agendario» y etiquetas como categorías, código de dispositivo; hace falta registrar una app en Microsoft Entra.
- Cuando la oficina pase a Outlook (principios de 2027): añadir la Gmail normal en el nuevo Outlook y dejar visibles solo sus contactos.
