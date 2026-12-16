# Pendiente para la próxima versión

> **Dónde está el trabajo (14-12):** la **3.0.1** está instalada y subida a `main`; la **3.1.2** (calendario como pestaña de Fechas con filtro por calendario, mes con eventos, menú «Añadir» de la línea de tiempo) se generó el 15-12. La rama `beta-privado` y el servidor de pruebas quedan como banco de pruebas para futuras versiones.

Aquí se apunta lo que Daniel va pidiendo. No se genera nada hasta que diga «genera»; al generar, se borra de aquí lo hecho (el detalle técnico queda en `CLAUDE.md` y el resumen en `CHANGELOG.md`).

## Para la próxima versión

*(La 3.0.0 vació lo anterior: citas rehechas, línea de tiempo, ficha, Duplicar, espacio privado «marcar y ocultar», correo de avisos y asistente. La 3.0.1 vació lo de la ficha web —fila de acciones sin temblor y botones más fluidos—, el orden «Fecha de creación» y Duplicar con etiquetas, foto y portada.)*

- **Vista de calendario (3.1.2): comprobar con Fastmail y Google reales** (¿`expand` en Fastmail?, colores, calendarios de solo lectura de Google con el permiso `calendar.calendarlist.readonly`) y en la APK. «Buscar hueco» descartado.
- **Calendario: deslizar con el dedo** (15-12): en la vista de mes y en la de semana, deslizar a izquierda/derecha pasa al mes o a la semana siguiente/anterior (solo táctil; en la web con ratón siguen las flechas). Cuidar que no choque con el desplazamiento vertical ni con el toque en un día/hueco. *Lite: no aplica por ahora (la vista de calendario depende de calendarios externos y del servidor).*
- **Dos widgets de calendario (Android)** (15-12), con el toque de cristal de los demás: (1) **Calendario** con vista de semana o mes; (2) **Agenda** con los próximos eventos. Configurables al colocarlos (`WidgetConfigActivity`): **qué calendarios se ven** (los de la vista de calendario, con sus colores), vista semana/mes y aspecto. Al pulsar un día se abre la app en ese día (Fechas › Calendario, `?vista=calendario&d=AAAA-MM-DD`, hay que añadir el parámetro) y un botón «+» abre «Nueva cita» (como `/gifts?vista=ideas&nueva=1`). Servidor: ampliar `/api/upcoming/widgets` (`lib/widgets.ts`) con los eventos de `viewEvents` de los calendarios elegidos (caché de 2 min; respetar «Solo Ocupado»). Android: `WidgetStore` precarga y refresca cada pocos minutos; las citas de Agendario y las externas se pintan con el color de su calendario. Probar en móvil real. *Lite: solo cuando la Lite lea Google Calendar (hoy no tiene calendarios externos); entonces encajaría con los widgets que ya tiene.*
- **Versión 4: multiusuario con compartir** (16-12; decisiones de Daniel). Hoy: varios usuarios, cada uno solo ve lo suyo, sin compartir (se quitó en la 1.6.0). Destino: contactos privados por usuario; compartir **contactos sueltos o etiquetas completas** de usuario a usuario (**sin grupos de usuarios**). Reglas:
  - **Qué se comparte:** solo los **datos básicos** del contacto (nombre, teléfonos, correos, direcciones, webs, empresa, cargo, cumpleaños, notas del contacto…). **Nunca** registros de llamadas, apuntes, regalos ni historial: eso sigue siendo personal de cada uno, igual que etiquetas propias y favoritos.
  - **Espacio privado:** lo privado es privado; no se comparte (ni un contacto marcado privado ni sus datos).
  - **Etiquetas compartidas:** quien las recibe puede conectarlas con **sus** cuentas de correo (Gmail/Fastmail).
  - **Citas:** se decide **cita a cita** si es compartida o privada. Si un contacto es compartido, al crear la cita se **pregunta** «¿privada o pública?».
  - **Sincronización externa:** cada uno con lo suyo (cada usuario sincroniza su copia con sus cuentas).
  - **Al dejar de compartir:** cada uno **se queda con su copia**; hay que **avisar** de ello antes de confirmar.
  - A diseñar de raíz antes de picar código: cómo se modela la copia (referencia viva o copia propia), qué pasa si cambia el original mientras se comparte, borrados y la papelera.
