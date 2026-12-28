# Historial de cambios

## Agendario Lite 2.0.0 — Al día con Agendario
Se instala encima de la 1.1.0 sin perder nada.

- **Widgets** en la pantalla de inicio: próximas fechas, efemérides, favoritos y nueva idea de regalo.
- **Llamar directamente** (opcional), con elección de SIM si hay dos; botones de llamar y de correo en la ficha.
- **Escribir a una etiqueta**: el mensaje se escribe una vez y se abre el chat de cada persona, de una en una.
- **Calendario**: vista Agenda, número de semana y «Hoy»; se pueden **cancelar citas** con su motivo.
- **Efemérides** con enlace a una web, con su imagen e icono.
- **Ficha**: botón de notas, duplicar y el resto de mejoras de Agendario hasta la 3.6.1.
- Las fotos se pueden guardar en tamaño original y entran en la copia de seguridad.
- Permisos explicados en Ajustes → Contactos.

## 3.6.1 — Retoques
Sin cambios en la base de datos. Instala también la APK.

- **Calendario**: «Hoy» vuelve a hoy y sube al principio de la lista; los tres botones de la cabecera llegan hasta el borde (app).
- **Efemérides**: el enlace se enseña con la imagen destacada de la web, si la tiene, y con su icono.

## 3.6.0 — Llamar y escribir desde la ficha
Cambia la base de datos (un campo nuevo; se hace solo). Instala también la APK.

- **Ficha**: en cada teléfono, botón de **Llamar**; en cada email, botón de **correo**. «Borrar» pasa dentro del lápiz. Las direcciones de correo largas ocupan dos líneas.
- **Cancelar una cita**: botón **Guardar** justo debajo del motivo.
- **Calendario**: actualizar, filtro y «Hoy» van en la cabecera; el selector Agenda · Semana · Mes ya no se mueve al desplazar.
- **Efemérides**: se les puede poner el **enlace a una web** y abrirlo desde su ficha.
- Dependencias al día.

## 3.5.0 — Agenda y citas canceladas
Cambia la base de datos (dos campos nuevos; se hace solo). Instala también la APK.

- **Cancelar citas**: con su motivo. Se ven tachadas y con el icono de cancelada en todos los sitios, no avisan y se pueden reactivar. En Google o Fastmail el título gana « - CANCELADA».
- **Calendario**: vista nueva **Agenda** (la de entrada), con todo seguido por días; botón de **sincronizar**; la semana lleva su **número del año**; a cada calendario se le puede **cambiar el nombre** en Agendario.
- **Ficha**: botón **Notas** para cambiarlas sin entrar en Editar; en el móvil los botones son solo iconos y caben en una línea; icono nuevo para Duplicar; sombras sin recortes en la web.
- **Fechas › Eventos**: «Hoy» sale a la izquierda de la flecha, que ya no se mueve de sitio.
- **Arreglo**: una contraseña de calendario equivocada ya no cierra la sesión.
- Dependencias al día; sin avisos de seguridad.

## 3.4.0 — La ficha a tu gusto
Cambia la base de datos (dos campos nuevos; se hace solo). Instala también la APK.

- **Ordena la ficha**: cada sección de debajo de Direcciones tiene un asa para moverla. En la web, con el botón derecho sobre ella, a media pantalla o a ancho completo. Se guarda por contacto y se puede restablecer.
- **Redes y webs** es ahora una pestaña junto a Teléfonos y Emails (sustituye a «Otros»). El **apodo** sale bajo el nombre.
- **Gustos**: **color favorito** y **tallas**, que también se pueden compartir.
- Las pestañas de Regalos caben en una línea.
- La **sesión se renueva** al usar Agendario: solo caduca tras 30 días sin abrirlo, y entonces vuelve a la pantalla de entrada diciendo por qué.
- Junto a los avisos de error más habituales, una **(i)** explica qué pasa y cómo arreglarlo.
- Al **traer una copia de Agendario Lite** ya no se pierden las demás personas de un aviso.
- Dependencias al día; sin avisos de seguridad.

## 3.3.3 — Buscador y listas de otras personas
Sin cambios en la base de datos. Instala también la APK.

- **Buscador de contactos (app):** la **✕** borra lo escrito y deja el cursor en el buscador; con el cuadro vacío, lo cierra.
- Al buscar o cambiar de etiqueta, la lista **vuelve arriba**: el primer resultado ya no queda tapado por el buscador.
- **Listas de otras personas** (Regalos → Mis deseos): cada una se puede **quitar** desde su fila, con confirmación, aunque su enlace ya no funcione. Lo que tengas elegido en ella sigue elegido.
- En GitHub, las compilaciones se llaman como su versión.
- Dependencias: tar 8.2.1; sin avisos de seguridad.

## 3.3.2 — Retoques en Citas
Sin cambios en la base de datos. Instala también la APK.

- **Hoy** y **Nueva cita** pasan a la cabecera. En la app (y en ventanas estrechas) son dos iconos.
- Los botones de los **pulgares** son más pequeños.
- El pulgar de una cita en la ficha del contacto queda alineado con el título.
- El script de actualización **ya no pregunta nada** ni sube el código a GitHub. Tampoco copia ya los datos de la antigua «Contactos».

## 3.3.1 — Valorar citas con un pulgar y Citas más limpia
**Con una migración** (automática al arrancar). Instala también la APK de la versión para tener los cambios en el móvil.

- **Pulgar arriba, neutro o abajo** en las citas pasadas sin resultado, desde la línea de tiempo (Fechas → Citas y la bitácora de un proyecto), sin abrir la cita. Tocando el icono se cambia o se quita. No se envía al calendario.
- **Fechas → Citas**: fuera el título «Citas»; en la web, **Hoy** y **Nueva cita** van a la altura de las pestañas cuando caben.
- Se quita el botón **Cita rápida**: hacía lo mismo que **Nueva cita**.
- **Manual**: recuperadas las capturas de calendario, «Escribe la cita», elegir SIM y permisos.
- Dependencias: @hono/node-server 2.2.0; sin avisos de seguridad.

## 3.3.0 — Citas y bitácora de proyectos en línea de tiempo
**Sin migraciones.** Los cambios son de pantalla (web y app): instala también la APK de la versión para tenerlos en el móvil.

- **Fechas → Citas** es ahora una sola **línea de tiempo** que se abre en **hoy**: hacia abajo las citas que vienen y, subiendo, las pasadas. Botón **Hoy** para volver. Sustituye a las dos columnas y a «Ver más».
- **Cada cita se lee mejor**: en las próximas las notas se destacan como **«Para llevar»**; en las pasadas se destaca el **resultado** (o «Falta anotar el resultado») y las notas previas quedan en pequeño; los adjuntos, en una línea.
- **Proyectos**: la bitácora usa la misma línea de tiempo, con un **icono** a la izquierda según sea cita, llamada, mensaje, reunión o nota.
- Los iconos siguen el estilo elegido (**minimalista** o **colorido**), también en «Abrir en mapa» y en el estado del calendario.
- Dependencias al día (parches y versiones menores: Hono 4.13.28, tar 8.2.0, Capacitor 8.7.2, nodemailer 10.6.11, TanStack Query 5.108.9, lucide-react 1.96); sin avisos de seguridad.

## 3.2.1 — Widgets más cómodos, elegir SIM al llamar y asistente de permisos
**Sin migraciones.** Todo lo nuevo de esta versión es de la **APK** (la compila GitHub Actions con la etiqueta `v3.2.1`): instálala para tener los widgets arreglados, la elección de SIM y el asistente de permisos.

- **Widget de Agenda arreglado:** Android decía «No se ha podido añadir el widget». La barra de color de cada evento usaba una pieza de pantalla que los widgets no admiten.
- **Cabecera de los widgets Calendario y Agenda rehecha:** el **icono de Agendario** arriba a la izquierda abre la página principal; el **título es más grande** (y en el Calendario sigue llevando a hoy, ahora con un área mucho mayor para pulsar); las flechas ‹ › y el «+» son botones redondos más grandes, con **efecto cristal**. En widgets muy estrechos se quita el icono para dejar sitio al título. Un widget de Android no puede reconocer el deslizar de lado a lado (solo toques), por eso se refuerzan las flechas.
- **Elegir SIM al llamar (solo app):** si el móvil tiene **más de una SIM o eSIM activa**, antes de marcar sale una ventana con la lista para pulsar con cuál se llama. La **última SIM usada con ese número sale marcada**, pero nunca se usa sola. Si esa SIM ya no existe (otro móvil, SIM dada de baja), no sale nada marcado. Con una sola SIM, o si Android no deja elegir, se marca como siempre. Lo que se recuerda vive **solo en el móvil**, no en el servidor ni en las copias.
- **Asistente de permisos (solo app):** el asistente de la primera instalación tiene un paso nuevo, **«Permisos»** (*«Ahora vamos a pedirte algunos permisos»*). Por cada permiso sale **una ventana propia que explica para qué sirve y qué pasa si no se da**, con «Dar permiso» o «Ahora no», y después la de Android. Cubre notificaciones, alarmas exactas, registro de llamadas y estado del teléfono, mostrar sobre otras apps, llamar directamente, ubicación y batería. Si Android ya no vuelve a preguntar un permiso, el botón lleva a los ajustes del móvil.
- **Ajustes › Cuenta › Permisos de la app (solo app):** el estado de cada permiso y cómo darlo en cualquier momento. «Llamar directamente» ya no lanza la ventana de Android por sorpresa: primero se explica.
- Dependencias: lucide-react 1.93 y react-router 7.18.8. `npm audit` limpio.

## 3.2.0 — Widgets de calendario, llamar directo y escribir mensajes
**Sin migraciones.** Para los widgets, la llamada directa y el aviso de «¿Lo enviaste?» hace falta la **APK nueva** (la compila GitHub Actions con la etiqueta `v3.2.0`); el resto funciona también en la web.

- **Calendario: deslizar con el dedo.** En la vista de mes y en la de semana, deslizar a izquierda o derecha pasa al mes o a la semana siguiente o anterior (solo táctil; no estorba al desplazamiento vertical).
- **Dos widgets nuevos (Android), con el toque de cristal:** **Calendario** (semana o mes) y **Agenda** (próximos eventos agrupados por día). Al colocarlos se elige **qué calendarios se ven**; los eventos llevan el color de su calendario. Pulsar un día abre la app en ese día; el botón «+» abre «Nueva cita». Las flechas del widget cambian de mes o semana y pulsar el título vuelve a hoy.
- **Enlace al día en el calendario:** `Fechas › Calendario` acepta `?d=AAAA-MM-DD`, `?v=month|week` y `?nueva=1`.
- **Llamar directamente (solo app).** «Llamar» marca sin pasar por el marcador. La primera vez pide el permiso de llamadas; si se rechaza, se abre el marcador como antes. Se puede desactivar en **Ajustes › Contactos › Llamadas**.
- **Escribir mensaje desde la ficha.** En la línea de tiempo, **Añadir › Escribir mensaje**: eliges WhatsApp/Telegram/SMS o correo, escribes el texto y se abre la app con él puesto. Después pregunta **«¿Lo has enviado?»** y, si sí, lo guarda en la línea de tiempo con el texto. Los mensajes de chat llevan un enlace **«Abrir el chat»**.
- **Servidor:** `/api/upcoming/widgets` incluye ahora los eventos del calendario (respeta «Solo Ocupado» y el espacio privado: nunca manda lo privado).
- Dependencias: lucide-react 1.92 y tar 8.1.9. `npm audit` limpio.

## 3.1.2 — El calendario, integrado en Fechas y más pulido
**Sin migraciones** y sin cambios nativos; se recomienda la APK nueva para tener la pestaña en el móvil. Retoca la 3.1.0 (la vista de calendario).

- **Calendario como pestaña de Fechas**, junto a Eventos, Citas y Efemérides, integrada en la página (sin ventana encima). La ventana «Ver más» de Citas vuelve a ser solo la lista de todas las citas y el botón «Calendario» de Citas desaparece. La pestaña ya tiene su icono de líneas en el modo Minimalista.
- **Barra superior única**: **Semana | Mes**, **Hoy** y **Filtros** van en la misma fila.
- **Solo los calendarios marcados para mostrar** salen en la fila de calendarios. Para ocultar o mostrar uno se usa el engranaje.
- **Filtrar por un calendario**: al pulsar uno en la barra se ven solo sus eventos y aparece un embudo en su botón; al pulsarlo de nuevo se quita el filtro.
- **Mes con más sitio para los eventos**: el número del día es más pequeño y, en pantallas anchas, cada día enseña los títulos de sus eventos con el color de su calendario (hasta tres y «+N más»); en el móvil, puntos de color.
- **Los puntos de color** ya no se ven grises ni vacíos: siempre llevan el color de su calendario (con un aro blanco sobre el día marcado).
- **Flechas de mes y de semana** más proporcionadas a la letra del título.
- **Vista Semana**: ahora indica el **número de semana del mes** («Semana 3 de diciembre»).
- **Menú «Añadir»** de la línea de tiempo de la ficha: ya no se corta dentro de la tarjeta ni queda tras la barra inferior.
- **Dependencias:** `@hono/node-server` 2.1.13; `npm audit` sin avisos.

## 3.1.0 — Calendario con todos tus calendarios
**Sin migraciones** y sin cambios nativos: la APK 3.0.0 sigue valiendo (la vista nueva es de la web, que la app ya incluye al actualizar el servidor y la APK; con la APK 3.1.0 también en el móvil).

- **Vista de calendario con todos los calendarios.** En **Fechas › Citas** hay un botón nuevo, **Calendario**, que abre las vistas **Semana** y **Mes** con los eventos de **todos** los calendarios conectados (Fastmail, CalDAV y Google) superpuestos a tus citas, **con los mismos colores que tienes en cada calendario**. Los de otros calendarios son de solo lectura, se leen en el momento y **no se guardan** en Agendario; los que Agendario ya había escrito en un calendario no salen dos veces. Las repeticiones (semanales, mensuales…) salen en cada día que toca.
- **Al pulsar un día, su agenda completa.** Franja con la fecha y un conmutador **Agenda | Horas**. En **Agenda**, una lista con tus citas y los eventos de todos los calendarios por hora, cada uno con la barra y la etiqueta del color de su calendario. En **Horas**, bloques por horas con el color de cada calendario y **un toque en un hueco libre crea una cita a esa hora** (se anota en la ficha del contacto y se guarda en el calendario que elijas).
- **Nueva cita desde el propio día**, con el botón **Nueva cita** de cada día (a las 9:00, o a la próxima hora si es hoy).
- **Tú decides qué se ve.** Tocando el nombre de un calendario lo muestras u ocultas; en el engranaje eliges su **color propio** (o vuelves al del calendario) y la opción **«Solo Ocupado»**, que enseña esos eventos sin título ni lugar (pensada para los calendarios de empresa).
- **Puntos de color** en cada día de la semana y del mes, uno por calendario.
- **Citas: el menú «Añadir» de la línea de tiempo** (en la ficha de un contacto) ya no se corta dentro de la tarjeta ni queda detrás de la barra inferior: sale por encima de todo, con el estilo de cristal, y se abre hacia arriba si abajo no cabe.
- **Dependencias al día:** `@hono/node-server` 2.1.13 (corrección menor); `npm audit` sin avisos; siguen pendientes solo las versiones mayores (Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7).
- Importante: las repeticiones se piden ya expandidas al servidor de calendario; si no las admite, Agendario expande las sencillas (diaria, semanal, mensual y anual). Las muy raras pueden verse solo en su primer día.

## 3.0.1 — Ficha web más fluida, orden por fecha de creación y Duplicar más completo
Es una versión de pulido sobre la 3.0.0. **Sin migraciones** y sin cambios nativos: la APK 3.0.0 sigue valiendo (el orden por fecha de creación en la app necesita la 3.0.1).

- **Ficha en la web: adiós al «temblor».** Al desplazar la ficha, la fila **Editar · Duplicar · Historial · Borrar** se pliega igual que la portada y los botones grandes, y vuelve al subir. La causa del temblor eran dos cosas del navegador (recolocar el desplazamiento al cambiar la altura de la banda y acortarse la página al plegarla): se han atajado las dos, y se ha probado bajando y subiendo a pasos de rueda sin ningún salto.
- **Botones Llamar / WhatsApp / Correo / Compartir más suaves.** Ya no se estrechan de golpe: la fila entera, la altura y el ancho de los botones se encogen a la vez con una curva suave, y el texto se desvanece mientras se pliega.
- **Ordenar la lista por «Fecha de creación».** Nueva opción en «Ordenar por» (los más recientes primero). En ese orden cada contacto muestra bajo el nombre «Creado el…», y no hay abecedario lateral.
- **Duplicar contacto copia ahora también las etiquetas, la foto y la portada.** Las etiquetas son las mismas que ya tenías (no se crean nuevas) y la foto y la portada se copian como ficheros propios: borrar o cambiar la foto de uno no afecta al otro. Sigue sin copiar historial, apuntes, citas, avisos, regalos ni enlaces de sincronización.
- **Dependencias al día:** sin cambios necesarios (Hono 4.13.27 ya incluye el último parche, 4.13.26; `npm audit` sin avisos). Siguen pendientes solo versiones mayores (Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7), que se prueban aparte.

## 3.0.0 — Contactos privados, citas y ficha renovadas, correo de avisos y asistente inicial
La 3.0.0 es la versión definitiva de lo que se probó en la beta privada. Incluye todo lo de la 2.10.2.

- **Contactos y cosas privadas.** Puedes marcar como **privado** (o **más privado**) un contacto entero o cosas sueltas: fechas importantes, ideas de regalo, apuntes, llamadas y citas. Con el espacio privado cerrado, Agendario **no entrega** nada de eso: ni en la lista, ni en el buscador, ni en fechas, regalos, citas, widgets, avisos del móvil o exportaciones. Con el espacio abierto salen igual que lo demás, con su candado. Se abre con tu clave (la web con un atajo de teclado o 5 toques en la cabecera; la app con 5 toques) y se bloquea solo al salir de la app, apagar la pantalla, cambiar de pestaña o tras unos minutos sin actividad (1 a 30, a tu gusto). **Una clave adicional opcional** abre también lo «más privado», y quien solo conoce la primera clave no ve que existe. Lo privado **no se sincroniza** con Gmail, Fastmail, CardDAV, calendarios ni Todoist, y con el espacio abierto no se guarda nada en el dispositivo. Ajustes › Cuenta.
- **Todas las citas, rehecha.** Tres vistas: **Lista** (una banda por día con la fecha grande, hora de inicio y fin, barra con el color del proyecto, lugar y personas), **Semana** (tira de siete días y agenda por horas) y **Mes** (cuadrícula con puntos y las citas del día elegido). Arriba a la derecha, **Hoy** y **Filtros** (desde cuándo, solo futuras y proyecto).
- **Ficha del contacto con «Línea de tiempo».** Citas, llamadas y apuntes juntos en un recuadro con desplazamiento: lo anterior arriba (en otro tono), una línea **HOY** y lo próximo debajo. Filtros Todo · Citas · Llamadas · Apuntes, filtro por proyecto, botón **Añadir** (nueva cita, anotar llamada, nuevo apunte) y botón **Hoy** para volver al punto de partida.
- **Ficha más cuidada.** Sin portada, la foto sube y no deja hueco. Al desplazar en la web, la portada se desvanece y Llamar / WhatsApp / Compartir se quedan en iconos pequeños. **Borrar** ya no se cae a otra línea. Las **etiquetas** van en una sola línea con flechas en el móvil, y se pueden seguir añadiendo y quitando.
- **Duplicar contacto** (en la ficha): crea «Nombre (copia)» con sus datos, fechas importantes y direcciones, sin historial, citas, avisos, regalos, etiquetas ni foto.
- **Correo de avisos** (Ajustes › Cuenta): cada usuario elige Fastmail, Gmail u otro servidor SMTP y puede enviarse un correo de prueba. Sirve, por ejemplo, para avisarte si alguien falla varias veces con la clave del espacio privado.
- **Asistente de configuración inicial**: en una cuenta nueva guía por el espacio privado, el correo de avisos, Fastmail/Gmail y Todoist; todos los pasos se pueden saltar y se repite desde Ajustes › Cuenta.
- **Modo prueba** para servidores de pruebas (sin sincronizar con cuentas externas ni copias programadas): lo ven todos y solo lo cambia el administrador (Ajustes › Servidor).
- **Docker Hub:** la publicación de la imagen ya no se queda colgada.
- **Dependencias al día:** `nodemailer` 10 (corrige varios avisos de seguridad de la 7), Hono 4.13.27, `@hono/node-server` 2.1.12. `npm audit` sin avisos.
- **Migraciones** 0045 a 0049 (espacio privado y marcas de privacidad; se aplican solas al actualizar y las copias anteriores se restauran igual). **Se recomienda instalar la APK nueva** (la compila GitHub Actions al subir la etiqueta). La app «Agendario β» de las pruebas es otra aplicación: se puede desinstalar.

## 3.0.0-beta.16 — Beta privada: línea de tiempo con lo pasado por delante
- **Línea de tiempo de la ficha, en un solo recuadro con desplazamiento.** Arriba están las **anteriores** (la más antigua arriba, sobre un fondo de otro tono para que se vea que ya pasaron), luego una línea **«HOY»** y debajo las **próximas**, la más cercana primero. Al abrir la ficha el recuadro queda colocado en «Hoy»; para ver lo pasado, basta con subir. Ya no hay botón «Ver las N anteriores»: sale todo.
- **Filtro por proyecto** en la misma fila que Todo · Citas · Llamadas · Apuntes (solo aparece si hay algún proyecto en la ficha) y un botón **«Hoy»** que te devuelve a la línea de hoy si te has desplazado.
- Incluye todo lo de la beta.15 (citas en Lista · Semana · Mes con «Hoy» y «Filtros», y el arreglo de `docker.yml`). Sin migraciones.

