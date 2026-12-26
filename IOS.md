# Agendario en el iPad — qué traer de cada versión

Para la sesión de Claude Code del Mac (rama `ios`). El iPad ya tiene sus widgets, notificaciones y Liquid Glass: aquí se apuntan los **cambios de funcionamiento** de cada versión.

## Cómo se trabaja

Daniel pega esto en el Mac:

> Trae lo nuevo de main a la rama ios (git fetch y git merge origin/main), lee IOS.md, adapta lo que haga falta al iPad, compila y dime qué probar. No subas nada a main.

- La web (`apps/web`) es común: casi todo llega solo con la fusión. Si hay conflictos, mandan las adaptaciones del iPad en la interfaz y `main` en el funcionamiento.
- Después de fusionar: `npm install`, compilar y `npx cap sync ios`.
- Al terminar una versión, marcarla abajo como «Hecha en iPad».

## 3.4.0 (26-12) — fusionada en el Mac; falta verla en GitHub

Daniel marcó la fusión como hecha (26-12). La rama `ios` de GitHub aún no la muestra: subirla con `git push origin ios` y, cuando lo de «Revisar en el iPad» esté comprobado, marcar «Hecha en iPad».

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
