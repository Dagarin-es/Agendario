# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

*(La 2.9.1, ya instalada, recoge todo lo apuntado el 12-12: calendario elegido más claro en la cita, Intro cierra la selección, Ctrl/Cmd+Intro, lápiz de efemérides arriba, «Felicitar» en cada fecha importante, widgets de Favoritos y Próximas fechas a medida, fuera el de Regalo comprado y buscador en la cabecera web.)*

- **«Todas las citas» (Ver más)**: poner **Lista a la izquierda y abierta por defecto**, y el **Calendario a la derecha** (hoy es al revés: `AppointmentsMore` en `components/Appointments.tsx`, `view` inicial y orden de los dos botones). Pedido el 12-12 (noche).
- **Calendario en «Escribe la cita»** (checklist 2.9.1, 12-12): al escribir con lenguaje natural, que el calendario elegido se **vea más** (marcado claro en el propio cuadro) y que, **al escoger uno, se quede marcado y desaparezca la lista**.
- **Ctrl/Cmd+Intro solo en «Escribe la cita»** (checklist 2.9.1): que la pista del atajo aparezca **debajo del cuadro «Escribe la cita»** (no debajo de los botones) y que **solo funcione ahí**, no en el resto de campos del formulario.
- **Quitar el cuadro «Buscar contacto…» de la cabecera web** (checklist 2.9.1): fuera. En su lugar, **al pulsar la pestaña Contactos, ir siempre directamente al cuadro de búsqueda** (también estando ya en Contactos).
- **Widget Próximas fechas: la letra, un poco más grande siempre** (checklist 2.9.1; ese punto quedó sin dar por bueno): subir el tamaño de letra en todas las alturas (hoy 13–20 sp).
- **Citas en lenguaje natural**: pendiente de pulir con el uso: frases que el lector no entienda (tabla en `scripts/probar-citas.mts`; al añadir una frase nueva, añadirla allí).

## Cosas para más adelante

- **IA opcional para entender la cita** (sin decidir): cada persona pondría su clave de API (o un modelo local tipo Ollama) como respaldo cuando el lector normal no entienda; solo la frase, nunca contactos; apagado por defecto. En la Lite habría que declararlo en Play. Esperar a usar la 2.7.x unas semanas.
- **Cita rápida en el menú desplegable de la app**: hoy está en Fechas → Citas; cuando haya menú desplegable, moverla allí (`AppointmentDialog quick`).
- **Purgar datos antiguos** (idea del 10-12): opción en Ajustes para limpiar avisos hechos, registro de llamadas e historial de contactos, a mano y quizá automática. Avisar antes y valorar copia previa. Aplicaría también a la Lite.
- **Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7**: versiones mayores; probarlas aparte.
- **(En suspenso) Outlook / Microsoft 365** cuando llegue la cuenta de empresa (Microsoft Graph, Agendario → Outlook, código de dispositivo, app en Entra). Cuando la oficina pase a Outlook (principios de 2027): añadir la Gmail normal en el nuevo Outlook.
- **Revisión de seguridad cada dos meses**: tarea programada el día 8 de los meses pares (primera, 08-02-2027); solo informa.
- **Importar desde la Lite**: si la Lite añade proyectos o etiquetas de dato, comprobar que la importación los trae.

## Pendiente de la Lite

Todo en `LITE.md` (rama `lite`), parado hasta que Google Play apruebe la producción y Daniel lo diga (cumpleaños en Fechas importantes, widgets, felicitación, galería en efemérides, avisos con varias personas, sincronizar los contactos del móvil…). **Ko-fi: nunca en la landing de la Lite.**

## Decisiones tomadas el 09-12

- **F-Droid descartado** (ni oficial ni repositorio propio por ahora).
- **iOS**: se sigue como en `LITE.md` (idea lejana, solo con la Lite estable). **Actualizado el 10-12**: ya hay meta en Ko-fi (150 €) para costear la cuenta de Apple Developer y hacer la **Lite** para iPhone, solo si se llega; la versión completa no irá a ninguna tienda.
- **Donaciones**: ni botón ni enlace en la Lite ni en iOS (Apple también rechaza a menudo los enlaces a Ko-fi). *Matizado el 10-12: la landing de la Lite sí llevaría la sección del café, pero no se publica hasta tener producción en Google Play.*

## Comprobaciones

Todo lo de la 2.9.0 dado por comprobado por Daniel (12-12). **2.9.1: comprobado todo (12-12) salvo el widget Próximas fechas** (la letra debe ser mayor, apuntado arriba); queda por ver de nuevo en la próxima versión.