## 3.0.0-beta.15 — Beta privada: citas y ficha rehechas
- **«Todas las citas» rediseñado.** Tres vistas con un selector arriba: **Lista**, **Semana** y **Mes**. Cada día lleva su banda con la fecha bien grande y el número de citas («Martes 22 diciembre · 2 citas»), la hora de inicio y fin en su propia columna, una barra con el color del proyecto y el lugar y las personas debajo del título, de modo que se ve claramente dónde empieza y acaba cada cita.
- **Semana:** flechas para pasar de semana, tira con los siete días (con puntos donde hay citas) y la agenda del día con las horas. **Mes:** cuadrícula con el día de hoy marcado y los puntos de cada día; debajo salen las citas del día elegido.
- **Botones «Hoy» y «Filtros»** arriba a la derecha. El selector de proyecto desaparece de la cabecera y pasa dentro de «Filtros» (desde qué fecha, solo citas futuras, proyecto y «Quitar filtros»). Un puntito avisa de que hay filtros puestos.
- **Ficha del contacto: una sola «Línea de tiempo»** en lugar de las pestañas «Llamadas y apuntes» y «Citas». Arriba, **«Añadir»** (nueva cita, anotar llamada, nuevo apunte) y los filtros Todo · Citas · Llamadas · Apuntes con su cuenta. Primero **PRÓXIMAS** (la más cercana arriba) y luego **ANTERIORES** (la más reciente arriba), con sello de fecha y etiquetas de color por tipo (cita, llamada, perdida, apunte). Se pueden seguir editando, borrando y deslizando las llamadas como antes.
- **Docker Hub:** la publicación de la imagen ya no se queda colgada (QEMU fijado a una versión estable, límite de 30 minutos y las betas se compilan solo para amd64; las estables siguen siendo amd64 y arm64).
- Sin migraciones.

## 3.0.0-beta.14 — Beta privada: clave adicional protegida
- **Cambiar la clave adicional ahora exige la propia clave adicional.** Antes, quien solo conocía la clave 1 podía poner una clave 2 nueva y ver lo «más privado». Ahora, si ya hay clave 2 y se intenta cambiar con la clave 1, la app responde con un **error de servidor genérico** (para que no delate que existe otra clave) y, si tienes el correo de avisos configurado, **te llega un correo** avisando del intento (como mucho uno cada 10 minutos; sin aviso dentro de la app). Si no hay clave 2, se pone con la clave 1 como siempre. **Ojo:** si se olvida la clave 2, lo «más privado» no se puede reabrir ni reasignar. Las claves adicionales creadas con versiones anteriores no quedan protegidas hasta que se vuelvan a poner una vez.
- **Asistente:** el título del paso del espacio privado pasa a «Tu espacio aún más personal» y el del paso de cuentas, «Tus contactos, donde tú los quieras».
- Sin migraciones (la marca va en los ajustes).

## 3.0.0-beta.13 — Beta privada: asistente de configuración rehecho
- **El asistente de configuración inicial, más cuidado:** barra de título con el logo de Agendario y «Asistente de configuración de Agendario», diseño de cristal como el resto de la app, todo centrado y con más margen, y una **barra de progreso** de seis pasos (hecho ✓ · saltado – · paso actual).
- Cada paso abre con su frase: «Ten tu espacio solo para ti…», «No solo de notificaciones se vive.», «Tus contactos son tuyos, pero puede que desees tenerlos a mano en otros servicios.» y «Que no se te pase nada, apúntalo en tu lista de tareas.» (con aviso de que pronto habrá más servicios).
- En el paso del espacio privado solo se ofrece **«Crear espacio privado»** (sin hablar de la segunda clave) y el texto del correo de avisos ya no menciona los fallos de clave.
- Sin cambios en el servidor ni migraciones.

## 3.0.0-beta.12 — Beta privada: correo de avisos y asistente inicial
- **Correo de avisos** (Ajustes › Cuenta). Cada usuario elige su servicio —Fastmail, Gmail u otro servidor SMTP— y la app le pide solo los datos de ese. Fastmail y Gmail usan una contraseña de aplicación. Hay botón de correo de prueba. Si alguien falla 5 veces seguidas con la clave del espacio privado (y cada 5 más), Agendario avisa al correo de la cuenta; el mensaje no lleva claves ni datos privados. Sin migraciones (se guarda por usuario en los ajustes).
- **Asistente de configuración inicial.** En una cuenta nueva (sin contactos) sale solo la primera vez y guía por: espacio privado, correo de avisos, Fastmail/Gmail y Todoist. Todos los pasos se pueden saltar y se repite desde Ajustes › Cuenta › «Abrir el asistente».
- **5 toques en la cabecera:** ahora han de ser seguidos. Un toque en cualquier otra parte (o en un botón de la cabecera) reinicia la cuenta.
- Incluye los arreglos de las betas 10 y 11: ya no sale «sin conexión» al meter la clave en la app, y la banda «BETA» del icono va abajo, a lo ancho. **Hay que instalar la APK nueva** (la compila GitHub Actions al subir la etiqueta).
- Nueva dependencia del servidor: `nodemailer`.

## 3.0.0-beta.11 — Beta privada: banda «BETA» abajo
- **El icono de la beta lleva ahora una banda amarilla «BETA» en la parte inferior**, a lo ancho de todo el icono (antes era una cinta en diagonal arriba a la izquierda que apenas se veía). Se aplica a todos los iconos, incluidos los de cada tema de color. La pone la compilación de la APK; no cambia nada en el servidor ni en la web.

## 3.0.0-beta.10 — Beta privada: arreglo al meter la clave en la APK
- **Arreglado el «sin conexión» al meter la clave en la app.** El servidor no permitía la cabecera nueva `X-Privado` entre las de la APK (CORS), así que en cuanto el espacio se abría, las peticiones se bloqueaban y la app creía estar sin conexión. En la web no pasaba. Sin migraciones.

## 3.0.0-beta.9 — Beta privada: nuevo diseño «marcar y ocultar» y botón Duplicar
- **Giro de diseño del espacio privado: se acabó el cifrado.** Lo privado ahora son tus datos de siempre con una **marca** (privado o más privado). Con el espacio cerrado, el servidor **no los entrega** (ni la lista, ni el buscador, ni las fechas, regalos, apuntes, citas, widgets, avisos del móvil ni exportaciones); con el espacio abierto salen **exactamente igual que los demás, con su candadito**. La ficha de un contacto privado es la ficha normal, con todas sus opciones, su foto y su diseño.
- **Se puede marcar un contacto entero o cosas sueltas**: botón «Hacer privado» en la ficha (arrastra sus fechas, ideas, apuntes y las citas que son solo suyas) y selector «Privacidad» en cada fecha, idea de regalo, apunte o cita (al crearla y al editarla). Lo nuevo de un contacto privado nace privado (se puede cambiar).
- **Lo privado no se sincroniza**: un contacto privado no va a Gmail, Fastmail ni CardDAV, y sus citas privadas no van a ningún calendario ni sus avisos a Todoist. Una cita privada de un contacto normal no se envía al calendario, pero las demás citas del mismo contacto sí. **Lo que ya estaba copiado fuera se queda como está**: Agendario deja de tocarlo y no borra nada de fuera (si quieres quitarlo, lo borras tú allí). Al volver a hacerlo normal se reanuda la sincronización sin duplicar.
- **Claves**: la clave 1 abre «privado»; la clave adicional (opcional) abre también «más privado». Mínimo 4 caracteres; tras 5 fallos hay esperas cada vez más largas. Las claves se guardan solo como huella (argon2). Cambiar la clave adicional ya **no pierde nada** (lo marcado como «más privado» se abre con la nueva). Sin recuperación por correo: si olvidas las claves, lo marcado sigue en el servidor y se podría desmarcar entrando en la base de datos.
- **Con el espacio abierto, nada se guarda en el dispositivo** (ni copia sin conexión, ni cola de cambios, ni caché de pantallas), y al bloquear se vacían las pantallas abiertas y se recalculan los avisos del móvil sin lo privado. Exportar datos y descargar copias de seguridad exigen tener el espacio abierto (llevan todo).
- **Lo cifrado en las betas 3 a 8 deja de poder abrirse** (eran pruebas): si algo importa, vuelve a crearlo y márcalo.
- **Nuevo, para todos: «Duplicar» contacto** (en la ficha): crea «Nombre (copia)» con nombre, empresa, cargo, cumpleaños, teléfonos, correos, webs, direcciones, notas y fechas importantes. No copia historial, apuntes, citas, avisos, regalos, etiquetas ni la foto. Abre la ficha de la copia.
- **Migración 0049** (columnas `private_level` y tabla `private_keys`; valores por defecto, las copias anteriores restauran igual). Sin cambios en la APK aparte de lo de la web.
- Aún no se pueden marcar teléfonos o correos sueltos de un contacto (solo contacto entero, fechas, ideas, apuntes y citas).

## 3.0.0-beta.8 — Beta privada: el contacto privado es uno más de la lista, con su ficha completa, y se arregla el cierre de la app
- **El contacto privado ya no sale aparte.** Con el espacio abierto aparece **en la lista de contactos, en su sitio por orden y con su candado** (azul: privado; rojo: más privado), y con el buscador se encuentra por nombre, empresa, teléfono o correo. Con el espacio cerrado, o con la clave del otro nivel, no hay ni rastro ni hueco. Con una etiqueta elegida o en «Favoritos» no entran.
- **Su ficha completa, que se edita ahí mismo**: teléfonos, correos, webs, direcciones, cumpleaños, notas, fechas importantes, ideas y regalos, apuntes y llamadas. Se puede cambiar el contacto, añadir, editar y borrar fechas, ideas y apuntes; todo se vuelve a cifrar al guardar y el servidor solo ve texto ilegible. Las citas, avisos, relaciones, etiquetas, fotos y adjuntos se conservan cifrados y se cambian al «Hacer normal», que devuelve todo (con los cambios hechos) con las mismas ids. Nuevo en el servidor: `PUT /api/vault/blobs/:id`.
- **Lo privado, mezclado con lo normal en la ficha de un contacto normal**: las fechas privadas entran en «Fechas importantes» ordenadas por cercanía junto a las demás; los apuntes privados, en «Apuntes y llamadas» por fecha; las ideas y los regalados privados, dentro de la misma lista de Ideas / Regalados. Cada uno con su candado. Citas y las listas generales (Regalos, Fechas, Citas) siguen con lo privado debajo; pasan a mezclarse en una próxima beta.
- **Icono beta con una banda «BETA» abajo, a todo lo ancho** (se veía poco en la esquina). También en los iconos por tema y en el monocromo.
- **Arreglado el cierre de la app beta** («Se ha producido un error con Agendario β») al conectar o al ir a inicio: al cambiar el icono del lanzador se buscaba un componente con el nombre del paquete de la beta, que no existe. Ahora usa el nombre correcto y un fallo ahí ya no puede cerrar la app. La versión normal no se veía afectada.
- **Número de versión de la APK beta**: el `versionCode` suma el número de beta (3000008), para que Android ofrezca actualizar de una beta a la siguiente sin desinstalar.
- Sin migraciones nuevas.

## 3.0.0-beta.7 — Beta privada: al día con la 2.10.2 y cinta «BETA» en el icono
- **La beta incorpora todo lo de la versión normal hasta la 2.10.2** (2.9.1, 2.9.2, 2.10.0, 2.10.1 y 2.10.2: widgets nuevos, «Felicitar» en cada fecha, citas más cómodas, bloqueo con PIN, ajustes reorganizados, calendarios que no quieres usar, etc.). Lo de la beta sigue donde estaba: el espacio privado va en Ajustes › Cuenta, justo bajo la privacidad del PIN, y el interruptor del modo prueba ahora está en **Ajustes › Servidor** (solo administrador).
- **Icono de la app beta con una cinta amarilla «BETA»** en diagonal, como la de Agendario Lite (también en los iconos de cada tema de color, y en el monocromo de Android 13+). Solo la lleva la APK beta que compila GitHub Actions; la APK normal no cambia.
- **Migraciones**: se añade la 0048, que repite la de «calendarios ocultos» de la 2.10.2 (con una fecha posterior) para que una base de la beta que ya tenía aplicadas las del espacio privado no se la salte. Sin efecto si la columna ya existe.
- **Bloqueo más a prueba de fallos**: al pasar a segundo plano, si algo falla limpiando lo descifrado, la app ya no se cae por eso. *Si la app vuelve a darte un error al ir a inicio con el espacio abierto, hace falta el registro de Android o una captura.*

## 3.0.0-beta.6 — Beta privada: modo prueba visible, tiempo de desbloqueo y ajustes con la clave adicional
- **Modo prueba visible y con interruptor**: cuando el servidor está en modo prueba (sin sincronizar con Gmail, Fastmail, CardDAV, calendarios ni Todoist, ni copias programadas), se ve una franja ámbar en la cabecera y un aviso en «Acerca de». El administrador lo activa o apaga en **Ajustes › Servidor** sin tocar ficheros ni reiniciar: los programadores lo miran en cada vuelta. Lo que se elige ahí manda sobre la variable `MODO_PRUEBA` del servidor. Al apagarlo, avisa de que se retoman las sincronizaciones externas.
- **Tiempo de desbloqueo configurable** (Ajustes › Espacio privado): se bloquea tras 1, 2, 5 (por defecto), 10, 15 o 30 minutos sin actividad. Se guarda en cada dispositivo. Siempre se bloquea, sin poder desactivarlo, al salir de la app, apagar la pantalla, cambiar de pestaña, cerrar sesión o pulsar el candado.
- **Ajustes con la clave adicional**: al entrar con la clave adicional, Ajustes › Espacio privado solo muestra «Cambiar clave adicional»; quien solo conoce la clave 1 nunca ve que hay dos. Con la clave 1, «Clave adicional» se ve siempre (no hay ninguna marca que delate si existe) y avisa de que **sustituye la que hubiera y se perdería lo suyo**, pidiendo escribir «sustituir» para confirmar. Cambiarla sin perder nada solo se puede entrando con ella.
- **Los 5 toques son en la cabecera** (la barra de arriba): el título, el nombre o la foto del usuario y los huecos cuentan; los botones siguen haciendo lo suyo. Textos corregidos.
- **Nueva cita**: el foco empieza en «Privacidad» (si el espacio está abierto), después «Escribe la cita» y por último el título.
- Sin migraciones nuevas. La APK beta sigue siendo `es.dagarin.agendario.beta`.

## 3.0.0-beta.5 — Beta privada: hacer privado sin perder nada, y lo privado en su sitio
- **«Hacer privado» ya no pierde nada.** Antes de confirmar, Agendario te cuenta lo que tiene el contacto (fechas, ideas y regalos, apuntes y llamadas, citas, avisos, relaciones, etiquetas, historial, fotos y archivos). Todo se guarda cifrado en un solo paquete y solo después se borra de Agendario (sin papelera). **No se toca nada fuera**: Gmail, Fastmail, CardDAV, calendarios y Todoist se quedan como están; Agendario ignora esas copias mientras el contacto es privado (así no vuelven a entrar) y las retoma al volverlo normal, sin duplicar. Al volverlo normal, **vuelve todo como estaba, con las mismas ids**, el historial incluido: lo que se anotó mientras era privado en la ficha cifrada vuelve también.
- **Lo compartido con otras personas** (citas, regalos recibidos, avisos con varias personas) **sigue existiendo para ellas**; del contacto privado solo se guarda y se recompone su parte. Lo que era solo suyo se guarda entero. Si al volver algo ya no se puede recomponer (por ejemplo una cita compartida que se borró), te lo dice.
- **Lo privado se ve en su sitio**, con un candado azul y un borde azul tenue: ideas y regalos, fechas (ficha y calendario de Fechas), citas, apuntes y llamadas, y las listas generales de Regalos y de Citas. Con el espacio bloqueado desaparece sin dejar hueco y no cuenta en los contadores. El recuadro «Privado» de la ficha queda para añadir.
- **«Lo nuevo de este contacto es privado»**: interruptor en el recuadro «Privado» de la ficha. Los apuntes, regalos, citas y fechas nuevos de ese contacto nacen cifrados (se puede cambiar al crearlos).
- **Menos fugas**: al pasar un contacto a privado se retiran sus avisos y citas de las notificaciones del móvil y de la caché de la app; al irse la app a segundo plano se bloquea el espacio.
- **APK beta**: la versión beta de la app es otra aplicación (`es.dagarin.agendario.beta`, «Agendario β») que convive con la normal, sin capturas ni miniatura en «recientes».
- Nuevo: migraciones 0046 (tabla `vault_blobs`, solo texto cifrado) y 0047 (`sync_ignored`, fichas externas que se ignoran).

## 3.0.0-beta.4 — Beta privada: el número de beta se ve
- La versión pasa a llevar el número de beta (`3.0.0-beta.4`) y se muestra completa en el pie de la pantalla, en «Acerca de», en el inicio de sesión y en el título del Changelog, para saber siempre qué entrega estás usando.

## 3.0.0-beta.3 — Beta privada: abrir el espacio privado desde la web del móvil
- En la web del móvil (pantallas estrechas) el espacio privado se abre con **5 toques seguidos, en menos de 3 segundos, sobre el logo** de la cabecera; el título también sigue valiendo. Del segundo toque en adelante el logo no vuelve a navegar. En el ordenador el logo sigue siendo un enlace normal y se usa el atajo de teclado.
- Ajustes › Cuentas › Espacio privado explica el gesto del móvil junto al atajo de teclado.

## 3.0.0-beta.2 — Beta privada: lo privado se ve y se edita completo
- **Elementos privados con todos sus campos.** Un regalo privado muestra su enlace (clicable), precio, estado, ocasión, evento, valoración y notas; una cita, su día, hora, lugar, notas y cómo fue; una fecha, su tipo y día; un apunte o llamada, su tipo, hora, duración, canal y texto. Se editan con el mismo tipo de formulario que los normales, y al devolverlos a «Normal» vuelven con todo.
- **«Privacidad» al crear**, no solo al editar: ideas de regalo, citas, fechas importantes y apuntes o llamadas llevan un selector Normal / Privado / Más privado. Si eliges privado, se guarda directamente cifrado y nunca en claro. Los regalos ya marcados como «Regalado» también pueden pasarse a privado.
- **Nuevo elemento privado** desde el recuadro «Privado» de la ficha: eliges el tipo (regalo, cita, fecha o apunte) y rellenas sus campos de verdad.
- **Diálogos con margen**: cuadros de clave, cambio de clave, creación y ficha de contacto privado ya no quedan pegados a los bordes.
- **Aviso claro sin HTTPS**: el cifrado del navegador solo funciona con `https://` o `localhost`; si no está disponible, se explica en lugar de dar un error genérico.
- Los campos de clave piden a los gestores de contraseñas (Bitwarden, 1Password, LastPass) que no los rellenen ni ofrezcan guardarlos.
- Lo privado nuevo no admite fotos ni archivos adjuntos; las citas privadas no llevan calendario ni avisos del móvil (se pierde también si se pasa una existente).

## 3.0.0-beta.1 — Beta privada: espacio privado cifrado (rama `beta-privado`)
- **Espacio privado opcional**: lo que guardes dentro se cifra en tu navegador o app con tu clave (AES-256-GCM, llave derivada con PBKDF2-SHA256 de 600 000 vueltas). **El servidor nunca ve la clave ni el contenido**: solo guarda texto cifrado. Funciona igual en la web y en la app, y al cambiar de móvil basta con la clave. **Sin recuperación**: si olvidas la clave, lo privado se pierde.
- **Cómo se abre**: en el móvil, **5 toques seguidos** (en menos de 3 segundos) en el título de la cabecera; en la web, un **atajo de teclado** (por defecto Ctrl+Alt+P, Cmd+Opción+P en Mac) que se puede cambiar en Ajustes. Con el espacio abierto aparece un **candado azul** en la cabecera; al pulsarlo se bloquea. Se bloquea solo al salir de la app, al apagar la pantalla, al cerrar sesión o a los 5 minutos sin tocar nada.
- **Crear y cambiar claves**: Ajustes › Cuentas › Espacio privado. Al cambiar una clave se bloquea y hay que volver a entrar con la nueva.
- **Dos niveles (clave adicional, opcional)**: la clave 1 abre el nivel 1; una clave adicional abre los dos niveles. El baúl de claves mide siempre lo mismo y tiene una casilla reservada, tenga o no clave adicional, para que desde fuera no se note si se usa. «Clave adicional» solo aparece tras entrar a mano con la clave 1. Con la clave 1, lo «Más privado» no aparece en ningún sitio.
- **Pasar a privado lo que ya existe**: en regalos (ideas), citas, fechas importantes y apuntes/llamadas, el diálogo de editar lleva un selector **Normal / Privado / Más privado**. Se guarda cifrado y se borra el original (también del calendario si estaba sincronizado). Las fotos y los adjuntos no se pasan. Desde el recuadro «Privado» de la ficha se puede devolver a normal.
- **Contactos enteros privados**: botón «Hacer privado» en la ficha. Se pasan los datos del contacto, sus fechas, ideas de regalo y apuntes; se borra del servidor sin pasar por la papelera (y de Gmail, Fastmail y calendarios en la siguiente sincronización). No se pasan: foto, etiquetas, citas, avisos, regalos recibidos ni relaciones. Se ven en «Contactos privados» (arriba de la lista) con el espacio abierto, y se pueden devolver a normal.
- **Elementos privados nuevos**: recuadro «Privado» en la ficha (notas, regalos, citas y fechas) que solo existe con el espacio abierto.
- **`MODO_PRUEBA=1`** (variable del servidor): no sincroniza con cuentas externas ni lanza copias programadas. La beta se instala con `docker-compose.beta.yml` en una carpeta y puerto aparte (ver `docs/BETA-INSTALAR.md`).
- **Migración 0045** (tablas `vaults` y `vault_items`, también en las copias de seguridad, siempre cifradas).
- Pendiente: ocultar lo privado en avisos, widgets, buscador y sincronizaciones activas, la APK beta y retirar de las copias lo que ya estuviera en claro antes de pasarlo a privado.
## 2.10.2 — Widgets con aspecto de cristal, calendarios de Google a tu medida y avisos más claros al subir ficheros
- **Widgets de Android** (hace falta la APK 2.10.2):
  - **Las fotos de las fichas tienen efecto cristal**: reborde luminoso, reflejo en la esquina y brillo arriba, como un cristal, en Próximas fechas y en Efemérides.
  - **El semáforo destaca más**: punto más grande con aro blanco y resplandor; el rojo (falta regalo) y el ámbar (se acerca) son los más llamativos.
