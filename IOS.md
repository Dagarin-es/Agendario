# Agendario en el iPad — qué traer de cada versión

Para la sesión de Claude Code del Mac (rama `ios`). El iPad ya tiene sus widgets, notificaciones y Liquid Glass: aquí se apuntan los **cambios de funcionamiento** de cada versión.

## 3.6.0 (28-12) — Pendiente en iPad

**Llega con la fusión**
- Ficha: botón Llamar en cada teléfono y de correo en cada email; «Borrar» dentro de la ventana de editar; correos con la etiqueta encima en estrecho.
- Cancelar cita: botón «Guardar» bajo el motivo.
- Calendario: actualizar, filtro y Hoy en la cabecera; selector Agenda · Semana · Mes en la banda fija (`#fechas-banda`).
- Efemérides con enlace a una web (migración 0053, `url`).

**Revisar o adaptar**
- Cabecera del calendario en iPad y pantalla dividida (los botones usan `#header-actions`).
- 3.6.1: «Hoy» del calendario sube al principio; vista del enlace de la efeméride (`EventLink`, usa `/link-preview`).
- El botón de llamar en un iPad sin teléfono: ver qué hace y si conviene quitarlo.

## Cómo se trabaja

Daniel pega esto en el Mac:

> Trae lo nuevo de main a la rama ios (git fetch y git merge origin/main), lee IOS.md, adapta lo que haga falta al iPad, compila y dime qué probar. No subas nada a main.

- La web (`apps/web`) es común: casi todo llega solo con la fusión. Si hay conflictos, mandan las adaptaciones del iPad en la interfaz y `main` en el funcionamiento.
- Después de fusionar: `npm install`, compilar y `npx cap sync ios`.
- Al terminar una versión, marcarla abajo como «Hecha en iPad».

## 3.5.0 (27-12) — Pendiente en iPad

**Llega con la fusión**
- Citas canceladas (con motivo): botón en la cita, icono y tachado en todas las vistas.
- Calendario: vista Agenda (ahora la de entrada), Agenda · Semana · Mes, botón sincronizar, semana del año y renombrar calendarios.
- Ficha: botón «Notas», botones solo con icono en estrecho, Borrar a la derecha, icono de duplicar, sombras.
- Fechas › Eventos: «Hoy» a la izquierda de «›».

**Revisar o adaptar**
- `lib/api.ts`: el arreglo del 401 ya estaba en `ios`; si hay conflicto, es el mismo.
- Ficha en iPad: fila de botones y sombras con Liquid Glass.
- Cabecera del calendario (selector + sincronizar + Hoy + Filtros) en pantalla estrecha o dividida.
- Widgets del iPad: número de semana del año (ISO) y título con «🚫 » (llega del servidor) en canceladas.
- Cancelar una cita debe quitar su aviso programado en el iPad (`/api/appointments/alarms` ya no la devuelve).

## 3.4.0 (26-12) — Hecha en iPad (26-12)

Subida a la rama `ios`; allí está el detalle de lo adaptado.

**Llega con la fusión**
- Ficha: pestaña «Redes y webs» en lugar de «Otros»; apodo bajo el nombre.
- Gustos: color favorito y tallas. Pestañas de Regalos en una línea (`.mini-tabs`, `app.css`).
- Ficha: secciones reordenables (`components/FichaSections.tsx`).
- Sesión que se renueva y, si caduca, pantalla de entrada con el motivo; (i) en los errores (`components/ErrorText.tsx`).
- El servidor tiene que estar en 3.4.0 para que se guarden color, tallas y distribución.

**Revisar en el iPad**
- Asa de las secciones: arrastrar con el dedo sin que la página se desplace, y que la pulsación larga abra «Restablecer orden original» sin menú de selección del sistema.
- El menú de la sección es propio (cristal). Si el resto de menús son del sistema, adaptarlo igual.
- En el iPad solo se cambia el orden (los anchos son de la web). Valorar con Daniel si quiere también «media pantalla / ancho completo» en la pantalla grande del iPad.
- Barras nativas: que no tapen la pantalla de entrada cuando la sesión caduca.
- Cambios que tocan ficheros que el iPad también modificó: `ContactDetail.tsx`, `App.tsx`, `Dialogs.tsx`, `app.css`.
