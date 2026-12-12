# Pendiente para la próxima versión

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

*(La 2.9.2 recoge los retoques del checklist de la 2.9.1: Lista primero en «Ver más», calendario en «Escribe la cita», Ctrl+Intro solo ahí, fuera el buscador de la cabecera web y letra mayor en el widget. Antes, la 2.9.1 recogió todo lo apuntado el 12-12: calendario elegido más claro en la cita, Intro cierra la selección, Ctrl/Cmd+Intro, lápiz de efemérides arriba, «Felicitar» en cada fecha importante, widgets de Favoritos y Próximas fechas a medida, fuera el de Regalo comprado y buscador en la cabecera web.)*

- **Fechas importantes de la ficha, ordenadas por cercanía** (pedido el 12-12, noche): en la ficha de un contacto, las fechas importantes (cumpleaños, aniversarios y demás) deben salir **de la más próxima a la más lejana, tomando siempre como origen el día de hoy** (la siguiente ocurrencia de cada fecha, sin importar el año original ni el orden en que se añadieron). Mirar `ImportantDates` en `ContactDetail.tsx`; hay una lógica parecida en `byNextAnniversary` de `PersonalEvents.tsx`.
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

Todo lo de la 2.9.0, 2.9.1 y 2.9.2 dado por comprobado por Daniel (12-12). Nada pendiente de comprobar.