- **Calendarios**:
  - **Reconectar sin borrar**: si una cuenta falla, la fila sale en rojo con un botón **Reconectar**. En **Ajustes** de la cuenta puedes elegir otra vez la cuenta de Google (por ejemplo, tras volver a conectar Gmail) y pulsar **Revisar conexión**, sin perder las citas enlazadas.
  - **El botón «Añadir cuenta» pasa a llamarse «Conectar calendario»** (lo que hace es usar una cuenta que ya tienes enlazada) y se explica en el diálogo.
  - **Elige qué calendarios quieres usar**: al conectar una cuenta (y luego en **Ajustes**) marcas los que te interesan. Los demás no salen al elegir calendario de una cita ni al traer eventos.
- **Subir ficheros grandes**: si Nginx Proxy Manager corta una subida por tamaño, ahora se dice «El fichero es demasiado grande para el servidor…» (y, si tarda demasiado, «El servidor ha tardado demasiado…») en vez de «Error 413». Si lo rechaza Agendario, dice su límite (600 MB las copias, 32 MB lo demás). **Manual y README**: en la configuración de Nginx Proxy Manager se indica el bloque completo de **Advanced** (`client_max_body_size 700m;`, `proxy_request_buffering off;`, `proxy_read_timeout 600s;`, `proxy_send_timeout 600s;`), necesario para importar o restaurar copias.
- Base de datos: columna nueva en las cuentas de calendario (migración 0045; las copias anteriores se restauran igual).

## 2.10.1 — Widgets de fechas con la foto de fondo, reconectar Gmail y enlaces de Maps de la app
- **Widgets de Android** (hace falta la APK 2.10.1):
  - **Próximas fechas con la foto del contacto de fondo** (si la tiene), con el texto abajo sobre un degradado; sin foto, la ficha lisa con sus iniciales.
  - **Letra más grande** en Próximas fechas y en Efemérides.
  - **Una sola columna con menos de 3 casillas de ancho**: una ficha grande por fila, con **un solo evento** si el widget es bajo y **varios apilados** si es alto. Desde 3 casillas de ancho, dos columnas como antes.
  - **Modo lista**: en los ajustes de Próximas fechas y de Efemérides (al colocarlos o con «Reconfigurar») eliges **Fichas** o **Lista** (filas compactas, tantas como quepan).
- **Gmail: reconectar una cuenta cuando Google retira el permiso**: antes la cuenta seguía poniendo «✓ Conectada» y no había botón para arreglarlo. Ahora sale un aviso ámbar con el botón **Volver a conectar**, y cada cuenta tiene un botón **Revisar conexión** que comprueba el permiso en el momento. En la ayuda se explica que, si el permiso caduca a los 7 días, la app de Google estaba «en pruebas».
- **Enlaces de Google Maps copiados desde la app** (`maps.app.goo.gl/…`): ya se reconocen. Esos enlaces traen solo el nombre del lugar, sin coordenadas; ahora Agendario las lee de la página del lugar y, si hace falta, prueba varias formas de buscar la dirección («C.» → «Calle», sin barrio ni código postal).
- **Efemérides**: los botones de las ventanas de editar y de lectura tienen el **efecto cristal** como el resto de diálogos.
- **Importar un fichero cifrado con la contraseña equivocada** ahora dice claramente «Contraseña incorrecta».
- Sin migraciones. Dependencias: sin cambios (`npm audit --omit=dev` limpio; solo quedan versiones mayores).
- **Es necesaria la APK 2.10.1** para los widgets nuevos; el resto funciona en la web y con la APK anterior.

## 2.10.0 — Widgets en fichas con efemérides y fondo de cristal, PIN y huella, «Exportar mis datos» y ajustes reorganizados
- **Widgets de Android** (hace falta la APK 2.10.0):
  - **Próximas fechas** pasa a **fichas** con la **foto del contacto** (o sus iniciales), cuánto falta y el semáforo del regalo, **de la fecha más cercana a la más lejana desde hoy**. Según el tamaño: 2×2 → 1 ficha, 4×2 y 2×4 → 2, 2×6 → 3, 4×4 → 4, 4×6 → 6.
  - **Widget nuevo «Efemérides»**: mismas fichas, con la **foto de la efeméride a toda la ficha** y los años que se cumplen. Se puede quitar la foto en sus ajustes.
  - **Fondo sólido o cristal**, a elegir en cada widget (también en Favoritos y Nueva idea): al colocarlo sale una pantalla de ajustes (sólido o cristal; con cristal, transparencia suave, media o intensa) y se puede volver a abrir **dejando pulsado el widget y eligiendo «Reconfigurar»** (Android 9 o posterior; depende del lanzador del móvil). Por defecto, sólido. Un widget no puede desenfocar el fondo: el cristal es un velo translúcido con borde.
- **Privacidad: PIN y huella (opcional)**: en **Ajustes → Cuenta → Privacidad y bloqueo**. Un PIN de 4 a 8 cifras para abrir Agendario en ese dispositivo y, en la app, **huella o cara**; eliges cuándo se vuelve a pedir (al abrir o tras 1, 5 o 15 minutos) y si se oculta el contenido en «apps recientes» y capturas. Es un bloqueo de pantalla por dispositivo: el PIN no es tu contraseña, no viaja al servidor y no cifra datos. Tras 5 fallos hay que esperar; si lo olvidas, se cierra la sesión y se vuelve a entrar con la contraseña. Llamadas, notificaciones y widgets no piden el PIN.
- **Exportar mis datos** (Ajustes → Datos): fichero `.agendario` con toda tu agenda (contactos y fotos, etiquetas, favoritos, fechas, y a elegir efemérides, regalos, apuntes y citas, avisos y proyectos, deseos), **sin usuarios, ajustes ni sincronización**, con cifrado opcional. Se **importa** en el mismo sitio que la copia de la Lite («Importar un fichero .agendario…»); importarlo dos veces no duplica.
- **Ajustes reorganizados por función**: Cuenta · Contactos (sincronización, Gmail, Fastmail, CardDAV, mensajería) · Fechas (calendarios, calendario para suscribirse, santos) · Avisos y tareas (Todoist, avisos de regalos y gestos) · Datos (exportar e importar) · Apariencia · Servidor (solo admin: usuarios, disco, copias, dirección de las listas de deseos). Los enlaces antiguos siguen llevando a su sitio.
- **Posponer un aviso «Dentro de…»**: un número de minutos, horas, días o semanas; recuerda el último que usaste. Vale en todos los sitios que posponen (también desde la notificación del móvil).
- **Efemérides**: botón **Borrar** también al editar (abajo a la izquierda) y en la vista de lectura, en el mismo sitio.
- **Ficha**: las fechas importantes (cumpleaños, santo y demás) salen **de la más próxima a la más lejana desde hoy**.
- Sin migraciones. Dependencias: sin cambios (`npm audit --omit=dev` limpio; solo quedan versiones mayores). Nuevo en la APK: `androidx.biometric` 1.1.0.
- **Es necesaria la APK 2.10.0** para los widgets nuevos y la huella; el resto funciona en la web y con la APK anterior.

## 2.9.2 — Retoques de las citas, la cabecera web y el widget de fechas
- **«Todas las citas» (Ver más)**: se abre con la **Lista** a la izquierda y como vista inicial; el **Calendario** queda a su derecha.
- **«Escribe la cita»**:
  - El **calendario elegido** se ve más: el trozo del texto se marca con más fuerza y debajo aparece una etiqueta «Calendario: cuenta · nombre ✓». Al escogerlo, la lista se cierra.
  - **Ctrl+Intro** (**⌘+Intro** en Mac) guarda la cita **solo desde este cuadro** (ya no desde el resto de campos); la pista del atajo está justo debajo del cuadro.
- **Web**: se quita el cuadro «Buscar contacto…» de la cabecera. En su lugar, **al pulsar la pestaña Contactos se va siempre directo al cuadro de búsqueda** (también estando ya en Contactos).
- **Widget Próximas fechas (APK 2.9.2)**: la **letra es algo más grande** en todos los tamaños (de 15 a 22 sp); con poca altura caben menos filas, pero se leen mejor.
- Dependencias: sin cambios (`npm audit` limpio; solo quedan versiones mayores sin tocar).

## 2.9.1 — Widgets que se adaptan al tamaño, «Felicitar» en cada fecha, citas más cómodas y buscador en la cabecera web
- **Widgets de Android** (hace falta la APK 2.9.1):
  - **Próximas fechas** se puede **redimensionar**: según el alto que le des caben **2, 4, 6, 8 o 10 fechas** y **la letra crece** con el tamaño.
  - **Favoritos** se reparte en filas y columnas según el tamaño y las **fotos son más grandes** (hasta 112 dp), ajustadas al hueco.
  - Se **quita el widget «Regalo comprado»** (no aportaba nada). Quien lo tuviera puesto lo verá desaparecer; quedan Próximas fechas, Favoritos y Nueva idea de regalo.
- **«Felicitar» en cada fecha importante**: junto a «Regalar» hay ahora un interruptor **«Felicitar»**: si está marcado, a las 9:00 del día llega el aviso con los botones de escribir, llamar o correo (y «Más tarde»). Viene marcado en **cumpleaños y aniversarios** y se puede marcar en cualquier otra fecha (santos, recuerdos…). Es personal de cada usuario. Ya no se limita al cumpleaños.
- **Citas**:
  - El **calendario elegido** se ve claro justo debajo del desplegable (con su cuenta y nombre), o un aviso si la cita se queda solo en Agendario.
  - **Al elegir con Intro, Tab o un clic** (persona, proyecto, calendario o lugar) ese trozo queda **cerrado**: lo que escribas después no vuelve a abrir la lista ni a buscar.
  - **Ctrl+Intro** (**⌘+Intro** en Mac) guarda la cita desde cualquier campo.
- **Efemérides**: el lápiz de «Editar» va ahora **arriba a la derecha** de cada recuadro (se descuadraba en algunas fichas).
- **Web**: la cabecera lleva un **cuadro de búsqueda de contactos** en el centro, siempre que haya sitio. Al entrar en él te lleva a Contactos con el cursor en su buscador.
- **Ficha**: en pantallas estrechas, los botones de las fechas importantes pasan a una segunda línea en vez de salirse.
- Sin migraciones. Dependencias al día (`npm audit` sin avisos; solo quedan versiones mayores por probar).
- **Es necesaria la APK 2.9.1** para los widgets y la felicitación de fechas marcadas; la web y el servidor funcionan con la APK anterior.

## 2.9.0 — Traer eventos del calendario, widgets y felicitación del día en Android, avisos con varias personas y más
- **Traer eventos de un calendario a Agendario** (Ajustes › Calendarios › «📥 Traer eventos»): eliges las fechas y los eventos que quieres (de Fastmail, Google Calendar o CalDAV) y se convierten en citas con su título, hora, lugar, notas y aviso. Los **invitados se emparejan por email con tus contactos**; si no hay invitados, Agendario **sugiere** un contacto según el título y tú lo confirmas. Además, cada calendario puede traer **automáticamente** lo próximo (hoy y los 6 meses siguientes). Las citas traídas quedan **sincronizadas en las dos direcciones**. Los eventos repetidos se omiten (Agendario no tiene repetición) y no se duplican los que ya son citas. *Google Calendar está hecho pero aún sin probar con una cuenta real; Fastmail/CalDAV, probado.*
- **Widgets de Android** (hace falta la APK 2.9.0): **Próximas fechas** (con semáforo: gris si falta mucho, ámbar a ≤30 días sin regalo, rojo a ≤15 sin regalo y verde con el regalo comprado), **Regalo comprado** (con su foto y botón al enlace de la tienda), **Favoritos** y **Nueva idea de regalo**.
- **Felicitar el mismo día** (APK 2.9.0): a las 9:00, «Hoy es el cumpleaños de…», con botones para **escribir** (con la app de mensajería de ese contacto), **llamar** o **mandar un correo**, y **«Más tarde»** (vuelve a avisar a las 3 horas). No envía nada solo. Se activa o apaga en Ajustes › Avisos.
- **Avisos con varias personas**: un aviso puede ir con varios contactos («llamar a Ana y a Luis») y sale en la ficha de todos.
- **Efemérides**: **galería de fotos y archivos** (también PDF) en cada una y botón **«Editar»** directo en cada recuadro.
- **Cumpleaños dentro de «Fechas importantes»** de la ficha: se ve y se edita junto a las demás fechas (con su regalo, emoji y aviso), y se puede quitar. Al editar un contacto ya no aparece en el formulario.
- **Citas**: en las listas de direcciones se ve **si cada una viene de un contacto o del buscador**.
- Los botones de filtro activados («Solo con anotaciones», «Hechos») se ven claramente marcados, en claro y en oscuro.
- Migraciones 0042–0044 (se aplican solas). Dependencias: tar 8.1.8; `npm audit` sin avisos.
- **Es necesaria la APK 2.9.0** para los widgets y la felicitación; la web y el servidor funcionan con la APK anterior.

## 2.8.1 — «Escribe la cita»: el lugar elegido queda escrito con su nombre y ya no se come lo que sigue
- **Al elegir un lugar de la lista** (contacto o dirección del buscador), en la línea queda escrito **su nombre** en vez de lo que habías tecleado a medias («Tecnovis» → «Tecnovisión»).
- **Arreglo**: después de un lugar, lo que escribías a continuación («con Mar…») se marcaba en rojo como parte del lugar y no salía la lista de personas. Ahora el lugar termina donde debe, la persona se marca aparte y su lista sale bien.
- **Citas**: el botón **«Borrar»** de la ventana de editar cita va ahora a la **izquierda**, separado de Cancelar y Guardar.
- **Citas**: en «Un contacto» del lugar, el grupo de delante se llama **«Participantes de la cita»** (antes decía «del proyecto»).
- **Llamadas y apuntes** (ficha): «Solo con anotaciones» y el desplegable de proyectos van **en la misma fila que «Añadir llamada» y «Añadir apunte»**, y al filtrar sale cuántas quedan («6 de 18»).
- Sin migraciones. Solo cambia la web (y el lector compartido); la APK 2.8.0 funciona igual.

## 2.8.0 — Fotos (descargar y reutilizar), citas con «Ver más» y calendario, y «Escribe la cita» más fino
- **Descargar la foto de un contacto en la mayor resolución**: en el visor de la foto (toca la foto en la ficha), botón **«Descargar foto»**. Desde ahora Agendario guarda además la imagen original (hasta 4096 px) para esto; las fotos subidas antes se descargan con el tamaño que ya tenían guardado. En la app se abre con el visor del móvil para guardarla. La foto que se envía a Gmail, Fastmail o CardDAV no cambia.
- **Reutilizar la foto de otro contacto**: **«Usar la de otro contacto»** en el visor de la foto, y un botón **«Foto de otro contacto»** en la ficha cuando aún no tiene foto. Eliges el contacto, encuadras la foto y queda como copia independiente (si luego cambias la de uno, la otra no se toca). El recorte de fotos ahora conserva más resolución.
- **Foto de la empresa por defecto**: al **crear** un contacto sin foto cuya empresa es otro contacto de Agendario, se le pone una copia de la foto de la empresa. Después puedes cambiarla o quitarla.
- **«Escribe la cita»**:
  - Los **nombres largos** se leen enteros («con Josep Salada y Fernando Flores», con comas o sin espacios).
  - El **título queda limpio**: ya no se cuelan palabras de enlace («dentro», «a», «el día»…) y «el día 23 de diciembre» se entiende entero.
  - **Calendario por texto**: «en el calendario Trabajo», «al calendario Familia» o «calendario Trabajo». Se marca en la línea, sale la lista de calendarios al escribirlo y se rellena «¿En qué calendario se guarda?» con ✓. Si no existe, te avisa; si hay dos con el mismo nombre, eliges.
  - **✓ en «Empieza» y «Acaba»** (en «Desde» y «Hasta» si es todo el día).
  - La lista de **direcciones de las personas de la cita** solo sale mientras no hay un lugar escrito, y el botón **«Un contacto»** enseña primero los contactos de la cita.
  - El botón **«Borrar»** pasa a la izquierda del cuadro, separado.
- **Citas: 4 en pantalla y «Ver más»**, tanto en Fechas como en la ficha del contacto (solo las de esa persona), en próximas y pasadas (las próximas, las más cercanas primero). La ventana «Todas las citas» tiene dos vistas: **Calendario** (los días con cita llevan un punto, azul las futuras y gris las pasadas; con varias, su número entre paréntesis; al pulsar un día salen sus citas) y **Lista** (empieza en hoy, con fecha de inicio a elegir, botones **Hoy** y **Solo futuras** y desplegable de **Proyecto**).
- **Llamadas y apuntes**: botón **«Solo con anotaciones»** y desplegable para filtrar **por proyecto**.
- **Arreglo**: al pulsar fuera de una ventana (p. ej. «Nueva cita») la ficha podía quedarse sin desplazarse. El bloqueo del fondo ahora se cuenta y se libera siempre.
- Dependencias: sin cambios (`npm audit --omit=dev` limpio; las versiones mayores —Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7…— siguen pendientes de probar aparte).
- Sin migraciones. Cambian el servidor y la web; la APK de la 2.7.x funciona igual (instala la nueva para tener las mismas pantallas en el móvil).

## 2.7.2 — «Escribe la cita» sin tarjeta: lo entendido se marca en la línea y se rellena el formulario con ✓
- **Se acabó la tarjeta «Así va quedando la cita».** Ahora todo ocurre en dos sitios: **en la propia línea que escribes** y **en los campos del formulario**.
- **Lo entendido se marca en la línea**, con un color por tipo: el **día y la hora** (azul), los **nombres de las personas** (índigo; ámbar si no encuentra a esa persona o hay que elegir entre varias), el **proyecto** (violeta) y el **lugar** (rosa; ámbar si falta elegirlo).
- **Cada campo del formulario lleva una ✓** cuando se ha rellenado con lo que escribiste: el título, **Cuándo** (✓ día, ✓ hora, ✓ duración), **Proyecto**, **Con quién** y **Dónde**. Si cambias un campo a mano, la ✓ desaparece y el texto deja de tocarlo.
- **Varias personas en la misma línea**: «con Josep y Marta», «con Josep, Marta y Ana» o «con josep y marta». Cada nombre se reconoce, se marca y se busca por separado, y cada uno tiene su lista al escribirlo.
- **Lista de sugerencias debajo de lo que escribes** (nombres, proyecto y lugar) y **manejable con el teclado en el ordenador**: **↑ ↓** para moverte, **Tab** (o Intro) para elegir y **Esc** para cerrarla (sin cerrar la ventana). El nombre elegido queda escrito completo y marcado en la línea. En el móvil, toca la sugerencia.
- Los avisos que antes ocupaban la tarjeta (día que no cuadra, fecha pasada, «¿Qué “Josep”?», «no encuentro a…», dónde exactamente) salen ahora como **líneas cortas bajo el cuadro**, solo cuando hay algo que decidir.
- El cuadro de texto crece con lo que escribes (ya no se corta una frase larga).
- Dependencias: Hono 4.13.26 (parche); `npm audit --omit=dev` limpio. Las versiones mayores (Capacitor 9, react-router 8, Vite 8, TypeScript 7…) siguen pendientes de probar aparte.
- Sin migraciones. **Solo cambia la web**: la APK de la 2.7.0 funciona igual; instala la de esta versión para tener la misma pantalla en el móvil.

## 2.7.1 — «Escribe la cita» se va montando a la vista, y la empresa va antes que sus trabajadores
- **La cita se compone a la vista mientras escribes.** Debajo del cuadro «Escribe la cita» aparece una tarjeta «Así va quedando la cita» con **Título, Día, Hora, Duración, Personas, Proyecto y Lugar**, cada uno con su etiqueta. Lo entendido sale con una ✓; lo que aún no, en gris y con una pista de qué decir («di la hora: “a las 10:30”…»). Se actualiza letra a letra; no hay que pulsar «Entender».
- **Personas como fichas** con su foto (o iniciales): «con Josep y Marta» da **dos fichas**, cada una con su ✕ para quitarla. Si un nombre sirve para varios contactos, pregunta «¿Qué “Josep”?» allí mismo y eliges con un toque.
- **El formulario de debajo se rellena solo**, a la vez que la tarjeta: título, día y hora, personas, proyecto y lugar. **Lo que cambies a mano ya no se toca** desde el texto (si cambias la hora en el formulario, el texto deja de moverla). Si quitas en el formulario a una persona que salió del texto, no vuelve. El botón «Rellenar la cita» ya no existe; hay un «Borrar» para vaciar el texto.
- **El lugar es un campo más y se busca mejor**: desde que escribes «en …», la tarjeta busca en tus contactos **y en el buscador de direcciones** a la vez y te enseña dos listas, «En tus contactos» y «Direcciones del buscador», para elegir al momento (antes solo miraba contactos, y el resultado salía al final).
- **La empresa va antes que sus trabajadores.** Al buscar un lugar (en «Escribe la cita», en «Cita rápida» y en el botón «Un contacto»), si hay un contacto que es esa empresa, sale el primero; después, las personas que la tienen como empresa. El mismo orden (nombre igual → empieza por → contiene → el resto) vale ya para el buscador de contactos de toda la app (el que se abre para elegir una persona).
- Dependencias: sin cambios (`npm audit --omit=dev` limpio); las versiones mayores (Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7…) siguen pendientes de probar aparte.
- Sin migraciones. **Solo cambia la web**: la APK de la 2.7.0 funciona igual; instala la de esta versión para tener la misma pantalla en el móvil.

