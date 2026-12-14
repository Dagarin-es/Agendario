# Beta privada: espacio privado cifrado (rama `beta-privado`)

> **Giro de diseño (3.0.0-beta.9, 13-12-2026): marcar y ocultar.** Daniel decidió que el cifrado en el cliente era excesivo: se busca una opción *discreta* para que ojos curiosos no vean los contactos. Ahora el servidor guarda todo como siempre, cada cosa lleva una marca de privacidad (0 normal, 1 privado, 2 más privado) y solo se entrega con el espacio abierto (clave 1 o clave 2). Lo privado **no se sincroniza** (Gmail, Fastmail, CardDAV, calendarios, Todoist); lo que ya estuviera fuera **se queda como está**. Se pueden marcar un contacto entero, o fechas, ideas de regalo, apuntes y citas sueltos. Lo de abajo describe el diseño cifrado anterior (betas 3-8) y queda solo como historia; el detalle técnico vigente está en `CLAUDE.md`.


Rama de prueba, partiendo de `main` 2.8.1. **No se mezcla con `main` ni con `lite`.** Si Daniel decide no seguir, se borra la rama (GitHub y local) y no queda nada.

## Idea (decidida con Daniel el 12-12-2026)

Un **espacio privado opcional** (solo si el usuario lo activa) con **dos niveles** y dos claves, sin que se note que hay dos niveles.

- **Clave 1** abre el nivel 1 (privado). **Clave 2** abre los dos niveles (privado y «más privado»).
- Cifrado **en el cliente** (web o APK); el servidor solo guarda datos cifrados y el baúl de claves. Funciona igual en web y APK; si se cambia de móvil basta con la clave.
- **Sin recuperación**: si se pierde la clave se pierde lo privado. Avisarlo muy claro al activar.
- Se recomiendan claves largas (frase), no solo PIN de 4-6 cifras: quien robe el servidor o una copia podría probar claves sin límite.

## Cómo se pide la clave

- Gesto: **5 toques seguidos (menos de 3 s) en la cabecera (la barra de arriba)** (título, nombre o foto del usuario). Alternativa de pulsación larga para TalkBack.
- Pantalla de clave idéntica para todos, sin pistas de niveles. Clave mala: «Clave incorrecta» con espera entre intentos, sin borrar nada. Si no hay espacio privado, la pantalla y la respuesta son las mismas.
- Desbloqueado: **candado azul en la cabecera** (el mismo para las dos claves); al pulsarlo se bloquea. Bloqueado, **no se ve ningún candado**.
- Bloqueo automático al salir de la app, apagar la pantalla o tras unos minutos sin usarla (se borran de memoria claves y datos descifrados).
- No se pide la clave en el buscador (el teclado la memorizaría). Sin huella para el nivel 2.

## Marcar elementos

- Un **selector en cada elemento** (regalo, cita, fecha importante, nota…) y en la ficha del contacto (contacto entero). Solo aparece con una clave puesta.
  - Clave 1: dos opciones (normal / privado).
  - Clave 2: tres opciones (normal / privado / más privado).
- En las listas, el mismo candado para los dos niveles. Subir un elemento al nivel 2 solo se puede con la clave 2.
- Interruptor en la ficha: «lo nuevo de este contacto es privado».
- Al marcar: se cifra y se borra el original en claro; si ya estaba sincronizado (calendario, Gmail…) se retira de allí. Lo privado nuevo **nunca** se sincroniza.
- Contadores y textos de «no hay…» cuentan solo lo visible; sin huecos que delaten.
- Primera versión: regalos, citas, fechas importantes, notas y contactos enteros. Teléfonos y correos sueltos, para más adelante.

## Configurar la clave 2

- Ajustes → Privacidad: pide siempre la clave. Opciones «Cambiar clave» y «Clave adicional (opcional)», **iguales para todos** (la app no puede saber si hay clave 2).
- «Clave adicional» solo aparece tras entrar **manualmente** con la clave 1 (no justo al cambiarla). Pide la clave 1, la clave adicional actual (vacía si no hay) y la nueva dos veces.
- Con la clave 1: cambiar la 1 y crear la 2, no cambiar una 2 existente. Con la clave 2: cambiar las dos.

## Diseño técnico previsto

- **Baúl de tamaño fijo** con casillas de claves siempre presentes (las no usadas, con datos aleatorios). Cada clave se convierte en llave (Argon2id/scrypt) y se prueba contra las casillas (AES-256-GCM). Clave 1 → casilla con K1; clave 2 → casilla con K1 y K2.
- Dentro de lo cifrado va todo (enlace al contacto, fechas, títulos, nivel). Registros con relleno a tamaño constante.
- Fuera del cifrado no debe quedar nada que delate: notificaciones, widgets, buscador, miniaturas de «recientes», copias de seguridad, exportaciones, sincronizaciones (Gmail, Fastmail, CardDAV, calendarios).

## Servidor de la beta (aparte del de producción)

