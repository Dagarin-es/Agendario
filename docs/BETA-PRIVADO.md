# Beta privada: espacio privado cifrado (rama `beta-privado`)

Rama de prueba, partiendo de `main` 2.8.1. **No se mezcla con `main` ni con `lite`.** Si Daniel decide no seguir, se borra la rama (GitHub y local) y no queda nada.

## Idea (decidida con Daniel el 12-12-2026)

Un **espacio privado opcional** (solo si el usuario lo activa) con **dos niveles** y dos claves, sin que se note que hay dos niveles.

- **Clave 1** abre el nivel 1 (privado). **Clave 2** abre los dos niveles (privado y «más privado»).
- Cifrado **en el cliente** (web o APK); el servidor solo guarda datos cifrados y el baúl de claves. Funciona igual en web y APK; si se cambia de móvil basta con la clave.
- **Sin recuperación**: si se pierde la clave se pierde lo privado. Avisarlo muy claro al activar.
- Se recomiendan claves largas (frase), no solo PIN de 4-6 cifras: quien robe el servidor o una copia podría probar claves sin límite.

## Cómo se pide la clave

- Gesto: **5 toques seguidos (menos de 3 s) en el título de la cabecera** (texto sin función). Alternativa de pulsación larga para TalkBack.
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