## 2.7.0 — citas escritas con tus palabras, avisos que se pueden terminar y «Sincronizar todo ahora»
- **Escribe la cita** (arriba del formulario de cita nueva): escribe, por ejemplo, «El martes 23 a las 10:30 cita de 1 hora con Josep para el proyecto Integración en Tecnovisión» y Agendario lo entiende: **día y hora, duración, personas, proyecto y lugar**. Te enseña lo entendido para que lo revises y, al pulsar **Rellenar la cita**, pasa al formulario (todo se puede retocar). Se lee en tu propio aparato: **sin IA y sin enviar nada fuera**.
  - Entiende «hoy», «mañana», «pasado mañana», «el martes», «el próximo viernes», «el 23», «23 de diciembre», «23/12», «dentro de 3 días»; horas como «a las 10:30», «a las 5 de la tarde», «a las 10 y media», «de 10 a 11»; duraciones como «de 1 hora», «hora y media», «45 minutos»; y «todo el día».
  - Si dices un día de la semana que no cuadra con el número (el 23 de diciembre de 2026 es miércoles, no martes), **te pregunta cuál querías**.
  - **Personas**: al escribir «con…» salen los contactos que coinciden y los eliges con un toque; si hay varios «Josep», te los enseña. Se pueden poner varios («con Ana y Luis»).
  - **Proyecto**: al escribir «proyecto…» salen los que coinciden; si no existe, te avisa.
  - **Lugar** con «en…»: busca también entre tus contactos (un restaurante, un local). «**en su casa / su oficina**» usa la dirección de la persona de la cita; «**en casa de Josep**», la de ese contacto; «**en mi casa / mi oficina**», la de tu propio contacto; «**en el trabajo / en la oficina**» mira entre todos los de la cita y, si hay varias, te deja elegir. Si falta la dirección, te lo dice en vez de inventarla.
- **Cita rápida** (pestaña Citas de Fechas): abre la cita ya con el cuadro «Escribe la cita» activo, sin elegir antes ningún contacto.
- **Elegir varias personas a la vez** (citas, proyectos, regalos recibidos y efemérides): buscas, filtras por **etiqueta** si quieres, **marcas** y suben a la lista de «Elegidos»; puedes quitar uno por error y confirmas con **Añadir seleccionados** (o Cancelar).
- **Citas**: lo primero que se pregunta es el **proyecto**, así que al elegir personas salen antes las de ese proyecto. El **lugar** también se puede elegir **entre tus contactos** («Un contacto»): se pone su nombre y su dirección (con coordenadas si las tiene) y te ofrece añadirlo a la cita.
- **Avisos**: al abrir un aviso para editarlo ya están **Hecho**, **Posponer…** (en 1 hora, mañana, en una semana u **otro día y hora**) y **Reabrir**; se reflejan en Todoist si el aviso está enlazado. Nueva pestaña **✓ Hechos** en Avisos y botón **Hechos** en la ficha de cada contacto, con **Reabrir**. Los hechos **se guardan para siempre** (más adelante habrá forma de purgarlos).
- **Notificación de aviso (app)**: botón nuevo **Otro día…**, que abre la ventana de posponer de ese aviso.
- **Sincronizar todo ahora** (Ajustes → Sincronización): un botón que lanza de una vez los contactos con Fastmail/CardDAV, Gmail, los calendarios y Todoist, y te dice cómo ha ido **cada vía** (con el error concreto si alguna falla). Ojo: lo que tarda después en llegar al móvil (los contactos en WhatsApp, por ejemplo) depende de la sincronización propia de Google o de DAVx5, que Agendario no puede forzar.
- Dependencias: tar 8.1.7, lucide-react 1.91 y Capacitor 8.7; `npm audit --omit=dev` limpio. Las versiones mayores (Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7…) siguen pendientes de probar aparte.
- Sin migraciones. **Instala la APK de esta versión** para el botón «Otro día…» de las notificaciones; el servidor funciona igual con la anterior.

## 2.6.2 — aviso claro cuando falla el buscador de direcciones y arreglos de pantalla
- **Buscador de direcciones**: si el servicio de búsqueda (Photon) no responde, sale una **ventana con un icono de error** que explica que no es culpa tuya, que lo intentes de nuevo dentro de unos minutos o que busques el sitio directamente en el mapa. Sale una vez; si sigues escribiendo, queda solo el aviso pequeño. No hay buscador de respaldo.
- **Ficha en plegables y tablets en vertical** (app, de 600 a 720 px de ancho): la lista y la ficha ya no salen a la vez cuando la ficha no cabe; las dos columnas empiezan en 720 px.
- **Ficha en móviles estrechos**: con el distintivo de avisos, el nombre ya no se corta (en pantallas estrechas el distintivo muestra solo el número), y las direcciones de webs, redes y correos pasan entera a la línea siguiente en vez de partirse a media palabra.
- Dependencias: postgres 3.4.11 y tar 8.1.6; `npm audit --omit=dev` limpio. Las versiones mayores (Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7…) siguen pendientes de probar aparte.
- Sin migraciones. **Instala la APK de esta versión** para el arreglo de plegables; el servidor funciona igual con la anterior.

## 2.6.1 — traer los datos de Agendario Lite y desplegables nuevos
- **Traer de Agendario Lite** (Ajustes → Sincronización, en la web y en la app): eliges el fichero de copia de la Lite, escribes su contraseña, ves lo que trae y confirmas. **Solo añade datos a tu usuario**: no borra ni cambia nada de lo que ya tenías. Importar dos veces el mismo fichero no repite nada. Las personas que ya estuvieran en tu agenda se juntan en **Duplicados**.
- **Desplegables nuevos**: todos los de la web y la app (tipo de llamada, mes, avisos, calendario, ordenar, Ajustes…) tienen ya el mismo estilo, en claro y oscuro.
- **Arreglo**: no se podía subir una copia de seguridad de más de 32 MB para restaurarla. Ahora admite hasta 600 MB.
- Dependencias sin cambios (`npm audit --omit=dev` limpio); las versiones mayores (Capacitor 9, react-router 8, Hono 5, Vite 8, TypeScript 7…) siguen pendientes de probar aparte.
- Sin migraciones. La APK de la 2.6.0 sigue funcionando; **instala la de esta versión** para tener en el móvil los desplegables nuevos y «Traer de Agendario Lite».

## 2.6.0 — avisos de regalos a tu manera, proyectos con color y varios arreglos
- **Avisos de regalos por comprar (app)**: **una notificación por persona, con su foto** (o sus iniciales), que abre su ficha. Solo saltan a **30, 15 y 7 días** (como mucho un día tarde).
- **Ajustes → Avisos** (nuevo, en la app): apagar o encender cada aviso y elegir los plazos.
- **Semana del cumpleaños sin regalo**: sigue avisando a diario, ahora con el botón **No avisar más** (solo para ese cumpleaños).
- **Proyectos con emoji y color** (opcionales): se ven en la lista, en el proyecto, en sus llamadas, citas y avisos y al elegirlo.
- **Elegir proyecto**: desplegable nuevo, más compacto, con el color y el emoji de cada uno.
- Al crear un **aviso o una cita desde un proyecto**, salen primero sus **participantes**; al buscar, se busca en todos los contactos.
- **La ficha en PDF lleva la portada**, además de la foto (casilla «Foto y portada»).
- **Arreglo**: los marcados **No regalar** salían en el aviso de cumpleaños de la semana.
- **Arreglo**: el aviso de regalos podía saltar fuera de plazo (por ejemplo, a 9 días).
- **Arreglo**: al compartir desde Amazon u otra app, al guardar se acababa en la pantalla principal del móvil. Además, el botón de Mis deseos dice «Guardando…».
- **Arreglo**: el **.vcf exportado perdía la jerarquía de las etiquetas**; ahora lleva la ruta («Personales › Club») y al importar se reconstruye.
- **Arreglo**: al recortar una foto o portada, en el móvil podía quedarse parado hasta tocar la pantalla.
- **Arreglo**: la guía para recortar la portada ya no marca el botón «Editar», que no existe ahí.
- Dependencias: Hono 4.13.24, TanStack Query 5.108.7, lucide-react 1.89; `npm audit --omit=dev` limpio; las versiones mayores (Capacitor 9, react-router 8, Vite 8, TypeScript 7…) siguen pendientes de probar aparte.
- Migración nueva (0041), automática al arrancar. Las copias de versiones anteriores se restauran igual. **Instala la APK de esta versión**: los avisos de regalos y el arreglo de compartir van en la app; con la anterior el servidor sigue funcionando.

## 2.5.0 — Proyectos, avisos puntuales en el móvil y regalos con antelación
- **Proyectos** (nuevo, en el menú): una bitácora para seguir un asunto. Cada proyecto tiene nombre, descripción, **participantes**, estado abierto o cerrado y, dentro, por fecha, las **citas**, **llamadas**, **apuntes** y **notas sueltas**. Tiene buscador, **pendientes** (avisos del proyecto, que van a Todoist si lo usas) e **informe en PDF**.
- **Enlazar con un proyecto** al escribir una llamada o apunte (también en la pantalla de al colgar) y al crear una cita. Si la persona no participa, se pregunta: «Añadir al proyecto» o «Es puntual».
- **Avisos y citas a su hora (app)**: Android podía retrasar las notificaciones varios minutos porque la app no tenía el permiso de alarmas exactas. Ahora lo trae; si tu móvil lo tiene denegado, en **Avisos** y en **Citas** sale un botón para permitirlo.
- **Regalos sin comprar (app)**: notificación **30, 15 y 7 días antes** de una fecha con regalo que no esté como «comprado» ni «regalado».
- **Citas**: en «Avisarme», nueva opción **Personalizado…** (minutos, horas o días, hasta 30 días).
- **Modo Colorido**: «Compartir» usa el icono de compartir en azul claro en vez de 📤.
- **Arreglo importante**: **combinar duplicados fallaba desde la 1.6.0** («Error interno»). No se perdía ningún dato: la combinación simplemente no se hacía.
- **Arreglo**: al combinar dos contactos, los **avisos** del que se elimina pasan ahora al que se queda.
- Manual al día, con un capítulo nuevo de Proyectos.
- Dependencias: `npm audit --omit=dev` limpio; las versiones mayores (Capacitor 9, react-router 8, Vite 8, TypeScript 7, postgres 4…) siguen pendientes de probar aparte.
- Migración nueva (0040), automática al arrancar. Las copias de versiones anteriores se restauran igual. **Instala la APK de esta versión**: Proyectos, los avisos puntuales y los de regalos van en la app; con la anterior el servidor sigue funcionando.

## 2.4.2 — foto en todos los avisos, «Sin conexión» en la cabecera y varios arreglos
- **Foto del contacto en las notificaciones (app)**: los **avisos** (llamar, escribir, etc.) no llevaban foto nunca y las **citas** solo la llevaban si ya se había guardado antes. Ahora la app baja la foto de cada contacto con avisos o citas **en cuanto recibe la lista**, y vuelve a intentarlo justo antes de mostrar el aviso. Si el contacto no tiene foto, salen sus iniciales.
- **«Sin conexión» pasa a la cabecera**: el aviso ya no tapa la fila de etiquetas. Es una **píldora roja con «Sin conexión» en dos líneas**, a la izquierda de la cabecera (entre tu foto y el nombre de la sección; también en la web). Al pulsarla sale la ventana de siempre y, arriba, **cuántos cambios hay sin enviar**. Mientras se envían sale en ámbar («Enviando cambios»); si el servidor rechaza alguno, en rojo («Cambios fallidos»).
- **Etiqueta de un dato** (teléfono, email, dirección): la lista «Asociar a la etiqueta» salía **cortada y no se podía desplazar**. Ahora se abre por encima de todo, con su propio desplazamiento, y no queda tapada por la barra inferior.
- **Regalos regalados**: ahora se puede **cambiar el nombre** al editarlos (por si te equivocaste).
- **Citas**: «Avisarme» y «¿En qué calendario se guarda?» van justo **debajo de Empieza/Acaba**, antes de «Con quién».
- **Editar teléfonos, emails y webs sin conexión**: la ficha guarda ahora también la copia local del contacto al cargarlo y actualiza la caché al instante, para que lo editado sin conexión se vea y llegue al servidor al volver.
- **Manual y landings** rehechos con las pantallas actuales.
- Dependencias: tar 8.1.5; `npm audit --omit=dev` limpio; versiones mayores (Capacitor 9, react-router 8, Vite 8, TypeScript 7…) siguen pendientes de probar aparte.
- Sin migraciones nuevas. La APK de esta versión es **recomendable** (la foto de los avisos es de la app); el servidor funciona con la anterior.

## 2.4.1 — retoques de la ficha, Regalados en dos columnas y modo sin conexión más completo
- **Título de cada pestaña en la app (móvil)**: Contactos, Regalos, Fechas y Avisos salen siempre arriba, **centrados y en tamaño grande**, dentro de la cabecera (ya no hay un título aparte ni uno pequeño que aparece al subir).
- **Ficha del contacto**: textos más grandes y con más espacio entre filas en Teléfonos, Emails, Otros y Webs; los botones de **Editar y Borrar** quedan bien alineados con su dato y separados entre sí.
- **Webs y redes**: pasa a ser un **recuadro aparte**, justo debajo del de teléfonos, emails y otros (ya no va dentro del de Direcciones).
- **Asa para ordenar**: ahora **se puede mover también hacia arriba** (antes solo hacia abajo) en teléfonos, emails, webs y direcciones. Además es **más grande** y está alineada con el nombre del dato, para no pillar el texto al cogerla con el dedo.
- **Ventana de añadir o editar teléfono, email o web**: el desplegable de «Tipo» se cortaba y solo enseñaba un par de opciones; ahora se ve entero. Lo mismo para el selector de cuentas de Gmail al editar una etiqueta.
- **Regalos → Regalados**: la tarjeta pasa a **dos columnas**, como Ideas (el regalo con su foto a la izquierda y la persona a la derecha, que lleva a su ficha). Bajo la persona sale **a qué fecha corresponde el regalo** («Cumpleaños 2026 · 29 ago 2026»); el precio va bajo el título y los textos, estrellas y notas ocupan todo el ancho debajo.
- **Notificaciones de citas (app)**: ahora llevan la **foto del contacto**. La app guarda las fotos de los contactos con avisos y citas cada vez que sincroniza.
- **Modo sin conexión**: el aviso «trabajando en local» pasa **arriba, bajo la cabecera**, y ya no estorba; se arregla el **error al guardar un dato de la ficha sin conexión** (se guardaba, pero salía un error); y ahora se pueden **poner y quitar etiquetas de un contacto sin conexión** (con las etiquetas que ya existen; crear una nueva sigue necesitando conexión).
- **Desplegables** (por ejemplo el mes del cumpleaños): en modo claro se veían planos; ahora tienen borde, degradado y sombra.
- Sin migraciones nuevas. La APK de esta versión es **recomendable** (título de pestañas, foto en las citas y arrastre son de la app), pero el servidor funciona con la anterior.

## 2.4.0 — ficha y «Editar» rehechas, modo sin conexión que guarda de verdad
- **Ficha del contacto**: casi todo se cambia ya desde la propia ficha. **Teléfonos, Emails y Webs y redes** llevan junto a cada dato **Editar**, **Borrar** y un **asa ⠿** para subirlo o bajarlo arrastrando, y un botón **Añadir** que sale siempre (también cuando no hay ninguno). «Webs y redes» se ve siempre.
- **Pestaña «Otros»**: apodo y nombre en el móvil se editan ahí mismo, con su botón de editar.
- **Asa para ordenar** (también en las **direcciones**): arrastre propio que funciona igual con ratón y con el dedo, **en la web y en la app** (antes en la app no se podían reordenar las direcciones). Mientras arrastras, la tarjeta te sigue y la de destino se marca; sin flechas. Con el teclado: flecha arriba/abajo sobre el asa.
- **Botón «Editar»** de la ficha: ahora está en la fila de abajo, justo antes de **Historial**. En pantallas estrechas la fila pasa a dos líneas.
- **Pantalla «Editar contacto» (y «Nuevo contacto»)**, más corta: nombre, apellidos, nombre a mostrar, apodo, cumpleaños, empresa (con buscador) y cargo; después **«Nombre en el móvil»** y **«Notas»**. Teléfonos, emails, webs, direcciones, etiquetas y foto se cambian en la ficha (la foto, pulsándola). Al crear un contacto, al guardar entras en su ficha para añadir esos datos.
- **Modo sin conexión**: lo que guardas sin conexión **se ve al momento** (llamadas y apuntes, favorito, preferencias, ideas de regalo, regalos recibidos) y ya no da error al guardar. Editar o borrar algo creado sin conexión cambia el alta pendiente. Si se sube un archivo sin conexión se guarda el texto y se avisa de que los archivos necesitan conexión.
- **Arreglo**: al volver la conexión, el envío de los cambios pendientes podía ejecutarse dos veces a la vez y **duplicar apuntes**.
- **Aviso «trabajando en local»**: ya no tapa su propia ventana (se oculta mientras está abierta) y queda por debajo de cualquier otra.
- **Icono de Regalario**: fondo índigo fijo (en modo oscuro quedaba lavanda).
- Sin migraciones nuevas. La APK de esta versión es **recomendable** (todo lo anterior también vale en la app), pero el servidor funciona con la anterior.

## 2.3.2 — arreglos de ventanas y mapa, aviso sin conexión y retoques de diseño
- **Arreglo**: al **editar o añadir una cita** (y cualquier otra ventana abierta desde el recuadro de la ficha) la ventana salía recortada dentro del recuadro y no se podía usar. Ahora todas las ventanas se abren a pantalla completa, por encima de todo.
- **Arreglo del mapa «Ubicar en el mapa»** en la app: el mapa seguía sin verse (el recuadro del mapa se quedaba sin alto por una regla de cristal) y «Estoy aquí» no mostraba nada. Corregido, y el mapa se ajusta solo si cambia el tamaño de la ventana.
- **Trabajando en local**: si no se puede conectar con el servidor, sale un aviso pequeño abajo, «No se ha podido conectar con el servidor, trabajando en local». Al tocarlo explica qué pasa, qué se puede hacer sin conexión, que los cambios se envían solos al volver y que, si alguien cambia lo mismo mientras tanto, puede haber conflictos. Tiene «Reintentar ahora» y la lista de cambios pendientes. Los cambios que el servidor rechace ya no se pierden en silencio: quedan en una lista «No se pudieron enviar», con el motivo.
- **Regalos**: la tarjeta de cada idea (pestaña Ideas) pasa a **dos columnas**: el regalo a la izquierda y la persona a la derecha, cada uno con su imagen. Bajo la persona sale su **próxima fecha con regalo** («Cumpleaños · 29 ago, dentro de 265 días») o «Sin fechas con regalo». Al tocarla se abre su ficha.
- **Botón de regalo de las fechas importantes**: ahora dice **«Regalar» / «No regalar»**. En Minimalista usa el color del tema y un icono de línea; el ámbar y el 🎁 de color quedan para Colorido.
- **Modo Colorido**: los iconos de botones y pestañas (llamar, WhatsApp, compartir, historial, portada, borrar, correo…) salen como **emoji**, no como siluetas con color; en modo oscuro llevan un halo claro para que se vean. En Minimalista no cambia nada.
- **Cabecera de la web**: en la sección de Regalos muestra el icono de **Regalario** y «Regalario · by Agendario».
- **Direcciones**: los botones de tipo (Casa, Trabajo, Particular…) y «Otro tipo…» son de cristal; en la web «Otro tipo…» va en la misma fila si cabe y en el móvil, si no cabe, baja a todo el ancho. Además, en la web puedes **reordenar las direcciones** de la ficha arrastrándolas o con los botones subir y bajar.
- **Retoques**: más margen lateral en las tarjetas «Minimalista / Colorido» de Ajustes, y la flecha de plegar de «Llamadas y apuntes · Citas» es un botón de cristal.
- **Web de Agendario**: enlace visible a **Regalario** en el menú, en el bloque de listas de deseos y en el pie.
- Sin migraciones nuevas. La APK de esta versión es **recomendable** (el mapa y el aviso sin conexión son de la app), pero el servidor funciona con la anterior.

## 2.3.1 — coherencia de la interfaz, direcciones y perfiles desde otras apps, espacio en disco
- **Estilo de los iconos** (Ajustes → Apariencia): **Minimalista** (por defecto: todos los iconos de línea, en el color del tema) o **Colorido** (cada icono con su color, también los que ahora son de línea). Se guarda en cada dispositivo.
- **Botones de borrar** iguales en toda la app: icono de papelera, tonos rojos, a la derecha y siempre con confirmación.
- **Ficha del contacto**: Teléfonos/Emails/Otros y Llamadas y apuntes/Citas son ahora una sola pieza de cristal con su panel; los botones de arriba (Llamar…Compartir, Historial, Portada, Borrar) y los de añadir tienen cristal y sombra, y los de añadir dicen **«+ Añadir llamada»**, **«+ Añadir apunte»**, etc. En la web con pantalla baja la cabecera ocupa menos. El formulario de editar contacto también tiene los botones en cristal.
- **Regalos**: más cristal en los botones de la pestaña Regalar; en **Ideas** la barra de filtros es de cristal y hay un filtro **Comprados**; el contacto sale en una línea propia, encima del estado; nuevo código de colores: **rojo** = idea sin asignar, **amarillo** = idea asignada, **verde** = comprado, **azul** = regalado o recibido; en **Regalados** sale el botón de la tienda cuando hay enlace.
- **Compartir desde Google Maps → «Guardar dirección»** (móvil): eliges el contacto y el tipo (casa, trabajo, otro) y ajustas el punto en el mapa. En cualquier dirección hay además **«Pegar enlace de Google Maps»** (web y app).
- **Compartir un perfil de Instagram, Facebook, LinkedIn, X o TikTok** (solo móvil) lo guarda como web del contacto, con el nombre de la red y **sin los códigos de seguimiento**. Si ya hay una web con esa etiqueta, preguntará si reemplazar o añadir; si el enlace no es de un perfil (reel, publicación…) ofrece guardarlo como web normal o cancelar.
- **Espacio en disco** (Ajustes → Copias, solo administrador): total, libre y desglose (base de datos, fotos, adjuntos, copias…). Si queda menos del % que elijas (10 % por defecto) aparece un **aviso en la cabecera** y una **notificación en Android**.
- **Calendario de Google**: arreglado el error «invalid start time» al editar una cita; si Google rechaza un cambio ahora se ve el motivo y hay botón **Reintentar**. Los textos de ayuda indican la ruta correcta (**Ajustes → Aplicaciones externas**), y al añadir una cuenta de calendario se elige el tipo (Gmail, Fastmail, CalDAV) en un desplegable.
- **Mapa «Ubicar en el mapa»**: arreglado el mapa en blanco en la app y el error de «Estoy aquí» (la app pide ahora el permiso de ubicación).
- Sin migraciones nuevas. Dependencias revisadas: sin avisos en el servidor; quedan avisos solo en herramientas de desarrollo y versiones mayores (Capacitor 9, TypeScript 7…) que se dejan para otra versión. **Para ver los cambios del móvil hay que instalar la APK nueva.**