- **Llamar y escribir desde Agendario** (16-12; antes de la 4; **solo en la app**, no en la web): (1) «Llamar» marca directamente (permiso `CALL_PHONE`; hoy abre el marcador con el número); (2) **escribir el mensaje dentro de Agendario** y enviarlo: **WhatsApp** (se abre el chat con el texto puesto; al volver pregunta «¿Lo enviaste?» y, si sí, guarda el apunte con el texto, con enlace al chat por número) y **correo por la app de correo** (se abre con el texto puesto; mismo «¿Lo enviaste?» y apunte con el texto). Se guarda en la línea de tiempo del contacto (tipo mensaje). Comprobar si Google Play pide declaración por `CALL_PHONE`. *Lite: valorar la llamada directa y el apunte de mensaje (no depende del servidor).*
- **Capturas de las landings**: las de `docs/web/capturas.py` siguen siendo las anteriores; rehacerlas cuando se quiera mostrar la línea de tiempo y las citas.
- **Citas en lenguaje natural**: pendiente de pulir con el uso: frases que el lector no entienda (tabla en `scripts/probar-citas.mts`; al añadir una frase nueva, añadirla allí).
- **Cita rápida en el menú desplegable de la app**: hoy está en Fechas → Citas; cuando haya menú desplegable, moverla allí (`AppointmentDialog quick`).
- **Purgar datos antiguos** (idea del 10-12): opción en Ajustes para limpiar avisos hechos, registro de llamadas e historial de contactos, a mano y quizá automática. Avisar antes y valorar copia previa. Aplicaría también a la Lite.
- **Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7**: versiones mayores; probarlas aparte.
- **(En suspenso) Outlook / Microsoft 365** cuando llegue la cuenta de empresa (Microsoft Graph, Agendario → Outlook, código de dispositivo, app en Entra). Cuando la oficina pase a Outlook (principios de 2027): añadir la Gmail normal en el nuevo Outlook.
- **Revisión de seguridad cada dos meses**: tarea programada el día 8 de los meses pares (primera, 08-02-2027); solo informa.
- **Importar desde la Lite**: si la Lite añade proyectos o etiquetas de dato, comprobar que la importación los trae.
- **Apuntar en `LITE.md`** el foco en «Escribe la cita» (beta.6) cuando toque.

## Pendiente de la Lite

Todo en `LITE.md` (rama `lite`), parado hasta que Google Play apruebe la producción y Daniel lo diga (cumpleaños en Fechas importantes, widgets, felicitación, galería en efemérides, avisos con varias personas, sincronizar los contactos del móvil, y de la 3.0.1: orden «Fecha de creación» y Duplicar con etiquetas, foto y portada). **Ko-fi: nunca en la landing de la Lite.**

## Decisiones tomadas el 12-12

- **IA opcional para entender la cita: descartada** (ni clave de API propia ni modelo local tipo Ollama). El lector de citas sigue siendo el normal (`leerCita`); solo se pule con frases nuevas en `scripts/probar-citas.mts`. Tampoco aplica a la Lite.

## Decisiones tomadas el 09-12

- **F-Droid descartado** (ni oficial ni repositorio propio por ahora).
- **iOS**: se sigue como en `LITE.md` (idea lejana, solo con la Lite estable). **Actualizado el 10-12**: ya hay meta en Ko-fi (150 €) para costear la cuenta de Apple Developer y hacer la **Lite** para iPhone, solo si se llega; la versión completa no irá a ninguna tienda.
- **Donaciones**: ni botón ni enlace en la Lite ni en iOS (Apple también rechaza a menudo los enlaces a Ko-fi). *Matizado el 10-12: la landing de la Lite sí llevaría la sección del café, pero no se publica hasta tener producción en Google Play.*

## Comprobaciones

Todo lo de la 2.9.x, la 2.10.0, la 2.10.1 y la 2.10.2 dado por comprobado y correcto por Daniel (14-12). El error al leer la copia de la Lite también está corregido.

## Unir la beta con `main` (resuelto en la 3.0.0)

- La 3.0.0 es la beta convertida en definitiva: `actualizar-agendario.sh` (versión sin «-») reemplaza el contenido de `main` por el del zip y crea `v3.0.0`. Migraciones 0045–0049 sin renumerar.
- **Revisar** (heredado): en la cita nueva se enfoca «Escribe la cita» siempre (`autoFocus={!vaultLevel}`); decidir si solo con Cita rápida.

## Estado

- **Última generada: 3.1.2** (15-12; pendiente de instalar y comprobar; la 3.2.0 se descartó y sus cambios van dentro). **Última instalada: 3.1.0** (15-12). **Última comprobada: 3.0.0**. La 3.1.2 no toca lo nativo, pero conviene la APK nueva (la compila GitHub Actions con la etiqueta `v3.1.2`); el menú «Añadir» de la línea de tiempo en la APK queda por comprobar.
- **Sin confirmar con servicios reales**: sincronización con Gmail/Fastmail con contactos privados (que lo privado no salga).
- Manual (PDF 62 páginas) y landings es/en puestas al día para la 3.0.0; lo privado solo está en el manual. Las landings hay que pegarlas a mano en WordPress.
- Al empezar otro chat: clonar el repo, leer `CLAUDE.md` y este fichero. Para generar: esperar a «genera». Pruebas locales: Postgres propio + Playwright (ver `CLAUDE.md`).