- Otra carpeta (p. ej. `/opt/agendario-beta`), su `docker-compose`, su Postgres, su `.env` y otro puerto (3003). Nunca la base de producción (las migraciones la cambiarían).
- Datos: restaurar en la beta una copia de seguridad del servidor actual.
- Entrada nueva en Nginx Proxy Manager (`beta.…`, HTTPS).
- Tras restaurar, **apagar sincronizaciones** (Gmail, Fastmail, CardDAV, calendarios) y **avisos/correos**, para no escribir en cuentas reales ni duplicar avisos.
- APK beta: otro `applicationId` (sufijo `.beta`), nombre «Agendario Beta», apuntando al servidor beta; se instala junto a la normal.
- Versionado propio, p. ej. `2.8.1-privado.1`.
- No tocar `/opt/agendario/.env` ni `/opt/agendario/data`.

## Pendiente para la próxima beta (pedido por Daniel el 13-12): «Hacer privado» no puede perder nada

Hoy, al hacer privado un contacto, se borra del servidor (`DELETE /contacts/:id` + purga) y todo lo que cuelga de él se va en cascada **sin copia**: foto y portada, etiquetas, relaciones, citas, avisos, regalos recibidos, historial… Hay que guardar **todo** cifrado y devolverlo al hacerlo normal, incluido el **historial** (que al volver a ser público debe volver con sus fechas originales).

Inventario de lo que cuelga de un contacto (de `schema.ts`):
- Ficha: campos del contacto, `photo_key` y `cover_key` (ficheros), empresa enlazada (`organization_contact_id`).
- `relationships` (en los dos sentidos: las que tiene y las que otros contactos tienen con él), `contact_tags` y `contact_item_tags` (etiquetas del contacto y de cada dato), `contact_prefs` (regalo/emoji por evento), `contact_favorites`, `contact_tastes`.
- `important dates`, `gift_ideas` (+ imagen), `gifts_received` (+ imagen, valoración) y `gift_received_contacts`, `interactions` (+ `interaction_attachments`, ficheros), `reminders` (+ `other_contact_ids`, Todoist), `appointments` (+ adjuntos, `appointment_contacts`), `project_contacts`, `contact_history` (60 días), `unknown_calls`/enlaces de llamadas.
- Enlaces de sincronización (`gmail_links`, `sync_links`, `dav_resources`, `sync_group_links`): no se guardan; al borrar el contacto se retira de Gmail/Fastmail/CardDAV/calendarios, y al volverlo normal se vuelve a sincronizar como nuevo.

Cuestiones de diseño que hay que resolver:
1. **Tamaño**: un elemento cifrado admite ~90 000 bytes. Foto y adjuntos exigen troceo en varios `vault_items` (o subir los ficheros ya cifrados) y más tamaño en el servidor.
2. **Compartidos con otros contactos**: una cita, un regalo recibido, un aviso o un proyecto con varias personas sobrevive para las demás al borrar uno. Decidir: llevarse solo su parte (el enlace) y recrear el enlace al volver; los datos propios solo de él, completos.
3. **Relaciones**: se restauran por contacto enlazado; si el otro contacto ya no existe o es otro, se avisa de cuáles no se han podido recomponer.
4. **Ids nuevos al volver**: los ids cambian; hay que remapear las referencias internas (aviso → llamada, etc.).
5. **Historial**: guardarlo cifrado con sus fechas y reinsertarlo al volver a normal (la purga de 60 días no debe borrarlo mientras esté en privado).
6. **Aviso previo**: antes de confirmar, mostrar qué se guarda con recuentos (foto, N etiquetas, N citas…) y lo que no se pueda guardar, con confirmación explícita.
7. Mientras no esté hecho, no usar «Hacer privado» con contactos reales.

## Pendiente para la próxima beta (pedido por Daniel el 13-12): lo privado se ve en su sitio

En vez del recuadro «Privado» aparte, con el espacio abierto el elemento privado debe aparecer **en la misma lista de siempre**, mezclado y ordenado como los demás, con una marca: candado azul pequeño y borde azul tenue (mismo azul en los dos niveles). Con el espacio cerrado desaparece sin dejar hueco y los contadores no lo cuentan.
- Ficha: ideas de regalo (y regalados), fechas importantes, citas, llamadas y apuntes.
- Pantallas generales (también solo con el espacio abierto): lista de Regalos, calendario de Fechas, Citas y registro de llamadas.
- El recuadro «Privado» de la ficha queda para añadir y para los contactos privados.
- Tocar el elemento abre el mismo editor (Normal / Privado / Más privado).

## Hecho en la beta.5 (13-12)
Contacto entero sin pérdidas (paquete cifrado, mismas ids, historial incluido), lo privado en su sitio con candado azul (debajo de lo normal, no mezclado), interruptor «lo nuevo de este contacto es privado», menos fugas (notificaciones nativas, caché) y APK beta con otro identificador. Pendiente de pulir: mezclar de verdad lo privado con lo normal por orden, marcar los contadores de las pestañas Llamadas/Citas de la ficha, y probar la APK en un móvil.