## 2.3.0 — Google Calendar para las citas y revisión de cristal
- **Google Calendar como calendario de las citas** (Ajustes → Sincronización → Calendarios → Añadir cuenta → **Google Calendar**). Usa las cuentas de Gmail que ya tienes en Sincronización: al añadir la cuenta **te sugiere reutilizar la que ya tienes enlazada** (igual que con Fastmail), sin volver a poner contraseñas. Eliges el calendario de Google al crear la cita y puedes moverla de uno a otro.
- **Funciona igual que con Fastmail**: cambias la cita en Agendario y cambia el evento; cambias el evento en Google y cambia la cita (cada pocos minutos). Si borras la cita se borra el evento; si borras el evento, la cita se queda sin calendario. **Sin invitaciones**: las personas van en la descripción. Solo se tocan los eventos que crea Agendario y se respeta lo que añadas tú en Google.
- **Hace falta un permiso nuevo de Google**: las cuentas de Gmail ya conectadas no lo tienen. En Ajustes → Sincronización, en cada cuenta, aparece **«📆 Añadir permiso del calendario»**; se acepta en Google y listo (los contactos siguen igual). Solo pide ver tus calendarios y gestionar eventos, no todo tu calendario. El administrador debe tener activada la **Google Calendar API** en el proyecto de Google Cloud.
- **Revisión de cristal en toda la app** (web y móvil): botones de acción, campos de texto, **cuadros de selección** (desplegables), ventanas, menús y selectores flotantes con el mismo cristal. Todo usa los colores del **tema de color** elegido (se han pasado a variables las sombras que llevaban el índigo fijo) y se ve bien en claro y oscuro.
- **Botón «Adjuntar»** de las citas en cristal.
- **Lista de Contactos en la web**: al pasar el ratón por un contacto **se levanta toda la fila** (casilla y botones incluidos, ya no cambian de color por zonas); si el contacto está marcado, **toda la fila** cambia un poco de color.
- **Flechas de las bandas** (etiquetas de Contactos, pestañas de Regalos, Fechas y Ajustes): ahora son el **remate de la banda**: llegan hasta el canto, copian su curva y el texto ya no se ve pasar por los lados; la flecha está **centrada** en su píldora.
- **Pestañas de Ajustes** con la misma banda de cristal que Regalos y Fechas (la cabecera estaba descuadrada en la web).
- Nueva migración de base de datos (0039: cuenta de Google de cada calendario); las copias anteriores siguen restaurando. Dependencias revisadas: sin avisos de seguridad y solo quedan versiones mayores (no se tocan). **Para ver los cambios del móvil hay que instalar la APK nueva.**

## 2.2.1 — retoques de las citas
- **Citas en dos columnas**, en **Fechas → Citas** y en la pestaña **Citas** de cada ficha: a un lado las **próximas** (la primera en llegar, arriba) y al otro las **pasadas** (la más reciente, arriba), ahora **todas** y siempre a la vista, agrupadas por día. En pantallas estrechas se apilan: primero las próximas.
- **Resultado de la cita**: casilla de texto libre para apuntar cómo fue. Se queda en Agendario (no va al calendario) y se ve en la lista.
- **Archivos adjuntos en las citas**: botón **Adjuntar** (fotos, PDF, Word, Excel, audios…, hasta 25 MB). En una cita nueva se suben al guardarla. Entran en las copias de seguridad.
- **Botones de cristal** en Guardar, Cancelar y Borrar de la cita y en todas las ventanas de confirmación.
- **Calendarios**: **arreglado** que no ofreciera reutilizar la cuenta de Fastmail de Sincronización cuando se había añadido como CardDAV genérico.
- **Notificación de la cita**: más robusta en el móvil; si algo del aviso completo (foto, Android Auto, acciones) falla, sale igualmente un aviso sencillo con título, lugar y personas.
- **Flechas de las bandas** (etiquetas de Contactos, pestañas de Regalos y Fechas): la píldora llega ahora hasta el borde de la banda y ya no deja ver el texto por los lados.
- Nueva migración de base de datos (0038: resultado y adjuntos de las citas); las copias anteriores siguen restaurando. Dependencias revisadas. **Para ver los cambios del móvil hay que instalar la APK nueva.** Gmail como calendario llegará en la 2.3.0.

## 2.2.0 — citas, calendarios y avisos
- **Citas** (nuevo tipo de apunte): título, día y hora (o todo el día), **varias personas** de tus contactos, lugar, notas y aviso. Cada cita aparece en la ficha de **todas** las personas, en la pestaña **Citas** junto a «Llamadas y apuntes», y en **Fechas → Citas** con las próximas.
- **Lugar en el mapa**: lo escribes o lo **buscas en el mapa** (con «Abrir en mapa» después). Se te enseñan **todas las direcciones** de las personas de la cita para elegir una, o buscas otra.
- **Calendarios** (Ajustes → Sincronización → Calendarios): conecta tu **Fastmail** (reutiliza la cuenta de Sincronización si ya la tienes) u otro servidor **CalDAV**. Al crear una cita **eliges en qué calendario se guarda** y puedes **moverla de calendario** al editarla.
- **Cambios en los dos sentidos**: si cambias una cita creada desde Agendario, cambia en el calendario; y si la cambias en Fastmail (u otro), cambia en Agendario. Si la borras en Agendario se borra el evento; si borras el evento en el calendario, la cita se queda en Agendario sin calendario.
- **Personas solo en la descripción** del evento: no se envía ninguna invitación.
- **Avisos de las citas**: alarma en el calendario, **notificación de Agendario** en el móvil (con «Cómo llegar» y «Entendido») y también en **Android Auto**.
- **La PWA desaparece**: la web es una web normal y para el móvil está la app de Android. Quien la tuviera instalada se limpia sola (se dan de baja el service worker y la caché).
- **Ficha en el móvil**: la foto y el nombre viajan ahora **exactamente** hasta donde se dibuja la píldora, con nombres cortos o largos, con o sin empresa y con o sin estrella.
- **Ficha en la web**: la lámina de cristal bajo la cabecera **entra y sale con un fundido** suave.
- **Flechas de las bandas** (Contactos, Regalos y Fechas): algo más grandes, más transparentes y **dentro** de la banda, sin tapar sus bordes. Claro y oscuro.
- Nueva migración de base de datos (0037: citas y cuentas de calendario); las copias de seguridad anteriores siguen restaurando. Dependencias revisadas: solo quedan versiones mayores (no se tocan) y sin avisos de seguridad. **Para ver las citas, los avisos y los ajustes de la ficha en el móvil hay que instalar la APK nueva.** Gmail y Outlook directos para el calendario no están todavía (por ahora, CalDAV).

## 2.1.2 — ficha fija en la web, fusión final en el móvil y bandas de etiquetas
- **Ficha en la web**: la parte de arriba (foto, nombre, etiquetas, Llamar/WhatsApp/Compartir y Historial/Portada/Borrar) se **queda fija arriba** al desplazar y el resto de la ficha pasa por debajo, sobre una lámina de cristal. Con portada, esta se va por arriba y se queda lo demás.
- **Ficha en el móvil**: al llegar arriba, la **estrella de favorito ya no desaparece** (viaja con el nombre) y la **píldora de cristal se dibuja alrededor** cuando foto, nombre y estrella ya están en su sitio.
- **Flechas de las bandas** (etiquetas de Contactos, pestañas de Regalos y Fechas): la píldora mide **lo mismo que la banda**, la flecha es algo más grande y el cristal desenfoca las etiquetas que pasan por debajo.
- **Etiqueta elegida**: la píldora de la etiqueta seleccionada toma el **tono del color de esa etiqueta**.
- Sin cambios en la base de datos. Dependencias revisadas: sin parches pendientes ni avisos de seguridad. **Para ver los ajustes en el móvil hay que instalar la APK nueva.**

## 2.1.1 — retoques de la 2.1.0
- **Ficha del contacto**: «Historial» y «Portada» quedan a la izquierda, alineados con «Llamar», y «Borrar» a la derecha, alineado con «Compartir». **En la web** la cabecera ya no se anima al desplazar: el nombre se queda grande. En el móvil sigue la transición continua.
- **Etiquetas de Contactos**: ahora son la misma banda de cristal que las pestañas de Regalos, del mismo tamaño y sin reborde en cada etiqueta (la elegida va rellena).
- **Flechas de las pestañas** (Regalos, Fechas y etiquetas): una flecha pequeña y discreta en el lado donde hay más, en lugar del círculo grande.
- **Deseos**: el genio 🧞 se ve ahora en modo oscuro.
- **Colores de las tarjetas de regalo**: naranja si la idea no está asignada a nadie, verde si lo está, azul en comprados y regalados, y fucsia en recibidos.
- Sin cambios en la base de datos. **Para ver los ajustes en el móvil hay que instalar la APK nueva.**

## 2.1.0 — tarjetas de regalos nuevas y ajustes del diseño
- **Regalos con tarjetas nuevas**: una franja de color indica el estado (idea, comprado, regalado, recibido), el selector **Idea · Comprado · Regalado** es un control segmentado y los botones **Abrir enlace**, **Editar** y papelera son de cristal. El **precio** se lee mejor, también en oscuro. Igual en la ficha, en Regalos y en Recibidos.
- **Foto de la idea al editar**: junto a la foto hay tres botones, **Galería**, **Hacer foto** y **Foto del enlace**. **Arreglado**: una idea sin foto ya permite añadirla al editarla.
- **Fechas**: el interruptor «lleva regalo» se ve claramente encendido o apagado.
- **Ficha del contacto**: **Historial, Portada y Borrar** pasan entre los botones de acción y los teléfonos (Borrar, aparte y en rojo). Un nombre largo ya no ocupa dos líneas: se acorta con «…» y al tocarlo se ve entero. La foto y el nombre **viajan de forma continua** hasta la cápsula al desplazar.
- **Diseño**: botones con más relieve; en Contactos las etiquetas van pegadas a la cabecera y más grandes, como en Regalos; las pestañas de Regalos y las etiquetas sustituyen la barra azul por flechas de cristal; el menú ya no tiene el borde luminoso raro y muestra la **versión** junto a «Acerca de».
- **Manual** rehecho sin las sombras grises ni las capturas descentradas, con los cambios de esta versión.
- **Dependencias** revisadas: TanStack Query 5.108.6; sin avisos de seguridad en lo que se instala en el servidor.
- Sin cambios en la base de datos. **Para ver los cambios en el móvil hay que instalar la APK nueva.**

## 2.0.1 — ajustes del diseño de cristal
- **La barra de abajo ya no se encoge** al desplazar: se queda siempre del mismo tamaño.
- **El cristal se nota mucho más en modo claro**: cantos blancos, línea fina, más sombra y un ambiente de color de fondo, también en el borde de las tarjetas. El **menú** es más translúcido, con bordes de cristal.
- **Lo de arriba, translúcido**: en Contactos, Regalos, Fechas, Ajustes y Combinar, la lista ya no desaparece al llegar a las pestañas o al buscador; pasa por detrás de una sola lámina de cristal.
- **Portada en banda estrecha (3:1)**, con las mismas proporciones en la web y en Android, y el nombre un poco más arriba.
- **Guías al encuadrar la portada**: se ve qué zonas quedan tapadas o difuminadas en la ficha.
- **Manual** actualizado, con capturas nuevas.
- **Dependencias** revisadas: sin parches pendientes ni avisos de seguridad en lo que se instala en el servidor.
- Sin cambios en la base de datos. **Para ver los ajustes en el móvil hay que instalar la APK nueva.**

## 2.0.0 — diseño de cristal, ficha nueva y «Avisos»
- **Diseño nuevo de cristal** en la app Android y en la web: abajo, una **píldora flotante** con Contactos, Regalos, Fechas y Avisos, y la **lupa** aparte, que lleva al buscador. Al desplazar, la píldora se encoge.
- El **menú** se abre desde **tu foto**, arriba a la izquierda. «Nuevo» y «Ordenar» son botones de cristal arriba, y el aviso de duplicados va justo encima de la píldora.
- **Ficha nueva**: la portada se funde con el fondo, con la foto a la izquierda y el nombre al lado; al desplazar, la cabecera se recoge en una cápsula. Sin portada, un suave color de tu tema. **Historial, Portada y Borrar** pasan al final de la ficha.
- **Los «recordatorios» pasan a llamarse «Avisos»** en la web, la app, las notificaciones, Android Auto y Todoist.
- **Reducir transparencia**: en Ajustes → Apariencia, para quitar el efecto de cristal.
- **Arreglos**: las tarjetas de las listas de deseos se leen bien en modo oscuro, la ventana de «Combinar todos» habla bien en singular y se quita una mención antigua a contactos compartidos.
- **Dependencias** revisadas: sin parches pendientes ni avisos de seguridad en lo que se instala en el servidor.
- Sin cambios en la base de datos. **Para ver el diseño nuevo en el móvil hay que instalar la APK nueva.**

## 1.10.1 — correcciones en la web (última de la línea 1.x)
- **Lista de contactos en la web**: iconos de las webs y redes de cada contacto; al pulsarlos se abren en una pestaña nueva.
- **Editar contacto**: el tipo y el dato (teléfono, correo, web) quedan a la misma altura.
- **Direcciones**: en la web, los botones del tipo son más pequeños, y al editar se ve el **mapa** de cada dirección, también la de la empresa.
- Sin cambios en la base de datos.

## 1.10.0 — correcciones al compartir, iconos en webs y redes y detalles de uso
- **Compartir la tarjeta .vcf** por WhatsApp ya no dice «formato no compatible»: la tarjeta se genera en el formato clásico (vCard 3.0). La exportación y las sincronizaciones no cambian.
- **Compartir por correo** desde la app: arreglado el error «No se ha podido compartir»; se abre tu app de correo (la elegida en Ajustes) con el adjunto.
- **Iconos en webs y redes**: junto a cada enlace de la ficha, el icono de la web o, si la red lo permite, la foto del perfil. Los descarga tu servidor y los guarda; no se usa ningún servicio de terceros. Si no se puede, sale un globo.
- **Etiquetas**: al crear una desde un contacto (o al importar) puedes elegir **de cuál cuelga**.
- **Foto de perfil**: ahora se puede **alejar** hasta que la imagen quepa entera, así los logotipos apaisados no salen cortados. Las fotos ya subidas hay que volver a subirlas.
- **Cambiar foto o portada**: la ventana de recorte ya no se queda escondida detrás.
- **Elegir el tipo** de un teléfono, correo o web deja el cursor en su dato, sin saltar al nombre.
- **Modo «Auto»** en la app: sigue el claro u oscuro del móvil también cuando cambia con la app abierta.
- **Tipos de dirección** más grandes y ordenados en dos filas.
- **Arreglos menores**: tras actualizar, un fichero antiguo de la web ya no deja pantallas en blanco, y se quita un aviso de la consola en Edge.
- **Dependencias** al día (tar 8.1.3, TanStack Query, lucide). Sin cambios en la base de datos. **Para compartir y para el modo «Auto» hay que instalar la APK nueva.**

## 1.9.0 — compartir contactos, gustos para regalar, buscador de direcciones nuevo y gestos en todas las listas
- **Compartir un contacto** (botón nuevo en la ficha): eliges qué datos van (de entrada nombre, teléfonos y emails; lo privado desmarcado y avisado) y cómo: **texto**, **PDF**, **correo** o **tarjeta .vcf** para que la guarden en su agenda.
- **Gustos para regalar**: cuarta pestaña **❤️ Gustos** en el recuadro de Regalos de cada ficha, con «Le gusta», «No le gusta» y «Notas», en texto libre y solo para ti.
- **Buscador de direcciones rehecho**: un solo recorrido (escribir → **Buscar** → elegir → confirmar en el mapa), igual en la ficha y al editar. Aguanta erratas y nombres incompletos y, si no encuentra la calle, te deja en la zona para poner la chincheta. Arreglado el fallo del botón «Buscar» del mapa, que recargaba la página al editar un contacto. Las capas de mapa del IGN ya cargan.
- **Dirección de la empresa**: «Usar la dirección de …» la copia como «trabajo» y la deja **enlazada**: si cambia en la empresa, cambia en sus contactos. Se puede desenlazar.
- **Copiar datos**: en el móvil, **mantén pulsado** un teléfono, correo, dirección, web, nota o fecha; en la web de ordenador hay un icono de copiar.
- **Ideas de regalo**: se pueden **borrar** (con confirmación) y desasignar; al pegar un enlace, **la foto de la web aparece ya puesta** y puedes cambiarla o quitarla.
- **«Ver en la tienda»**: botón claro para ir al enlace de cada regalo, idea o deseo, también en la página que reciben los invitados.
- **Enviar el enlace de una lista**: ventana nueva, con un desplegable para escoger teléfono o correo, otro para la app y un solo botón de enviar.
- **Gestos en la app**: además de la lista de contactos, en ideas de regalo, recordatorios, últimas notas, llamadas de la ficha, Mis deseos y papelera. Todo lo que borra pide confirmación. Nueva sección **Ajustes → 👆 Gestos** para activar, invertir o desactivar cada lista.
- **Ficha**: Editar, Compartir, Historial, Portada y Borrar son ahora botones, y las webs tienen un botón **«Abrir»**.
- **Atrás**: después de editar, combinar o anotar una llamada, basta un «atrás» para volver; las pestañas ya no se acumulan.
- **Arreglos**: una web escrita sin «https://» ya no bloquea el botón Guardar del contacto; el **Manual** se abre desde la app; si algo falla al pintar una pantalla ya no se queda en blanco (sale un aviso con «Reintentar»).
- **Por debajo**: cambio en la base de datos (se aplica solo al arrancar; las copias antiguas se siguen restaurando). Nuevas librerías en el servidor para el PDF (pdfkit y las fuentes DejaVu).
- **Hay que instalar la APK nueva** para copiar, compartir, abrir el manual y las tiendas desde la app.

## 1.8.1 — envío de listas, compartir desde Amazon y detalles pulidos
- **Enviar el enlace de una lista** (app): **al pulsar una vía, se envía**. WhatsApp y WhatsApp Business no hacían nada y ahora abren cada uno su app; **Telegram** abre el chat de ese número con el mensaje escrito (antes pasaba por la web y salía como «Reenviar»); el **correo** abre tu app de correo con destinatario, asunto y texto. Los teléfonos se eligen de una lista a la vista (fuera el desplegable que no se recogía) y cada correo tiene su botón.
- **WhatsApp es WhatsApp**: si tienes también WhatsApp Business, al deslizar, desde la ficha o al enviar una lista se abre **la app que has elegido**, no la que decida Android. Telegram se abre directamente, sin pasar por la web.
- **Compartir desde Amazon** (app): el **precio de la opción elegida y la foto principal** se leen ahora desde el propio móvil, porque Amazon suele ocultárselos al servidor. El servidor también busca mejor el precio y la foto.
- **Compartir y volver**: al guardar (o cancelar) lo compartido desde otra app, Agendario se quita de en medio y vuelves a la web o app donde estabas, con un aviso «Guardado».
- **Precios con punto de miles**: «4.099,96» se guardaba como 4,10 € desde la ficha, y «24.90» como 2.490 € al compartir. Todos los formularios leen ya el precio igual. Revisa los precios altos que hayas escrito a mano.
- **Últimas notas**: nuevo botón **«Borrar»** en cada anotación (pide confirmación).
- **Dependencias**: tar 8.1.2. Las versiones mayores pendientes (Capacitor 9, Vite 8, React Router 8, TypeScript 7, postgres 4, tsup 9) se probarán aparte; los avisos de `npm audit` que quedan son de herramientas de compilación, no del servidor en marcha.
- Sin cambios en la base de datos. **Para los arreglos de WhatsApp, Telegram, correo, Amazon y volver al compartir hay que instalar la APK nueva.**

## 1.8.0 — ideas sin asignar, menú como pestaña, gestos en la lista y compartir listas por todas las vías
- **Ideas de regalo sin asignar**: puedes apuntar una idea sin decir para quién es. Nueva pestaña **💡 Ideas** en Regalos con todas tus ideas (con o sin persona), filtro **Todas · Sin asignar · Asignadas**, buscador, «+ Idea» y un botón **«Asignar a…»** en las que no tienen dueño (también al tocar la idea para editarla). Comprado y regalado siguen pidiendo persona.
- **Pestañas de Regalos con flechas**: con cinco pestañas ya no caben en el móvil; ahora salen flechas ‹ › y una barra fina cuando hay más a los lados.
- **Compartir desde Amazon (y otras tiendas)**: arreglado el error «[object Object]» (los títulos largos se recortan a 200 caracteres y los errores del servidor se leen bien). La **foto** sale ahora aunque la tienda no la ponga en la página, y se muestra a través de tu servidor (antes la política de seguridad la bloqueaba). Si aun así no se puede leer, avisa de que puedes elegirla a mano.
- **Compartir → «🧞 Es para mí»**: siempre visible, con tus **listas de deseos** para marcar en cuáles entra (ninguna = solo Mis deseos). También **«Sin asignar»** para apuntarlo como idea sin persona.
- **Enviar el enlace de una lista**: ya se ve el mensaje en modo oscuro y puedes enviarlo por **WhatsApp, WhatsApp Business, Telegram, SMS, correo, «Compartir…»** o copiarlo (solo las apps instaladas; la que tienes por defecto, la primera y sin confundirse con WhatsApp Business). Si el invitado tiene varios teléfonos o correos, **eliges a cuál**.
- **Página del invitado**: el aviso de «Lo regalo yo» se ve bien en modo oscuro, y un enlace anulado dice solo «Este enlace ya no vale. Pídele uno nuevo a quien te lo mandó».
- **El menú de tu cuenta ahora es una pestaña más** (tu foto, abajo a la derecha): una página con Últimas notas, Registro de llamadas, Etiquetas, Papelera, Ajustes, Cambiar de servidor, Acerca de y Salir. La foto queda marcada también dentro de esas páginas. Adiós a la hoja que subía.
- **Gestos en la lista de contactos (app)**: desliza una fila a la **izquierda para llamar** y a la **derecha para escribir**. Con un solo teléfono actúa al momento (al llamar, «Llamando a…» con «Deshacer» durante 2 segundos); con varios, una hoja grande con cada teléfono y todas las formas de llamar o escribir (apps instaladas, correo). En Ajustes › Apariencia puedes cambiar los lados o desactivarlos.
- **Últimas notas**: el filtro de etiquetas es ahora un botón con ventana propia, con buscador, árbol de etiquetas con su color y ✓ en la elegida.
- **Manual desde la app**: el enlace abre ya el PDF (la PWA devolvía la página de inicio).
- Base de datos: migración 0035 (las ideas admiten no tener contacto); las copias de seguridad anteriores siguen restaurando.
- **Dependencias**: tar 8.1.1 y lucide-react 1.87. Quedan versiones mayores sin subir (Capacitor 9, Vite 8, React Router 8, TypeScript 7, postgres 4, tsup 9): se probarán aparte; los avisos de `npm audit` restantes son de herramientas de compilación (esbuild, glob, CLI de Capacitor), no del servidor en marcha.
- La APK anterior sigue funcionando con este servidor; el menú como pestaña y los gestos llegan con la APK nueva (la web ya lo tiene todo lo demás al actualizar el servidor).

## 1.7.0 — anotar llamadas al momento, compartir desde tiendas y más claridad
- **Anotar una llamada**: al tocar el aviso de la llamada ya no se abre la ficha entera, sino una **pantalla sencilla** con lo básico del contacto (foto, nombre, empresa y teléfono), la llamada (entrante o saliente, fecha y duración) y los apuntes con adjuntos. Desde ahí, **«Crear recordatorio»** (queda en el contacto **y enlazado a esa llamada**) y **«Ver ficha completa»**. El botón «Recordatorio» del aviso abre esta misma pantalla.
- **Recordatorios de una llamada**: en la lista de recordatorios se ve «De la llamada del…» con un enlace a ella, y en la ficha las llamadas con recordatorio llevan un despertador.
- **Foto del contacto en las notificaciones** de la llamada (aviso al colgar, llamada en curso y Android Auto). Si no tiene foto, sus iniciales. Se guarda en el móvil, así que sale al instante y también sin conexión.
- **Duración de las llamadas clara**: el campo se llama «Duración (minutos)» y lleva «min» al lado; en las listas se ve como «12 min» o «1 h 5 min».
- **Llamadas de números que no son contactos**: botón **«Descartar»** junto a «Guardar…» (con «Deshacer» unos segundos). En el móvil, también deslizando la fila. Si el número tiene varias llamadas, pregunta si se descartan todas.
- **Compartir desde una tienda → regalo**: además del nombre y la foto, **saca el precio** de la página; arriba salen **tus últimos contactos elegidos**; eliges **Idea · Comprado · Ya regalado**, una **nota**, y si es comprado o regalado, **para qué ocasión** (te propone la próxima fecha de esa persona).
- **Mis deseos**: cada deseo tiene **nota para los invitados** (la de siempre) y **🔒 nota para mí**, que solo ves tú y nunca sale en la lista. Al revelarse, pasa a la anotación del regalo recibido. **La foto se ve en grande** al tocarla, también en la página de los invitados.
- **Regalos**: las pestañas pasan a llamarse **Regalar · Regalados · Recibidos · 🧞 Deseos** y caben las cuatro en el móvil. El emoji de Mis deseos es ahora el **genio 🧞** (la estrella se confundía con Favoritos).
- **Página del invitado**: el aviso de entrada dice «Hola Ana. Este enlace es solo para ti. No lo compartas con nadie. Si no eres Ana, no debes continuar».
- **Arreglo**: la dirección pública de las listas **con puerto** (p. ej. `https://regalos.tudominio.es:8443`) ya funciona; antes «Comprobar» decía que dejaba pasar el resto de la aplicación y los invitados no veían la lista.
- **Conflictos de sincronización** (Fastmail/CardDAV): cuando un contacto cambia a la vez en los dos sitios sigue ganando solo el cambio más reciente, pero ahora **se guardan las dos versiones** 60 días. En el historial de la sincronización, «Revisar» las enseña lado a lado (lo distinto en amarillo) y te deja quedarte con la otra. No hace falta revisar nada: es por si notas algo raro.
- **Iconos más claros**: los botones de llamar, mensaje, email, editar, borrar, foto y adjuntar usan **iconos de línea** que se ven bien en modo claro y oscuro (los emojis salían casi negros en Android). También en la burbuja de la llamada.
- **Seguridad, dependencias al día**: Hono 4.13.23, @hono/node-server 2, Drizzle ORM 0.45 (arreglo de inyección SQL), sharp 0.35 (fallos de libvips, libheif y librsvg), tar 8 (lo usan las copias de seguridad) y zod 4, además de las demás dependencias en sus últimas versiones compatibles.
- **Copias de seguridad**: las copias de versiones anteriores siguen restaurando aunque falten campos nuevos (toman su valor por defecto).
- **Web**: hoja de ruta con lo de la 1.7, crédito en el pie y la política de privacidad en dagarin.es/agendario/privacidad (ahora explica que la página consulta GitHub para la última versión).
- Manual: capítulo 18 con las novedades.
- La APK anterior sigue funcionando con este servidor; la pantalla de anotar, la foto en los avisos, los iconos y compartir desde tiendas llegan con la APK nueva (en la web, al actualizar el servidor).

## 1.6.0 — Mis deseos: listas para que te regalen (y sin compartir)
- **Regalos › 🌟 Mis deseos** (pestaña nueva): tu lista de lo que te gustaría que te regalaran, con enlace, foto (sale sola de la web), precio y una nota para quien te lo regale («talla M, azul o negra»). Desde el móvil, **Compartir → Agendario** en cualquier tienda y «🌟 Es para mí».
- **Ocasiones** («🎄 Navidad 2026», tu cumpleaños…): nombre, emoji y fecha, eliges qué deseos entran y mandas la lista a quien quieras de tus contactos. También la **lista siempre abierta**, para quien te pregunte «¿qué te regalo?» en cualquier momento del año.
- **Un enlace personal por invitado**, por WhatsApp o copiándolo. Lo abren en el navegador (iPhone, Android u ordenador) **sin app ni cuenta**: les saluda por su nombre, ven la lista con fotos, precios y enlaces, y marcan **«Lo regalo yo»** o **«Lo regalamos entre varios»** (eligiendo a otros invitados o escribiendo a mano a quien no tenga enlace). Los apuntados lo ven al abrir su enlace y aceptan o dicen «No participo»; cualquiera puede soltar lo que eligió, y si se une a otro regalo se le pregunta si deja libre el suyo.
- **La sorpresa**: los invitados ven quién regala cada cosa; **tú no**, nunca, hasta la revelación. Al día siguiente de la ocasión (si la dejas activada) verás quién te regaló qué: pasa solo a **Recibidos** con quién te lo hizo (también entre varios) y lo que nadie eligió se queda en Mis deseos para la próxima. Los nombres sueltos los puedes enlazar con un contacto, crear el contacto o dejarlos como nombre.
- **«¿Falta alguien?»**: los invitados te pueden sugerir a quién más invitar; te llega un aviso en la lista con «Invitar» o «Descartar».
- **«Añadir a mi Agendario»**: si un invitado también usa Agendario, guarda tu lista en su app y lo que regale se le apunta solo en tu ficha como regalado. Y al revés: en Mis deseos › «Listas de otras personas» pegas el enlace de una lista que te hayan mandado.
- **Seguridad de las listas**: van por un **subdominio solo para ellas** (p. ej. `regalos.tudominio.es`, se configura en **Ajustes › Sincronización**, solo el administrador, con botón «Comprobar»): por esa dirección Agendario solo enseña la página de la lista, nunca tu agenda ni el inicio de sesión. Códigos imposibles de adivinar (guardados solo como huella), detrás de «#» para que no queden en los registros, que caducan al cerrar la ocasión y que puedes anular; sin rastreadores ni nada de terceros; límite de intentos. **Hay que crear el subdominio en Nginx Proxy Manager** (ver el manual).
- **Fuera compartir contactos y grupos**: Agendario es un gestor personal. Puede seguir habiendo varios usuarios, pero **cada uno con su agenda totalmente separada**. Desaparecen la visibilidad (privado/compartido/público), el panel de compartir y la página de Grupos. Ningún contacto se borra: cada uno sigue siendo de su dueño.
- **Regalos recibidos de personas sin contacto**: un regalo recibido puede ser de alguien que solo es un nombre (como los que vienen de una lista de deseos).
- **Barra «Agendario › Ajustes»** (y demás páginas del menú de usuario): al tocar «Agendario» se vuelve a **Contactos**, no al menú de usuario.
- **Pestañas en una banda deslizable**: si no caben (Regalos ya tiene cuatro), se desplazan de lado en vez de cortar los nombres.
- **Web dagarin.es/agendario**: en el móvil, debajo de cada captura de la galería sale su explicación; sección y capturas de Mis deseos; instalación con el subdominio de las listas. Nueva web **dagarin.es/regalario** para quien llega desde una lista.
- Manual: capítulo 17 con las novedades y la configuración del subdominio.
- La APK anterior sigue funcionando con este servidor (sin Mis deseos); Mis deseos y «Añadir a mi Agendario» llegan con la APK nueva (en la web, al actualizar el servidor).

## 1.5.1 — cabecera más limpia, ficha más clara y avisos de recordatorio
- **App, cabecera**: el nombre de cada sección (Contactos, Regalos, Fechas, Recordatorios) va **siempre en la barra de arriba**, junto al icono de Agendario. Se acabó el título grande que se movía a la barra al desplazar.
- **Pestañas en una banda fija**: en **Regalos** (Para regalar · Regalados · Recibidos) y en **Fechas** (Eventos · Efemérides) las pestañas van en una banda pegada a la cabecera que no se mueve al desplazar. La marcada sigue en color y las demás tienen ahora **un borde que se ve bien**, en claro y en oscuro (en oscuro, la marcada ya no queda lavanda y se lee mejor). Lo mismo en las pestañas de Regalos de la ficha y en las de Ajustes.
- **Regalos, «Ordenar por» en la cabecera**: en la app, como en Contactos, para que no desaparezca al desplazar.
- **Contactos, buscador siempre visible**: ya no se esconde al bajar por la lista.
- **Ficha, sección «📇 Contacto»**: teléfonos, emails y otros datos (apodo y nombre en el móvil) en **pestañas** dentro de un solo recuadro, con cuántos hay en cada una; debajo, «Llamadas y apuntes». Direcciones, webs y notas siguen en su recuadro.
- **Títulos de sección más grandes** en la ficha (Regalos, Relaciones, Recordatorios, Fechas importantes…) y **flechas de desplegar más grandes** en toda la app (Llamadas y apuntes, etiquetas, Ajustes…).
- **Señal de recordatorio**: los contactos con recordatorios pendientes llevan un **despertador junto al nombre** en la lista (en rojo si alguno ya está en plazo) y en la ficha un aviso «⏰ 1 recordatorio» al lado del nombre que te lleva a ellos.
- **Web dagarin.es/agendario**: galería de capturas renovada (en el ordenador, las opciones arriba y abajo de la pantalla en la web y a los lados del móvil en la app; en el móvil, tira deslizable con los bordes difuminados), nueva entrada **«Backups · Tus contactos siempre a salvo»**, capturas nuevas de la app, flecha para volver arriba en cada sección, menú ☰ solo cuando no caben las opciones y botón «Instalar» que vuelve a verse.
- Manual: capítulo 16 con las novedades.
- La APK anterior sigue funcionando con este servidor; los cambios de la app llegan con la APK nueva (en la web, al actualizar el servidor).

## 1.5.0 — regalos con estrellas, fotos y tres pestañas
- **Recuadro «🎁 Regalos» en la ficha**, con tres pestañas: **💡 Ideas** (lo pendiente y lo comprado), **✅ Regalados** (lo que ya le has regalado, en grande: foto, ocasión, fecha, valoración y anotación) y **🎀 Recibidos** (lo que te ha regalado, con todos sus datos). El recuadro suelto de regalos recibidos desaparece de la ficha: ahora está en su pestaña.
- **Al marcar un regalo como 🎁 Regalado**, además del día puedes ponerle una **valoración de 0 a 5 estrellas, con medias** (toca la mitad izquierda de una estrella para media), una **anotación** (¿le gustó?, ¿acertaste?) y una **foto**. Todo se puede cambiar después con el lápiz ✏️.
- **Regalos recibidos con foto y valoración**: también llevan estrellas y una foto del regalo, en la ficha y en la pestaña Recibidos.
- **Imagen al crear**: al añadir una idea (o un regalo recibido) ya puedes elegir la imagen en el mismo formulario. Si pones enlace y no eliges imagen, se sigue sacando de la web.
- **Regalos, nueva pestaña «✅ Regalados»**: todo lo que has regalado, de lo más reciente a lo más antiguo, con buscador.
- **Selectores siempre arriba**: en **Fechas** (🎉 Eventos · 📜 Efemérides, ahora con su emoji también en el móvil) y en **Regalos** (Para regalar · Regalados · Recibidos), los botones se quedan fijos arriba al desplazarte.
- **Acerca de**: agradecimiento a Emilcar.fm y a Danaus, su app de regalos, de donde salió la idea de la gestión de regalos.
- **Web dagarin.es/agendario**: nueva sección **«Regalos»** (también en el menú), **menú ☰ en el móvil** (antes no se veía), capturas nuevas de regalos y la hoja de ruta al día con **Agendario Lite**.
- Manual: capítulo 15 con las novedades.
- La APK anterior sigue funcionando con este servidor; las tres pestañas, las estrellas y las fotos llegan a la app con la APK nueva (en la web, al actualizar el servidor).

## 1.4.1 — favoritos desde la lista y web al día
- **Favoritos desde la lista**: cada contacto lleva al final de su fila una **estrella**, rellena si es favorito y vacía si no. Tócala para marcarlo o quitarlo **al momento, sin abrir la ficha** (en la web y en la app). Con el filtro ★ del buscador activado, al quitar un favorito desaparece de la lista. Sin conexión, el cambio se guarda y se envía al volver.
- **Web dagarin.es/agendario**: capturas nuevas con datos de ejemplo (Regalos con sus pestañas y el estado de cada idea, Etiquetas, favoritos y el menú nuevo de la app), una entrada nueva **«Recibidos»** en la galería y textos al día.
- Manual: capítulo 14 con las novedades.
- La APK anterior sigue funcionando con este servidor; la estrella en la lista de la app llega con la APK nueva (en la web, al actualizar el servidor).

## 1.4.0 — favoritos, etiquetas renovadas y nuevo menú de la app
- **Favoritos**: estrella ☆ junto al nombre en la ficha de cada contacto. Son **personales**, como las etiquetas (en un contacto compartido, tu favorito es solo tuyo). En la lista salen con ★ y, con la **estrella a la derecha del buscador**, ves solo tus favoritos (se combina con lo que busques y con la etiqueta elegida); vuelve a tocarla para ver todos.
- **Los favoritos viajan**: a **Gmail** como **Destacados** (y así también en Outlook a través de Google); a **Fastmail**, al **móvil** (servidor CardDAV, DAVx⁵) y en los **.vcf** como la categoría «Favoritos». En el móvil, meter o sacar un contacto del grupo «Favoritos» lo marca o desmarca en Agendario, y al importar un .vcf de Agendario se respetan. Al combinar duplicados, el favorito se conserva.
- **Etiquetas, pantalla nueva**:
  - En el ordenador y en el Fold abierto: el árbol a la izquierda y, a la derecha, todo lo de la etiqueta elegida con letra grande (contactos, subetiquetas, nombre, color, «Dentro de», Gmail, ver contactos, exportar y borrar).
  - En el móvil: filas grandes con la inicial en color y una hoja inferior con todas las opciones; «＋ Nueva» abajo a la derecha.
  - **Se ordenan arrastrando** por el asa ⠿ (con el ratón o con el dedo; en el móvil también manteniendo pulsada la fila): suéltala **encima** de otra para meterla dentro, **entre dos** para ordenarla o en la zona de abajo para sacarla al nivel principal. Las que tienen subetiquetas se pliegan y despliegan.
  - Las **cuentas de Gmail** de cada etiqueta, en un **desplegable con casillas** (ya no alargan la fila aunque tengas varias); en el móvil, un interruptor por cuenta.
  - **20 colores** (antes 10): azul marino, lima, verde bosque, turquesa, cian, berenjena, fucsia, granate, marrón y negro, además de los de siempre (en modo oscuro, los tonos oscuros se aclaran para que se vean).
- **App, nuevo diseño**:
  - La píldora de abajo pasa a ser una **banda fija y translúcida** de lado a lado, con **iconos más grandes**.
  - **«Duplicados» ya no es una pestaña**: cuando los hay, sale encima del menú, en cualquier pantalla, un aviso «**Detectados X duplicados** · Revisar ›».
  - Cada sección pone su **título grande** arriba (Contactos, Regalos, Fechas, Recordatorios), que pasa a la barra en pequeño al bajar.
  - En las páginas del menú de usuario, la flecha de «Agendario › Sección» es más visible y, al pulsar «Agendario» para volver al menú, la barra ya no se queda con el nombre de la página anterior.
- **Logo de Fastmail** en sus cuentas de Ajustes → Sincronización.
- Correcciones: al borrar un contacto desde su ficha, el aviso de duplicados se actualiza al momento.
- Manual: capítulo 13 con las novedades.
- La APK anterior sigue funcionando con este servidor; los favoritos, el nuevo menú y la pantalla nueva de Etiquetas llegan a la app con la APK nueva (en la web, al actualizar el servidor).

## 1.3.2 — regalos con estado y regalos recibidos de varios
- **Estado de cada idea de regalo**: botón **⏳ Pendiente · 🛒 Comprado · 🎁 Regalado** en cada idea, en la ficha y en la pestaña Regalos (antes allí no se podía cambiar). «Comprado» pregunta para qué fecha es; **«Regalado» pregunta siempre el día en que lo regalaste** (antes se marcaba sin preguntar). El calendario de Fechas sigue marcando el evento como regalado aunque lo entregaras otro día.
- **Regalos recibidos de una o varias personas** («de mis padres», «de los compañeros»): salen en la ficha de cada uno, con los demás nombres, y ahora se pueden **editar**. Los que ya tenías se conservan.
- **Regalos con dos pestañas**: **🎁 Para regalar** (lo de siempre) y **🎀 Recibidos**, con todos los regalos que te han hecho, buscador, filtro por persona y botón «+ Regalo recibido».
- **Ajustes**: Todoist y Gmail pasan a **Aplicaciones externas**, con su logo; las pestañas bajan a una segunda fila en el móvil para que se vean todas.
- **Menú**: «Manual (PDF)» y «Changelog» son ahora botones dentro de **Acerca de Agendario**.
- **App**:
  - «📞 Registro de llamadas» tiene su propia opción en el menú de usuario.
  - Las páginas del menú ponen el título en una sola línea («← Agendario › Ajustes»); tocando «Agendario» vuelves al menú.
  - **«Cambiar de servidor» con Cancelar**: ya no cierra la sesión al entrar; solo cambia al pulsar Continuar y comprobar que el nuevo servidor responde.
  - En Gmail, un aviso siempre visible con botón para añadir otra cuenta de Google desde el navegador.
  - **Aviso de «autoalojado»** en la primera pantalla y en la de entrada, con enlaces a «Conoce Agendario» y «Cómo instalarlo» (en inglés si el móvil está en inglés).
- Manual: capítulo 12 con las novedades.
- La APK anterior sigue funcionando con este servidor; los cambios de la app (menú, título en una línea, Cancelar al cambiar de servidor, aviso de autoalojado) llegan con la APK nueva.

## 1.3.1 — varias cuentas de Google y fotos desde Google
- **Varias cuentas de Google** (Ajustes → Sincronización → Gmail): conecta todas las que quieras con **«+ Añadir otra cuenta de Google»**. En **Etiquetas** cada etiqueta tiene una casilla por cuenta para elegir a cuál va (puede ir a varias a la vez; las subetiquetas entran solas). Tu cuenta de antes sigue igual, con lo que ya tenía, sin volver a subir nada.
- **Pasar las etiquetas de una cuenta a otra**, con un desplegable en cada cuenta: los contactos se crean en la nueva y se quitan de la antigua. Pensado para el día en que cambies una cuenta por otra.
- **Fotos desde Google**: a los contactos que no tienen foto, Agendario les pone la que haya en tus cuentas de Google (la de un contacto que ya tuvieras allí o la foto de perfil de Google de esa persona), reconociéndolos por el email o el teléfono. Se hace solo cada 15 minutos y con el botón **«📷 Buscar fotos en Google ahora»**. Nunca cambia una foto que ya tengas, si hay dudas sobre quién es no toca nada y, si quitas una foto que vino de Google, no vuelve. Queda en el historial del contacto.
- **Changelog** en el menú, con tu versión en el propio nombre («📋 Changelog 1.3.1»).
- **Efemérides ordenadas por la próxima que llega**: primero la que antes cumple aniversario, luego la siguiente, y así todas (también en la ficha del contacto). En el desplegable sigue la opción «Más recientes».
- Manual: capítulo 10 al día con las varias cuentas y las fotos.
- La APK anterior sigue funcionando con este servidor; la nueva trae el «Changelog 1.3.1», las casillas por cuenta en Etiquetas y el nuevo orden de las efemérides. Las cuentas de Google se conectan desde la web.

## 1.3.0 — contactos a Gmail (para Outlook) y Novedades
- **Contactos a Gmail** (Ajustes → Sincronización → Gmail): envía a una cuenta de Google los contactos de las etiquetas que marques en **Etiquetas** con la casilla **«Sincronizar con Gmail»** (las subetiquetas entran solas). Añadiendo esa cuenta al nuevo Outlook, que no admite CardDAV, los ves allí. Va en un solo sentido: se edita en Agendario y en Google/Outlook es para consultar. Van nombre, apodo, empresa, cumpleaños, notas, foto y los teléfonos, correos y direcciones de esas etiquetas y los sin etiqueta; cada etiqueta es una etiqueta de Google Contactos. Quitar la marca, la etiqueta o borrar el contacto lo quita de Google (solo lo que creó Agendario). Se sincroniza al minuto de cada cambio y cada 15 minutos. Hace falta crear una vez una app de Google «Aplicación web» (pasos en el manual, capítulo 10).
- **Novedades** en el menú, justo antes de Salir y con el número de tu versión: este historial de cambios dentro de Agendario (también sin conexión).
- **Cambiar una foto desde la web**: la ventana «Encuadrar la foto» sale en cuanto eliges el archivo (antes no aparecía hasta hacer clic en otra parte, en Edge y Chrome en Mac y Windows).
- **Script de actualización**: parte de lo que hay en GitHub antes de subir la versión, así no falla si allí hay apuntes que tu copia no tiene.
- Manual: capítulo 10 con la conexión a Gmail y Outlook; en el capítulo 2, `client_max_body_size 30m;`.
- La APK nueva trae «Novedades» en «Más»; con la anterior todo sigue funcionando (la conexión con Gmail se hace desde la web).

## 1.2.1 — correcciones y avisos con bola
- **Editar ideas de regalo**: botón ✏️ en cada idea, en la ficha y en la pestaña Regalos, para cambiar el nombre, el enlace, el precio o las notas (también si ya está comprada).
- **Recordatorios** siempre en la barra de abajo de la app, entre Fechas y tu usuario (y en el menú de la web), aunque no tengas ninguno pendiente.
- **Bola con el número en el icono de Agendario** (app): aviso «⏰ N recordatorios pasados de fecha» que se actualiza solo, y a las **9:00** aviso «🎂 N cumpleaños esta semana sin regalo» con los cumpleaños de los próximos 7 días sin regalo comprado ni regalado (funciona también sin conexión con los últimos datos).
- **Efemérides**: los títulos largos ya no ensanchan la pantalla del móvil ni dejan desplazarse a la derecha.
- La **barra de navegación de abajo** queda fija también en Fechas (Eventos y Efemérides).
- Proxy: para los adjuntos de 25 MB, `client_max_body_size 30m;` en Nginx Proxy Manager (antes se recomendaba 20m).
- ⚠️ Actualiza también la APK para la bola del icono y el aviso de las 9:00.

## 1.2.0 — adjuntos, últimas notas, Todoist y Android Auto
- **Adjuntos en las llamadas y apuntes**: fotos (JPG, PNG, HEIC, WebP), PDF, Word, Excel, PowerPoint, LibreOffice, TXT/CSV y audios (MP3, M4A, OGG), hasta 25 MB cada uno. Se añaden al crear o editar la anotación con **📎 Adjuntar** (web y app) y, en la app, **durante la llamada** con los botones **📷** (cámara del móvil, sin pedir permiso de cámara) y **📎** de la burbuja de notas: se suben solos a esa llamada al colgar. Miniatura en las fotos e icono por tipo; tocando se abren. Son privados, van en las copias de seguridad y pasan a la ficha si guardas un número desconocido.
- **Últimas notas** (en el menú; en la app, en «Más»): todas tus anotaciones de todos los contactos, de la más reciente a la más antigua, agrupadas por día, con filtros por tipo y etiqueta, buscador y edición ahí mismo.
- **Recordatorios**: ⏰ en la fila de los contactos con alguno pendiente (con fondo rojo si ya ha vencido) y **pestaña propia** abajo en la app (y en el menú de la web) que solo aparece si tienes alguno pendiente. Fechas se queda con Eventos y Efemérides.
- **Todoist** (Ajustes → Sincronización): cada recordatorio crea una tarea con el contacto y enlaces para abrirlo en Agendario (web y app del móvil). Va en los dos sentidos: completar, cambiar o borrar en un lado se refleja en el otro (revisión cada 5 minutos). Proyecto y etiqueta a elegir, y opción para que avise solo Todoist.
- **Selección en la app por pulsación larga**: sin casilla a la izquierda; mantén pulsada la foto de un contacto y se convierte en un cuadro marcado, y toca los cuadros de los demás para seguir marcando. Si desmarcas todos, se sale de la selección.
- **Android Auto**: el aviso al colgar y los de los recordatorios se ven en el coche, se leen en voz alta y se contestan dictando (la nota se guarda en la llamada o como apunte del contacto). Hay que activar «Fuentes desconocidas» en los ajustes de desarrollador de Android Auto (pasos en el manual).
- Manual actualizado con un capítulo de novedades.
- ⚠️ Actualiza también la APK: los adjuntos durante la llamada, la pulsación larga, los enlaces desde Todoist y Android Auto son de la app nueva (la web y la APK anterior siguen funcionando con este servidor).

## 1.1.0 — recordatorios y notas en las llamadas
- **Recordatorios**: qué hacer (llamar, enviar un correo o un mensaje, anotar algo u otra cosa) y cuándo («esta tarde», «mañana», «en una semana» o fecha y hora). Se crean desde la ficha, desde la nueva pestaña **Fechas → Recordatorios** o desde el aviso al colgar una llamada. En la app de Android avisan a su hora (también sin conexión) con «Abrir ficha», «✓ Hecho» y «+1 hora». Los vencidos se marcan en la pestaña Fechas.
- **Al colgar** con un contacto, el aviso trae ahora «Escribir nota», «Recordatorio» y «No, gracias» (tocándolo se abre la ficha).
- **Números desconocidos**: tras una llamada atendida de más de un minuto con un número que no está en tu agenda, aviso «¿Lo guardas?» con «Guardar» (nuevo contacto o añadirlo a uno existente), «Escribir nota» y «No, gracias». La llamada y su nota pasan a la ficha en cuanto guardas el número. También aparecen en Fechas → Recordatorios.
- **Antes de llamar** desde Agendario: ventana con tus últimas anotaciones y lo pendiente con ese contacto.
- **Notas durante la llamada** (app de Android, opcional en Ajustes → Aplicaciones externas): tarjeta flotante con tus últimas notas y recordatorios al sonar o marcar una llamada de un contacto, y burbuja de Agendario durante la llamada para escribir (la nota se guarda en esa llamada al colgar). Alternativa sin permisos extra: notificación fija «Llamada con X · Anotar».
- **Nombre en el móvil** (edición del contacto): elige si la agenda del móvil —y por tanto WhatsApp— muestra el nombre y apellidos (por defecto), el apodo o el nombre a mostrar. Agendario conserva el nombre real aunque edites el contacto en el móvil.
- **Compartir desde la galería**: «Poner en un contacto» para usar una imagen como foto de perfil o portada, con su recorte.
- **Efemérides**: días exactos además del tiempo aproximado («hace 820 días (2 años)»).
- La APK la compila y firma GitHub Actions y se adjunta, con el manual, a la Release de cada versión. Actualizar con el script: la subida a GitHub ya no falla con el error 408 en los envíos grandes.
- ⚠️ Actualiza también la APK para tener los avisos nuevos (la web funciona igual con la APK anterior).

## 1.0.0 — primera versión estable
Agendario deja atrás la beta.
- **Contraseñas de aplicación** (Ajustes → Sincronización): crea una para cada dispositivo o programa (DAVx⁵, el Mac, Outlook…), con nombre, se ven una sola vez y se pueden quitar una a una. En cuanto creas la primera, CardDAV ya no acepta la contraseña de tu cuenta.
- **Grupos en el móvil**: el servidor CardDAV envía tus etiquetas como categorías («Familia › Primos» para las subetiquetas). Con DAVx⁵ en modo «categorías» aparecen como grupos en la app Contactos, y añadir o quitar a alguien de un grupo en el móvil cambia su etiqueta en Agendario. Tras actualizar, el móvil vuelve a descargar los contactos solo.
- **Efemérides**: contactos relacionados (varios) en cada efeméride; la ficha del contacto muestra sus efemérides; botón «Aceptar» en la ventana de la efeméride.
- **Relaciones**: en lugar de una lista interminable, buscador para elegir a la persona (también en el móvil).
- **Manual en PDF** en el menú, debajo de «Acerca de».
- **Seguridad**: freno a la fuerza bruta en el inicio de sesión y CardDAV; mismo tiempo de respuesta exista o no el email; token de imágenes aparte en la app (el de la sesión ya no va en direcciones); cambiar la contraseña cierra las demás sesiones y hay botón «Cerrar sesión en los demás dispositivos»; la contraseña provisional se cambia antes de nada; cerrar sesión en la app cierra también la sesión en el servidor; cabeceras CSP/Permissions-Policy/Referrer-Policy; protección SSRF ampliada; las sesiones caducadas se borran solas; la app de Android ya no entra en las copias de seguridad de Android (allí estaría su token).
- **Licencia**: GNU AGPL v3 o posterior (`LICENSE`).
- Limpieza de código (subida de imágenes unificada, importaciones sobrantes) y margen en los selectores.
- ⚠️ Actualiza también la APK: la 1.0 del servidor ya no acepta la forma antigua de cargar fotos de las APK anteriores.

## 0.18.0-beta
- **Efemérides**: la pestaña Fechas tiene ahora dos pestañas, «Eventos» (lo de siempre) y «Efemérides»: tus fechas personales sin contacto (un coche nuevo, un ascenso, un viaje…) con emoji, foto, descripción y un comentario personal largo que solo ves tú. Las que se recuerdan cada año salen también en el calendario de Eventos con su emoji y «hace N años».
- **Calendario para suscribirse** (Ajustes → Sincronización): enlace privado .ics para ver tus fechas en Google Calendar, iPhone, Mac, Fastmail u Outlook; eliges si incluye Eventos, Efemérides o ambos; el enlace se puede cambiar o quitar. También «Descargar .ics». El comentario personal y las fotos nunca salen de Agendario.
- **Ver la foto en grande**: tocar la foto de un contacto la abre a pantalla completa (zoom con dos dedos o doble toque; se cierra deslizando hacia abajo). Cambiar o quitar la foto está en el visor.
- **Portada**: imagen apaisada detrás de la cabecera de la ficha (botón «Portada», con recorte 3:1). Solo se ve en Agendario (no existe un campo estándar en vCard/CardDAV), pero va en las copias de seguridad y en los .vcf que exporta Agendario.
- **Búsqueda por teléfono**: busca solo en los números (antes se colaban contactos por las cifras de identificadores internos) y entiende «0034…» como «+34…».
- **Desplegables de etiquetas** (móvil, casa, trabajo…): flecha más grande y fácil de tocar; los tipos se muestran con mayúscula inicial («instagram» → «Instagram»).
- **App: aviso tras la llamada**: si falta el permiso de notificaciones (p. ej. el registro se activó antes de existir el aviso), la app lo pide al abrirse; en Ajustes → Aplicaciones externas se ve si están permitidas, con botón «Permitir notificaciones».

## 0.17.0-beta
- **Varias copias de seguridad**: en Ajustes → Copias, cada copia va en su pestaña con el nombre que le pongas (p. ej. «NAS» por NFS y «Drive» por Google Drive), con su destino, contraseña, programación y registro propios. «+ Nueva copia» añade todas las que quieras; cada una se puede renombrar o quitar. La copia que ya tenías pasa a ser la primera pestaña («Copia principal»), sin perder nada.
- **Buscador**: corregido que al escribir desaparecieran el campo y el teclado en el móvil.
- **Índice de iniciales** (app): letras más grandes; flota sobre la lista sin estrecharla.
- **Ventanas a pantalla completa** (como el historial de sincronización): ya no se meten debajo de la barra de estado y el reloj.
- **Galaxy Fold abierto**: en la cabecera de la ficha, de las etiquetas para abajo va bajo la foto a todo el ancho, como con el móvil cerrado.
- **Email en la app**: abre la app de correo del teléfono (la elegida en Ajustes si está instalada, si no la predeterminada), nunca la web en el navegador. El desplegable ▾ añade «Abrir con…» con las apps de correo instaladas.

## 0.16.0-beta
- **Etiquetas de teléfonos, emails y webs**: desplegable propio con la lista completa al tocar (las tuyas, las habituales y las que ya usan tus contactos), filtro al escribir y «+ Crear "…"». Si sales escribiendo una nueva, pregunta si se crea.
- **Fechas importantes**: botón ✏️ para editar nombre, día, mes y año (opcional), también el cumpleaños. **Selector de emoji completo**: buscador, recientes, categorías y escribir o pegar cualquiera.
- **Ficha**: los recuadros de Ideas, Fechas, Relaciones y Regalos recibidos van en mosaico (cada uno pegado al de encima).
- **App Android**: aviso al colgar con un contacto «¿Quieres apuntar algo?», con «Escribir nota» desde la propia notificación y «Abrir ficha» (solo llamadas atendidas de más de 30 s; desactivable en Aplicaciones externas).
- **App Android**: índice de iniciales a la derecha, translúcido, pegado al borde; se toca o se desliza el dedo y una burbuja enseña la letra.
- **App Android**: incluye todo lo de la 0.15 (logotipos transparentes, recorte de fotos, relaciones nuevas, «Duplicados» oculto sin duplicados, arreglos del mapa y los menús).

## 0.15.0-beta (servidor y web; la APK sigue en la 0.14.2)
- **Logotipos transparentes**: las imágenes con transparencia se guardan en PNG y se ven transparentes (con un fondo claro suave detrás, también en modo oscuro), centradas con margen para que el círculo no corte las esquinas. Se envían también en PNG a Fastmail y a la agenda del móvil. Las fotos normales siguen en JPEG.
- **Recortar la foto** al subirla (contactos y tu foto de perfil): arrastrar para encuadrar, acercar y girar, con la vista previa en círculo.
- **Relaciones nuevas**: primo/a, tío/a ↔ sobrino/a, cuñado/a y suegro/a ↔ yerno/nuera (con su inversa automática).
- **«Duplicados»** solo aparece en las pestañas cuando hay duplicados.
- Corregido: buscar una dirección en el mapa desde la edición del contacto guardaba la ficha y salía de la edición.
- Corregido: los menús desplegables (como «Abrir con…» del mapa) ya no se salen de la pantalla en el móvil.

## 0.14.2-beta
- **Registro de llamadas**: corregida la primera carga «desde una fecha», que se ignoraba y solo leía las llamadas a partir de ese momento. La sección enseña cuántas llamadas se leyeron, cuántas se guardaron, cuántas ya estaban y cuántas eran de números que no son contactos.
- **Ventanas en el móvil**: ya no quedan pegadas a los bordes (registro de llamadas, Acerca de, imagen e idea de regalo).

## 0.14.1-beta
- **App**: «Ordenar por…» en la cabecera (pestaña Contactos); la fila de herramientas solo aparece al marcar contactos.
- **App**: «Acerca de Agendario» se abre como ventana emergente (antes quedaba detrás de la hoja) y está debajo de «Cambiar de servidor».
- **Registro de llamadas**: corregido el fallo por el que la sección no aparecía (la app se quedaba esperando a la parte nativa sin respuesta). Ahora siempre se ve en Ajustes → Aplicaciones externas y, si algo falla, enseña el error exacto.

## 0.14.0-beta
- **Modo sin conexión** (app y web): se guarda en el dispositivo una copia de todas las fichas y de las pantallas visitadas. Si el servidor no responde ves lo guardado (con aviso arriba), puedes buscar, y los cambios en contactos, llamadas, apuntes e ideas de regalo se guardan en cola y se envían solos al volver la conexión.
- **Registro de llamadas automático** (app Android): con tu permiso, las llamadas hechas, recibidas y perdidas con tus contactos se guardan solas al colgar, aunque llames desde el teléfono del sistema. Primera carga con el historial del móvil (todo o desde una fecha), sin duplicar las apuntadas a mano; revisión de respaldo cada 2 horas; aviso de la optimización de batería. En ⚙️ Ajustes → Aplicaciones externas.
- **Pestaña Regalos**: quién tiene fechas con 🎁, su próxima fecha y sus ideas (con miniatura y estado), ordenable por fecha o nombre, en dos columnas en el ordenador y «+ Idea» directo.
- **Ideas de regalo**: botón **🛒 Comprar** (abre la tienda y luego eliges para qué fecha es), distintivo **✅ Comprado** y botón **🎁 Regalar**. **Miniatura** de cada idea, sacada sola de la web del enlace o subida a mano.
- **Compartir → «Añadir idea de regalo»** desde el navegador del móvil (APK y PWA instalada): enlace, título e imagen ya puestos; eliges para quién.
- **Galaxy Fold / pantallas anchas**: barra lateral de navegación y lista + ficha a la vez; cambia al plegar y desplegar.
- **App**: el icono del tema se cambia al salir de Apariencia (sin reiniciar a cada toque); solo se ofrecen las apps de correo y mensajería instaladas; la píldora de abajo es más translúcida, tiene «Regalos» y se esconde con el teclado; la hoja de tu cuenta se cierra deslizando hacia abajo y tiene «Acerca de».
- **Móvil**: la lista muestra todos los contactos (sin páginas), «Ordenar por…» arriba a la derecha y la casilla de marcar todos solo cuando hay algo marcado; en la ficha, de las etiquetas para abajo va a todo el ancho.
- **Importar y exportar .vcf** pasan a ⚙️ Ajustes → Sincronización; «Acerca de Agendario» al menú de usuario.

## 0.13.0-beta
- **Temas de color**: Índigo, Océano, Laguna, Lavanda, Arcilla y Grafito (casi monocromo), en ⚙️ Ajustes → Apariencia. Cada uno con su icono en ese tono (en la web, la pestaña del navegador; en Android, el icono del lanzador). En la app, además, «Tu fondo de pantalla» (Material You). El tema se guarda en tu cuenta y te sigue en todos tus dispositivos.
- **Ajustes en pestañas**: Cuentas, Aplicaciones externas, Sincronización, Apariencia y Copias.
- **Foto de perfil**: sube la tuya o marca uno de tus contactos como «mi ficha» y se usa su foto. En la web sale a la izquierda del menú; en la app, abajo a la derecha.
- **Menú de usuario** con el selector Claro / Oscuro / Auto con iconos (web y app).
- **App de correo por defecto** (sistema, Gmail, Outlook, Fastmail o Proton Mail) en Aplicaciones externas.
- **CardDAV**: lista de las libretas que verá el móvil al marcar etiquetas, con su ruta completa («Agendario · Familia › Primos»).
- **Copias**: botón «Limpiar registro» (no borra las copias).
- **App Android**: barra superior más baja que siempre dice «Agendario»; la barra inferior es una píldora flotante translúcida y tu foto sustituye a «Más».
- Fuera la barra de letras (abecedario) de la lista.

## 0.12.1-beta
- **App Android**: la barra superior ya no se monta sobre la barra de estado (Android 15 y posteriores dibujan la app de borde a borde); lo mismo en el login, los diálogos y el mapa.
- **Lista**: el buscador ya no parpadea al desplazarse; se recoge al bajar y vuelve al subir con un margen y una pequeña pausa.

## 0.12.0-beta
- **App Android** (primera APK, `apps/mobile`, Capacitor 8) con diseño **Material 3 / Material You**: toma los colores del fondo de pantalla (Android 12+), modo oscuro, barra de navegación abajo (Contactos, Fechas, Duplicados, Más), botón flotante «Nuevo», hoja inferior con el resto de opciones, botón atrás de Android, vibración suave e icono temático (Android 13+). La primera vez pregunta la dirección del servidor y comprueba que responde. Todo lo de la web está dentro.
- **Servidor CardDAV** en `/dav/` para la agenda del móvil y del Mac (DAVx⁵, iPhone, macOS): una libreta con todo y, si quieres, una por etiqueta (con sus subetiquetas). En ⚙️ Ajustes → CardDAV eliges las libretas y ves la dirección e instrucciones.
- **Subetiquetas ↔ grupos de Fastmail**: al sincronizar, las subetiquetas se convierten en grupos de Fastmail («Familia › Primos») y los grupos creados en Fastmail llegan como subetiquetas.
- **Gestión de usuarios** (⚙️ Ajustes → Usuarios, solo administradores): crear usuarios con contraseña temporal (se les pide cambiarla al entrar), poner otra contraseña, hacer o quitar administrador, desactivar, y elegir el modo de registro sin tocar el `.env`. Cada uno puede cambiar su contraseña en ⚙️ Ajustes → Cuenta.
- **Regalo y emoji por evento**: en Fechas importantes, cada fecha (cumpleaños, santo, aniversario…) tiene 🎁 para decir si toca regalo y un emoji propio para el calendario.
- **Aviso de regalos en la pestaña Fechas**: 🎁 rojo si hay algo a menos de 30 días sin regalo, amarillo si solo hay ideas.
- **Lista**: buscador, etiquetas y barra de herramientas siempre visibles (en el móvil el buscador se esconde al bajar y vuelve al subir). Las etiquetas muestran la ruta completa (`Personal › Familia`).
- **Pestañas con su propio tono** (Contactos índigo, Fechas ámbar, Duplicados violeta) y sin títulos repetidos en Fechas.
- **Ficha**: fuera el título «Celebraciones»; direcciones en dos columnas con el minimapa a la derecha.
- `scripts/fotos-google.py`: trae las fotos de perfil de Google Contacts a los contactos que no tienen foto.
- Corregido: el número de contactos de cada usuario.

## 0.11.0-beta
- **Ficha más compacta**: foto a la izquierda y, a la derecha, nombre, puesto y empresa, etiquetas, Llamar/WhatsApp/Email y los botones ✏️ Editar, 🕘 Historial y 🗑️ Borrar.
- **Teléfonos y Emails** en dos recuadros de la misma altura. Las **llamadas y apuntes** van plegados dentro de Teléfonos (botón «Llamadas y apuntes»).
- **Celebraciones**: Ideas para regalos, 📅 Fechas importantes (con el cumpleaños), 👪 Relaciones y 🎀 Regalos recibidos en cuatro recuadros.
- **Trabajadores** en la ficha de una empresa (los contactos que la tienen enlazada), con llamada rápida y «+ Añadir trabajador».
- **Relaciones recíprocas**: al crear una relación se crea la inversa en el otro contacto (cónyuge ↔ cónyuge, padre/madre ↔ hijo/a, jefe/a ↔ trabaja para…) y al borrarla se borra en los dos. Las que ya había se han completado.
- **Fechas**: calendario más pequeño, a la derecha de la lista en ordenador; iconos más grandes con el número de eventos del día.
- **Santos automáticos desactivados** (se pueden volver a activar en Ajustes → Fechas).
- **Lista**: pestañas del abecedario sobrias, «Todos · N» en el chip, la barra fija queda pegada a la cabecera (ya no asoman los contactos por el hueco) y el «1–50 de N» va junto al paginador.
- **Menú** con icono de hamburguesa y texto, y cada opción con su icono.
- **Combinar manualmente**: en «Quedará» eliges la etiqueta de cada teléfono, email y web (de tu lista; si escribes una nueva pregunta si la crea) y los reordenas con ▲▼. Las etiquetas que solo cambian en mayúsculas se unifican.
- **Mapa**: la capa «Callejero» pasa a Esri (la de CARTO ahora pide clave) y hay una nueva «IGN España». Si una capa no carga, el mapa cambia solo a OpenStreetMap. El menú «Abrir con…» ya no queda debajo del mapa.
- `scripts/limpiar-telefonos.sh`: quita +34 y espacios de los teléfonos y pone las etiquetas con mayúscula y tilde.

## 0.10.0-beta
- **Fechas con calendario mensual**: navegas mes a mes; cada día con eventos lleva un icono de regalo **rojo** (sin ideas), **amarillo** (con ideas) o **verde** (comprado o regalado). Recuerdos y otras fechas, punto gris. Debajo, los próximos 30 días, el mes elegido o el día que toques.
- **Regalos: idea → comprado → regalado**. Al marcar una idea como comprada eliges para qué es (Cumpleaños 2027, Santo, Navidad, Reyes u otra fecha). Si pasa la fecha sin marcarlo como regalado, aviso en la pestaña **Fechas** (🛍️) y en el calendario.
- **Santos automáticos** por el nombre (santoral español). Se pueden quitar en cada contacto o desactivar en Ajustes → Fechas. Si pones un santo a mano, manda ese.
- **Subetiquetas**: una etiqueta puede ir dentro de otra y se pueden **reordenar** (Etiquetas: ▲▼ y «Mover a…»). Filtrar, exportar o sincronizar una etiqueta incluye sus subetiquetas. La fila de etiquetas de la lista ya no se corta y muestra las subetiquetas de la elegida.
- **Abecedario arriba**, a todo el ancho, como las pestañas de una agenda.
- **Combinar** desde la lista: marca dos contactos y pulsa «Combinar» para abrir la combinación manual.
- **Reordenar teléfonos, emails y webs** en el formulario (▲▼).
- **Etiquetas de teléfonos y emails** (móvil, casa…): la lista crece con las tuyas; si escribes una nueva, pregunta si la crea.
- **Historial de sincronizaciones**: en Ajustes → Sincronización → Historial, qué se dio de alta, se modificó o se borró en cada pasada, con filtros y buscador (60 días).

## 0.9.0-beta
- **Sincronización con Fastmail** (o cualquier servidor CardDAV), en ⚙️ Ajustes → Sincronización:
  - Bidireccional y con fotos. Solo los contactos con las **etiquetas que elijas** para ese servicio; de cada uno, los datos de esas etiquetas y los que no tienen etiqueta.
  - Quitar la etiqueta lo borra del servicio (no de Agendario); lo creado en el servicio llega con su etiqueta; lo borrado en el servicio va a la papelera; si cambia en los dos sitios gana lo más reciente (el otro queda en el historial).
  - La primera vez, **vista previa**: qué se empareja, qué se envía y qué llega. Las parejas se combinan sin perder datos.
  - Se conservan los datos del servicio que Agendario no maneja (Skype, redes…). Los grupos de Fastmail se respetan.
  - Freno de seguridad: si de golpe se fuera a borrar más de la mitad, se para y pregunta.
  - Automática cada 5 min a 12 h, o a mano.
- **Mapa para ubicar direcciones**: «🗺️ Ubicar en el mapa» abre un mapa grande con buscador y una **chincheta que se arrastra** al portal exacto. Capas: Callejero, OpenStreetMap, Satélite y Ortofoto PNOA del IGN (España). El mapa de la ficha usa la capa que elijas.
- **Lista**: barra con el **abecedario** a la derecha (toca o desliza) y **ordenar por** nombre a mostrar, nombre, apellidos, empresa o apodo (se recuerda en cada dispositivo; los que no tienen ese dato van al final).
- **Ficha**: el botón **Editar** pasa arriba a la derecha, con su lápiz.
- **Formulario**: foto y **etiquetas** también al crear o editar; el campo «Nombre (o nombre de empresa)».
- Los avisos al borrar dicen que va a la papelera (antes decían «No se puede deshacer»).

## 0.8.3-beta
- El botón **Copiar** (código de Google Drive y «Copiar dirección» del mapa) funciona también entrando por `http://IP:3002`, sin HTTPS, y confirma «✓ Copiado».
- Nueva descripción de la app en Ajustes → Acerca de.
- Imagen Docker: la parte de JavaScript se compila sin emulación en GitHub Actions (más rápido y fiable para ARM).
- `CLAUDE.md`: guía del proyecto para trabajar con Claude Code.
- El ID y el secreto de la app de Google ya no van en el código (GitHub bloquea subirlos): llegan por `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` (en el `.env`, o de serie en la imagen de Docker Hub).

## 0.8.2-beta
- **Google Drive listo para usar**: la app «Agendario» de Google viene integrada. En Ajustes → Copias de seguridad elige Google Drive, indica la carpeta y pulsa **Conectar**: escribe el código en google.com/device con tu cuenta y listo. Agendario solo ve los ficheros que crea él.
- Se quita OneDrive (registrar la app de Microsoft exige un directorio de Azure). Las nubes disponibles quedan en Google Drive.
- Política de privacidad en `docs/privacidad.md`.

## 0.8.1-beta
- **NFS más sencillo**:
  - Al salir del campo del servidor, Agendario consulta las **carpetas que comparte** y las ofrece en una **lista** (con a qué IPs las permite). También se puede escribir otra ruta.
  - Agendario se conecta desde un puerto «privilegiado», así que **ya no hace falta la opción «insecure»** en el NAS: basta con dar permiso de lectura/escritura a la IP del servidor (el `docker-compose.yml` incluye el ajuste `net.ipv4.ip_unprivileged_port_start`).
  - El usuario y grupo (UID/GID) pasan a «avanzado», con la explicación de cuándo hacen falta.
  - Mensajes de error que dicen qué falla: si la ruta no está entre las compartidas (y cuáles hay) o a qué IPs permite la carpeta.

## 0.8.0-beta
- **Todo pasa a llamarse Agendario**: carpeta `/opt/agendario`, script `actualizar-agendario.sh`, zip `agendario-*.zip`, imagen `agendario-local`, base de datos y contenedores `agendario`. **Migración automática**: la primera vez, si existe `/opt/contactos`, el script ofrece copiar todos los datos (base de datos, fotos, copias, `.env` y `actualizar.conf`) y deja la instalación antigua parada e intacta. Hay que volver a iniciar sesión.
- **Modo oscuro**, con selector en ⚙️ Ajustes → Apariencia: automático (el del sistema), claro u oscuro.
- **Copias de seguridad**:
  - **NFS desde la propia app**: Agendario lleva su propio cliente NFSv3 (servidor, ruta exportada, carpeta y UID/GID), sin montar nada ni tocar el `docker-compose.yml`.
  - **Google Drive y OneDrive con código de dispositivo**: «Conectar» muestra un código para escribir en google.com/device o microsoft.com/devicelogin y lo detecta solo; sin páginas que no cargan ni direcciones que copiar. En Google, acceso solo a los ficheros de Agendario. (Necesita las apps registradas: ver `docs/registrar-apps.md`.)
  - **Probar conexión** funciona con los datos del formulario, antes de guardar.
  - **Retención**: un solo número, «Copias a guardar» (las más recientes).
  - En Google Drive y OneDrive la carpeta es obligatoria.
  - Se quitan Dropbox y WebDAV.
- **Script de actualizar**: el token de GitHub puede ir en `actualizar.conf` (`GITHUB_TOKEN`); se usa sin mostrarlo ni guardarlo en otro sitio.
- **Docker Hub**: GitHub Actions publica la imagen (Intel/AMD y ARM) en `dagarines/agendario` con cada etiqueta de versión.

## 0.7.0-beta
- **Nuevo nombre e imagen: Agendario.** Icono de libreta con pestañas y lápiz, y la interfaz pasa a la paleta índigo. El texto de la versión, abajo a la derecha, es más grande. (La instalación sigue en `/opt/contactos` y el script de actualizar es el mismo.)
- **Historial de cambios** (60 días) por contacto: creación, cada campo modificado (antes y después, quién y cuándo), borrado, combinación y restauración. Icono de historial en la lista. En la ficha, botón **Historial** con la cronología: deshacer un campo, ver la versión completa, recuperar un campo de esa versión o restaurarla entera.
- **Papelera**: los contactos borrados se pueden restaurar durante 60 días (con su foto y los enlaces de empresa); después se eliminan solos. Borrar un contacto ya no borra su foto al momento.
- **Llamadas y apuntes** por contacto (privados): llamadas salientes, entrantes y perdidas con duración, reuniones, mensajes y notas. Al volver de una llamada hecha desde la ficha, ofrece apuntarla.
- **Botones Llamar · Mensaje · Email** en la ficha, con teléfono, email y app de mensajería por defecto (WhatsApp, WhatsApp Business, Telegram, Signal o SMS), generales en **Ajustes** y cambiables por contacto con ☆.
- **Ajustes** (⋯ → Ajustes) con **copias de seguridad automáticas cifradas** (age): destino local, NFS, SMB, WebDAV, Google Drive, Dropbox u OneDrive (con «Conectar», sin registrar apps), programación, retención diaria/semanal/mensual, contraseña, copia manual, registro, descarga y **restauración** (con copia previa del estado actual).
- **Ficha**: los datos van en bloques con título (Teléfonos, Emails, Direcciones, Webs, Otros datos, Notas).
- **Edición**: el tipo de cada dirección (casa, trabajo, particular…) va aparte, en su cabecera, y los campos llevan su nombre.
- **Combinar manualmente**: «＋ Añadir un campo que no tiene ninguno» (empresa, cargo, cumpleaños, email, dirección, notas…) y «＋ Añadir» datos nuevos en la columna Quedará.
- El icono de etiqueta de cada dato y su «+» quedan alineados y del tamaño del texto.
- Imagen Docker con rclone y zona horaria (`TZ`, por defecto Europe/Madrid).

## 0.6.0-beta
- **Direcciones geolocalizadas**:
  - En el formulario, cada dirección tiene un **buscador** (OpenStreetMap, a través de Photon): al elegir un resultado se rellenan los campos y se guardan las coordenadas.
  - **📍 Geolocalizar** una dirección ya escrita: busca con lo escrito y, al elegir el resultado, guarda las coordenadas y solo rellena los campos vacíos (no se pierden detalles como el piso o la puerta).
  - Las búsquedas pasan por el servidor (con caché y como mucho una por segundo). Se puede usar un Photon propio con `GEOCODER_URL` o desactivarlo con `GEOCODER=off`.
- **Abrir en mapa**: un botón por dirección que se adapta al dispositivo (en Android abre el selector de apps de mapas, en iPhone Apple Maps y en el ordenador Google Maps) y un menú ▾ «Abrir con…» Google Maps, Apple Maps, Waze u OpenStreetMap, o copiar la dirección. Si la dirección está geolocalizada, la ficha muestra además un mapa pequeño.
- **Lista**: icono por contacto con el estado de geolocalización (geolocalizado, a medias, sin geolocalizar o sin dirección) y nuevo orden **«Sin geolocalizar primero»**, para ir completando los que faltan.
- **Empresa enlazada**: al cambiar el nombre del contacto de la empresa, se actualiza en todos los contactos enlazados (también los que ya estaban desactualizados, al instalar esta versión).
- **Combinar manualmente**: un valor movido a otro campo se puede devolver a su sitio con «— No mover —» en el desplegable o con «↩ Deshacer».
- **Duplicados**: los botones de cada pareja se reparten a lo ancho de la tarjeta.
- Al combinar, si la misma dirección solo estaba geolocalizada en uno de los dos contactos, se conservan sus coordenadas.

## 0.5.1-beta
- **Empresa enlazada a un contacto** (opcional): en el formulario, el botón 🔍 junto a «Empresa» busca y enlaza un contacto de la agenda. En la ficha, la empresa enlaza con la ficha de ese contacto. Al combinar, el enlace va con el valor de empresa elegido; si se borra el contacto de la empresa, se conserva el texto.
- **Combinar manualmente** rediseñado: cada campo en su propio recuadro (alternando tonos) con el nombre del campo bien visible, y tres columnas: contacto principal, contacto a eliminar y **Quedará**, que muestra en todo momento cómo quedará el contacto (también para teléfonos, emails, direcciones, notas y foto). Las cabeceras de columna se quedan fijas al bajar.
- **Vista previa**: los campos que cambian respecto al contacto principal se resaltan en amarillo con la marca «cambia».
- **Desplegables**: la misma flecha, más grande, en todos los desplegables de la app.

## 0.5.0-beta
- **Etiquetas en cada teléfono, email y dirección**: en la ficha, el botón 🏷️ de cada dato lo asocia a una de las etiquetas del contacto (si eliges otra, se añade también al contacto). Varios datos pueden llevar la misma etiqueta; los que no llevan ninguna son los generales.
  - Al **filtrar** la lista por una etiqueta se muestran el teléfono y el email de esa etiqueta.
  - Al **exportar** por etiqueta (desde *Etiquetas → Exportar*, o la selección con la lista filtrada) cada contacto sale con los datos de esa etiqueta; si no tiene ninguno de ese tipo, con los generales.
  - Al quitar una etiqueta de un contacto, sus datos dejan de tenerla. Al combinar, la etiqueta viaja con el dato.
  - Los contactos que ya tenías se preparan solos al actualizar.
- **Combinar manualmente**: cada campo muestra cómo «Quedará» y se puede escribir a mano. Además, «↪ Mover a otro campo…» lleva un valor a otro campo (por ejemplo, la empresa que venía en «Nombre» pasa a «Empresa»).
- **Ver fichas completas**: botones ✏️ Editar y 🗑️ Borrar en cada ficha.
- **actualizar-contactos.sh**: el `docker-compose.yml` de `/opt/contactos` se sincroniza siempre con el de la versión (guarda una copia fechada del anterior y enseña los cambios), y al arrancar comprueba que Docker publica el puerto del `.env` hacia el 3002 del contenedor.

## 0.4.4-beta
- **Puerto 3002 en todas partes**: la app escucha también en el 3002 dentro del contenedor (antes 3000, el mismo que PVEMon). El script de actualización detecta un `docker-compose.yml` o un `.env` antiguos con el 3000 y ofrece corregirlos.
- **Duplicados con varios contactos en el grupo**:
  - Cada tarjeta muestra los motivos de *esa pareja* (antes mostraba los de todo el grupo y parecía que la pareja era otra).
  - Al pasar a la siguiente pareja del grupo la tarjeta empieza de cero: el principal vuelve a ser el más completo y no queda nada marcado (antes se arrastraba la elección de la pareja anterior).
  - Se indica quién más hay en el grupo y que se revisará después.
- Botón **✏️ Editar** en cada contacto de la tarjeta de duplicados y en «Combinar manualmente»; al guardar se vuelve a la misma pantalla.

## 0.4.3-beta
- **Corregido**: en los grupos de más de dos posibles duplicados, «No son duplicados» volvía a mostrar la misma pareja. Ahora cada tarjeta enseña siempre una pareja que no hayas descartado y pasa a la siguiente hasta resolver el grupo.
- **Corregido**: «Combinar todos» podía combinar una pareja marcada como «no son duplicados» si estaba en un grupo de más de dos. Ahora combina pareja a pareja y respeta los descartes.
- Pantalla más ancha en escritorio y botones de cada pareja de duplicados en una sola línea.
- «No son duplicados» tiene contorno como el resto de botones.

## 0.4.2-beta
- Nuevo **`actualizar-contactos.sh`**, que funciona como el `actualizar.sh` de PVEMon: va en `/opt`, usa el único `contactos-*.zip` de `/opt` (ignora los zips de otras apps), descomprime en `/var/tmp/contactos-build`, construye la imagen `contactos-local`, recrea los contenedores, pregunta al empezar si subir a GitHub, borra el zip al terminar y se actualiza a sí mismo.
- La configuración de GitHub va aparte, en `/opt/contactos/actualizar.conf`, con un `actualizar.conf.example` siempre al lado. Si no existe, el script lo avisa y actualiza solo en local.
- GitHub como en PVEMon: las betas van a la rama `beta` y las estables a `main` (con opción de borrar la etiqueta anterior).
- `/opt/contactos` queda solo con lo necesario para funcionar: `docker-compose.yml`, `.env`, `data/` y la configuración.
- Sustituye al `scripts/actualizar.sh` anterior.

## 0.4.1-beta
- **Selección**: las acciones (Exportar, + Etiqueta, − Etiqueta, Borrar) aparecen arriba, junto a la casilla de seleccionar, y se quedan fijas al desplazarte por la lista. Ya no hay barra inferior.
- El desplegable de opciones de selección es más grande y va unido a la casilla.
- **Diálogos con el diseño de la app** en lugar de las ventanas del navegador (confirmaciones de borrado, avisos y errores).
- **Duplicados**:
  - Se marca claramente cuál es el **★ Principal** (el que manda al combinar) y se puede cambiar con «Hacer principal».
  - Para borrar, se pulsa uno de los dos contactos y después **Borrar** (desactivado hasta que haya uno marcado).
  - Nuevo **Ver fichas completas**: los dos contactos uno junto a otro con todos sus datos.
  - Nueva **Vista previa**: muestra cómo quedará el contacto combinado, con lo que viene del otro marcado como «+ de …» y lo que se descarta tachado. Desde ahí se puede cambiar el principal o combinar.
  - «Combinar manualmente» abre con el principal que se haya elegido en la tarjeta.

## 0.4.0-beta
- **Selección múltiple** en la lista de contactos: casilla en cada contacto y menú para seleccionar los de la página, todos los del filtro o toda la agenda. La selección se mantiene al cambiar de página o de filtro.
- **Acciones en bloque** sobre la selección: exportar a .vcf (opcionalmente con ideas de regalo), añadir una etiqueta (existente o nueva), quitar una etiqueta y borrar. Al borrar solo se borran tus contactos; los que te han compartido se saltan y se indica cuántos.
- **Duplicados rediseñados**, al estilo de Google Contacts: cada pareja en una tarjeta con los dos contactos uno junto al otro y cuatro opciones: *Borrar uno*, *Combinar* (automático), *Combinar manualmente* y *No son duplicados*. Nuevo botón **Combinar todos**.
- **Combinar manualmente**: «Seleccione los elementos a conservar de cada contacto». Se marca cuál es el *contacto principal* y cuál el *contacto a eliminar*; se pueden conservar elementos de los dos (por ejemplo, las dos direcciones). Las casillas vienen marcadas con lo que haría la combinación automática.
- Al borrar un contacto se borra también su foto del disco.

## 0.3.1-beta
- **Duplicados** pasa al menú principal, con un contador de grupos pendientes, y la lista de contactos muestra un aviso «Revisar y combinar» cuando hay posibles duplicados.
- Nuevo menú **⋯** con Grupos, Etiquetas, Importar, Exportar y Salir.
- **Paginación** de la lista de contactos: 50 por página por defecto, a elegir entre 25, 50, 75, 100 o todos (se recuerda en cada navegador). Al volver de una ficha sigues en la misma página.
- Búsqueda **sin distinguir acentos** («lucia» encuentra «Lucía») y teléfonos sin importar espacios ni guiones («611 22 33» encuentra «611223344»).
- La versión queda siempre visible abajo a la derecha de la pantalla.
- Las fotos de la lista se cargan a medida que aparecen (más rápido con muchos contactos).

## 0.3.0-beta
- **Duplicados**: detecta posibles duplicados entre tus contactos (mismo email, mismo teléfono —comparando los 9 últimos dígitos—, mismo nombre sin tener en cuenta acentos, orden ni tratamientos como «Dr.», o nombre contenido en otro). Ignora teléfonos y emails compartidos por más de 4 contactos (centralitas, info@…).
- **Panel de fusión** campo a campo: propone como principal el contacto más completo; eliges qué valor queda en cada campo, qué teléfonos, emails, webs y direcciones conservar, la foto y las notas (o las dos unidas). Los grupos de más de dos se revisan por parejas, uno tras otro.
- Al fusionar se trasladan etiquetas, ideas de regalo, regalos recibidos, fechas, relaciones y compartidos. El contacto fusionado recuerda los UID de los absorbidos para no recrearlos al reimportar.
- «No son la misma persona» descarta la pareja (se puede deshacer desde la lista de duplicados).
- Número de versión discreto en el pie de página.

## 0.2.1-beta
- El puerto por defecto pasa a ser el **3002**.
- Nuevo script `scripts/actualizar.sh`: instala o actualiza desde el zip y sube el código a GitHub con su etiqueta de versión (cuando el repositorio esté configurado).

## 0.2.0-beta
- Etiquetas personales con color, filtro en la lista de contactos y gestor de etiquetas (con «Borrar con contactos» para deshacer importaciones).
- Importación de ficheros .vcf (vCard 2.1, 3.0 y 4.0): uno, varios o una carpeta entera, con fotos, categorías como etiquetas y detección de duplicados.
- La exportación .vcf incluye las etiquetas (`CATEGORIES`).

## 0.1.0-beta
- Primera versión: usuarios, contactos con foto, visibilidad privada, compartida o pública, grupos, ideas para regalos, regalos recibidos, fechas importantes, relaciones, próximas fechas, exportación vCard y PWA.
- El contenedor ajusta solo los permisos de la carpeta de datos (sin `chown` manual).
