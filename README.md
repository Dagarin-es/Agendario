# Agendario

<img src="design/icons/agendario-libreta.svg" alt="" width="72">

> **Tus contactos, tu servidor.** Versión estable 3.3.1 · Software libre (licencia **GNU AGPL v3** o posterior, ver `LICENSE`).
>
> **[English summary below](#english)** · [Capturas y presentación](https://dagarin.es/agendario) · [Descargas (APK y manual)](https://github.com/Dagarin-es/agendario/releases/latest)

Agenda de contactos autoalojada que además es un diario: recuerda qué ha pasado con cada persona. **Historial de cambios**, **llamadas y apuntes**, **citas** sincronizadas con tu calendario, **avisos**, **proyectos**, **ideas para regalos**, **efemérides**, **listas de deseos**, **copias de seguridad cifradas**, servidor **CardDAV** para el móvil y calendario **.ics**. Servidor y web en Docker, y **app Android**.

![Agendario en la web](docs/web/img/hero_web-v321.webp)

Es un proyecto joven, hecho para uso propio y desarrollado con ayuda de IA (Claude). De momento la interfaz está **solo en castellano**; **si hay interés, se traducirá al inglés**.

## English

**Agendario** is a self-hosted address book that doubles as a diary: it remembers what happened with each person.

- Contacts with change history, trash and duplicate merging
- Call notes, reminders and appointments (Fastmail, Google Calendar or any CalDAV, two-way)
- Projects: a logbook that gathers appointments, calls and notes, with a PDF report
- Gift ideas, gifts given and received, and wishlists you can share by link
- Built-in CardDAV server, vCard import and export
- Encrypted backups (local folder, NFS, SMB or Google Drive)
- Android app with optional call logging

TypeScript, PostgreSQL, Docker (amd64 and arm64), AGPL-3.0-or-later. Built for personal use, with AI assistance (Claude).

**The interface is currently Spanish only. If there is interest, it will be translated into English** — [open an issue](https://github.com/Dagarin-es/agendario/issues) and say so. To try it, use the [Docker Compose file below](#instalación-rápida-con-docker-compose): save it, create a `.env` with `POSTGRES_PASSWORD`, run `docker compose up -d` and open `http://SERVER_IP:3002`.

## Instalación rápida con Docker Compose

Con la imagen ya hecha de Docker Hub, sin compilar nada. Crea una carpeta y dentro un `docker-compose.yml`:

```yaml
services:
  app:
    image: dagarines/agendario:latest
    restart: unless-stopped
    depends_on:
      db:
        condition: service_healthy
    sysctls:
      net.ipv4.ip_unprivileged_port_start: "0"   # solo para las copias por NFS
    environment:
      DATABASE_URL: postgres://agendario:${POSTGRES_PASSWORD}@db:5432/agendario
      TZ: Europe/Madrid
      REGISTRATION: first          # el primer usuario es el administrador
      SECURE_COOKIES: "false"      # "true" cuando entres por HTTPS
    ports:
      - "3002:3002"
    volumes:
      - ./data/app:/data

  db:
    image: postgres:17-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: agendario
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: agendario
    volumes:
      - ./data/postgres:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U agendario -d agendario"]
      interval: 5s
      timeout: 5s
      retries: 10
```

Y en esa misma carpeta:

```bash
echo "POSTGRES_PASSWORD=$(openssl rand -hex 24)" > .env
docker compose up -d
```

Abre `http://IP_DEL_SERVIDOR:3002` y crea la cuenta de administrador. Para actualizar: `docker compose pull && docker compose up -d`.

---

## Qué hace ya

- **Diseño de cristal** (2.0): menú flotante en píldora con las secciones y la lupa, menú desde tu foto, ficha con la portada difuminada que se recoge al desplazar, y opción de **reducir la transparencia**. En la app y en la web.
- **Usuarios**: el primero que se registra es el administrador. El registro se controla con `REGISTRATION`.
- **Contactos** con nombre, apodo, empresa (que puede enlazarse con otro contacto de la agenda), cargo, cumpleaños (con o sin año), varios teléfonos, emails, webs y direcciones, y notas.
- **Direcciones geolocalizadas**: buscador de direcciones que rellena los campos y guarda las coordenadas, botón **Abrir en mapa** (o en Waze) y mapa en la ficha. Ver *Direcciones y mapas*.
- **Historial de cambios** (60 días) de cada contacto, con **restaurar** una versión o un solo campo, y **papelera** para recuperar contactos borrados. Ver *Historial y papelera*.
- **Llamadas y apuntes** de cada conversación (privados), con **archivos adjuntos** (fotos, PDF, documentos, audios) también durante la llamada, pantalla **Últimas notas** y botones **Llamar · Mensaje · Email** con el teléfono, email y app de mensajería por defecto (general y por contacto). Ver *Llamadas, mensajes y apuntes*.
- **Copias de seguridad automáticas y cifradas** en una carpeta local, NFS, SMB o Google Drive. Ver *Copias de seguridad*.
- **Modo oscuro** (automático, claro u oscuro) en ⚙️ Ajustes → Apariencia.
- **Foto de contacto**: se guarda normalizada (JPEG de hasta 1024 px más una miniatura de 256 px) y va incluida en la exportación vCard.
- **Proyectos** (2.5): bitácora personal para seguir un asunto, con participantes, citas, llamadas, apuntes y notas por fecha, pendientes y exportación a PDF. Con emoji y color propios (2.6).
- **Gestor personal**: puede haber varios usuarios, pero cada uno con **su agenda totalmente separada** (desde la 1.6 no se comparten contactos entre usuarios).
- **Ideas sin asignar y pestaña Ideas** (1.8), **menú de usuario como pestaña**, **gestos de deslizar en la lista** (llamar ← · escribir →) y envío de listas por todas las vías.
- **Anotar llamadas al colgar** (1.7): pantalla sencilla con lo básico del contacto, los apuntes, «Crear aviso» (enlazado a la llamada) y «Ver ficha completa»; foto del contacto en los avisos de llamada.
- **Compartir desde una tienda** (1.7): «Compartir → Agendario» rellena el regalo con nombre, foto y precio; Idea, Comprado o Ya regalado, con su ocasión.
- **Compartir un contacto** (1.9) eligiendo los datos, como texto, PDF, correo o tarjeta .vcf.
- **Iconos en webs y redes** de cada ficha (1.10), descargados por tu propio servidor.
- **Gustos para regalar** en cada ficha, **copiar datos** manteniendo pulsado, **dirección de la empresa enlazada** y **gestos** configurables en todas las listas de la app (1.9).
- **Mis deseos y listas para regalarte** (1.6; nota privada y foto en grande en la 1.7): tu lista de deseos, ocasiones («Navidad 2026») y lista siempre abierta, con un **enlace personal para cada invitado** que se abre en el navegador sin cuenta. Los invitados marcan «Lo regalo yo» o «entre varios» y ven quién regala cada cosa; tú no, hasta la revelación, que pasa lo regalado a **Recibidos**. Ver *Mis deseos y listas para regalarte*.
- **Etiquetas** en 20 colores, con subetiquetas que se ordenan **arrastrando**, para clasificar contactos y **filtrar** la lista. Son **personales**.
- **Favoritos** personales con una estrella (en la ficha y en cada fila de la lista), con filtro junto al buscador; viajan a Gmail como «Destacados» y al móvil/Fastmail/.vcf como la categoría «Favoritos».
- **Etiquetas en cada dato**: un teléfono, email o dirección se puede asociar a una etiqueta. Al filtrar o exportar por esa etiqueta se usan sus datos. Ver *Etiquetas en teléfonos, emails y direcciones*.
- **Traer de Agendario Lite** (2.6.1): sube la copia cifrada de la Lite en Ajustes → Sincronización y sus datos se añaden a tu usuario, sin borrar ni cambiar nada de lo que ya había.
- **Importación de .vcf**: uno o varios ficheros, o **una carpeta entera** (con subcarpetas). Ver el apartado *Importar contactos*.
- **Selección múltiple** con acciones en bloque: exportar, añadir o quitar etiquetas y borrar (en la app, manteniendo pulsada la foto).
- **Avisos** con notificaciones en el móvil, pestaña propia cuando hay pendientes, ⏰ en la lista y **sincronización con Todoist** en los dos sentidos.
- **Contactos a Gmail** (para el nuevo Outlook): a una o varias cuentas de Google, los de las etiquetas que elijas para cada una, en un solo sentido, con foto y etiquetas como grupos de Google Contactos. Y al revés solo para las fotos: a los contactos sin foto se les pone la que tengan en Google.
- **Changelog** en el menú (con el número de versión): el historial de cambios de cada versión, dentro de la app.
- **Android Auto**: las notificaciones de la app (nota al colgar, avisos) se leen en el coche y se contestan con la voz.
- **Duplicados** al estilo de Google Contacts: borrar uno, combinar automáticamente o combinar manualmente eligiendo qué conservar. Ver *Buscar y combinar duplicados*.
- **Ideas para regalos**: idea, enlace, precio y notas, con su estado (⏳ pendiente → 🛒 comprado para un evento → 🎁 regalado, con el día en que lo regalaste). **Siempre son privadas**.
- **Regalos recibidos**: qué te regalaron, cuándo, por qué y quién (uno o varios contactos), en la ficha de cada uno y en **Regalos → Recibidos**, con buscador y filtro por persona. También son privados.
- **Fechas importantes** (aniversarios, santos…) y **relaciones** entre contactos ("pareja de", "hijo/a de"…).
- **Próximas fechas**: cumpleaños y fechas importantes de los próximos días, con aviso de cuántas ideas de regalo tienes guardadas para esa persona.
- **Exportación .vcf** (vCard 4.0 con foto y tus etiquetas como `CATEGORIES`), opcionalmente con tus ideas de regalo como propiedades `X-CONTACTOS-GIFT`. Lo que exportas se puede volver a importar sin perder nada.
- **Lista paginada** (25, 50, 75, 100 o todos) y búsqueda sin distinguir acentos, que también encuentra teléfonos aunque estén escritos con espacios.
- **Citas y calendarios**: citas con varias personas y lugar, avisos (calendario, móvil y Android Auto) y sincronización en los dos sentidos con Fastmail, Google Calendar u otro CalDAV.
- **Web normal** en cualquier navegador y **app Android** (la PWA desapareció en la 2.2.0).

---

## Instalación desde el código (con el script)

### Requisitos

- Una máquina con **Docker** y **Docker Compose** (una VM o LXC con Docker en Proxmox sirve perfectamente).
- Unos 300 MB de disco más lo que ocupen las fotos.
- Arquitecturas compatibles: x86-64 (amd64) y ARM64.

### Con el script

Funciona igual que el `actualizar.sh` de PVEMon.

**Primera vez.** Desde tu Mac, sube el zip:

```bash
scp agendario-X.Y.Z.zip root@IP_DEL_SERVIDOR:/opt/
```

En el servidor, saca el script del zip y lánzalo:

```bash
cd /opt && apt install -y unzip curl
unzip -j -o agendario-*.zip agendario/scripts/actualizar-agendario.sh -d /opt
bash /opt/actualizar-agendario.sh
```

**Cada actualización.** Sube el zip nuevo a `/opt` y ejecuta:

```bash
bash /opt/actualizar-agendario.sh
```

Qué hace:

1. Busca el **único** `agendario-*.zip` de `/opt`; los zips de otras apps, como los de PVEMon, los ignora. Si hay cero o varios de Contactos, se para y te lo dice.
2. Si tienes configurado GitHub, te pregunta al empezar si quieres subir también el código.
3. Lo descomprime en `/var/tmp/agendario-build`, fuera de `/opt` para que Arcane no lo vea como proyecto.
4. Construye la imagen `agendario-local` y recrea los contenedores en `/opt/agendario`, sin tocar el `.env` ni la carpeta `data`. La primera vez crea `/opt/agendario` con su `docker-compose.yml` y un `.env` con una contraseña aleatoria. El `docker-compose.yml` se sincroniza **siempre** con el de la versión: si el tuyo es distinto, guarda una copia fechada y te enseña los cambios. Tus ajustes van en el `.env`, que nunca se toca.
5. Comprueba que la app responde y que Docker publica el puerto de tu `.env` (3002 por defecto) hacia el 3002 del contenedor.
6. Si dijiste que sí, sube el código a GitHub.
7. Borra el zip (si algo falla, se conserva) y se actualiza a sí mismo con la versión que venía en el zip.

Si prefieres hacerlo a mano, estos son los pasos:

### 1. Copiar el proyecto al servidor

Desde tu Mac:

```bash
scp agendario-X.Y.Z.zip root@IP_DEL_SERVIDOR:/opt/
```

En el servidor:

```bash
cd /opt
apt install -y unzip        # si no lo tienes
unzip agendario-X.Y.Z.zip
cd agendario
```

### 2. Configurar

```bash
cp .env.example .env
# Genera una contraseña para la base de datos y guárdala en .env
sed -i "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$(openssl rand -base64 24 | tr -d '/+=')|" .env
nano .env    # revisa el resto de opciones
```

| Variable | Valor por defecto | Para qué sirve |
|---|---|---|
| `POSTGRES_PASSWORD` | — | Contraseña de la base de datos (**obligatoria**) |
| `APP_PORT` | `3002` | Puerto en el host |
| `REGISTRATION` | `first` | `first`: solo el primer usuario · `open`: cualquiera · `closed`: nadie |
| `SECURE_COOKIES` | `false` | Ponlo a `true` cuando accedas por HTTPS |
| `SESSION_DAYS` | `30` | Días que dura la sesión |

### 3. Arrancar

```bash
docker compose up -d --build
docker compose logs -f app     # espera a ver "Agendario escuchando en…" y sal con Ctrl+C
```

La primera compilación tarda unos minutos. Las migraciones de la base de datos se aplican solas en cada arranque.

No hace falta crear carpetas ni ajustar permisos: Docker crea `data/` y el contenedor corrige los permisos solo al arrancar. Después, la app se ejecuta con un usuario sin privilegios, no como root.

### 4. Primer acceso

Abre `http://IP_DEL_SERVIDOR:3002`. La primera pantalla te pedirá **crear la cuenta de administrador**.

---

## Pasar de Contactos a Agendario

*Agendario se llamaba «Contactos» antes de la 0.8.0. Si no tienes aquella instalación, sáltate este apartado.*

Desde la 0.8.0 todo se llama Agendario: carpeta `/opt/agendario`, script `actualizar-agendario.sh`, zip `agendario-*.zip`, imagen `agendario-local` y base de datos `agendario`. El script nuevo copia los datos de la instalación antigua por ti.

1. Sube el zip y saca el script nuevo:
   ```bash
   scp agendario-X.Y.Z.zip root@IP_DEL_SERVIDOR:/opt/
   # en el servidor:
   unzip -j -o /opt/agendario-*.zip agendario/scripts/actualizar-agendario.sh -d /opt
   bash /opt/actualizar-agendario.sh
   ```
2. Al ver que no existe `/opt/agendario` pero sí `/opt/contactos`, pregunta: **«¿Copio sus datos a Agendario?»** → **s**. Entonces:
   - copia tu `.env` (puerto, registro, cookies…) con una contraseña nueva para la base de datos, y tu `actualizar.conf`;
   - exporta la base de datos de Contactos (`pg_dump`), **para** la instalación antigua (libera el puerto 3002) y copia las fotos y las copias locales (`data/app`);
   - carga los datos en la base nueva y arranca Agendario: usuarios, contactos, historial, papelera, ajustes de copias… todo igual.
3. Entra en la web (la misma dirección y puerto; en Nginx Proxy Manager no hay que tocar nada). Como cambia el nombre de la cookie, tendrás que **volver a iniciar sesión**.
4. Cuando compruebes que está todo, borra lo antiguo:
   ```bash
   rm -rf /opt/contactos /opt/actualizar-contactos.sh && docker image rm contactos-local
   ```

Si algo fallara a mitad, la instalación antigua queda intacta: vuelve a arrancarla con `cd /opt/contactos && docker compose up -d`.

<details><summary>Hacerlo a mano (sin el script)</summary>

```bash
# 1. Exportar la base de datos antigua y pararla
cd /opt/contactos
docker compose exec -T db pg_dump -U contactos --no-owner --no-privileges contactos > /root/contactos.sql
docker compose down
# 2. Instalar Agendario sin arrancar la app y copiar fotos y copias
#    (instala con el script contestando «n» a copiar datos, y luego:)
cd /opt/agendario && docker compose stop app
cp -a /opt/contactos/data/app/. /opt/agendario/data/app/
# 3. Vaciar la base nueva y cargar la antigua
docker compose exec -T db psql -U agendario agendario -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS drizzle CASCADE;'
docker compose exec -T db psql -q -U agendario agendario < /root/contactos.sql
docker compose up -d
```
</details>

---

## Publicarlo con Nginx Proxy Manager (HTTPS)

Para usar Agendario fuera de casa y la agenda del móvil (CardDAV) **hace falta HTTPS**.

1. En NPM: **Hosts → Proxy Hosts → Add Proxy Host**
   - *Domain Names*: por ejemplo `agendario.tudominio.es`
   - *Scheme*: `http` · *Forward Hostname/IP*: la IP del host Docker · *Forward Port*: `3002`
   - Activa *Block Common Exploits*
2. Pestaña **SSL**: pide un certificado de Let's Encrypt y activa *Force SSL* y *HTTP/2*.
3. En la pestaña **Advanced** pon esto (hace falta para subir fotos, adjuntos y, sobre todo, **copias de seguridad y ficheros que importes**; sin ello sale un error 413 o de tiempo agotado):
   ```nginx
   client_max_body_size 700m;
   proxy_request_buffering off;
   proxy_read_timeout 600s;
   proxy_send_timeout 600s;
   ```
4. En el `.env`, pon `SECURE_COOKIES=true` y reinicia:
   ```bash
   docker compose up -d
   ```

> Si solo vas a usarlo desde casa o a través de tu VPN (WireGuard/Tailscale), puedes hacer lo mismo con un dominio interno y un certificado DNS-01.

### Subdominio para las listas de deseos (1.6)

Los enlaces que mandas a tus invitados van por **un subdominio solo para eso** (por ejemplo `regalos.tudominio.es`). Por esa dirección Agendario solo enseña la página de la lista: ni la web, ni el inicio de sesión, ni el resto de la API.

1. En tu DNS, crea el registro del subdominio apuntando a tu IP pública (igual que el de Agendario).
2. En NPM: **Add Proxy Host** con *Domain Names* `regalos.tudominio.es`, el **mismo destino** que Agendario (IP del host Docker, puerto `3002`), *Block Common Exploits* y, en **SSL**, certificado de Let's Encrypt con *Force SSL*. No hace falta nada en *Advanced*.
3. En Agendario, **⚙️ Ajustes → Sincronización → Listas de deseos: dirección pública** (solo el administrador): pon `https://regalos.tudominio.es`, **Guardar** y **Comprobar**. Tiene que decir «Todo bien: la dirección llega a Agendario y solo enseña las listas».

Sin esta dirección puedes preparar tus deseos y ocasiones, pero no mandar enlaces.

---

## Instalar la app

### App Android (APK)

1. Descarga `agendario-X.Y.Z.apk` de la *Release* de GitHub, pásalo al móvil (Drive, Telegram, cable…) y ábrelo.
2. Android pedirá permiso para **instalar apps de origen desconocido** desde esa aplicación (Archivos, Chrome…): actívalo solo para ella.
3. Abre **Agendario**, escribe la dirección de tu servidor (la **https** de Nginx Proxy Manager; en casa vale `http://IP:3002`) y entra con tu usuario.

Las actualizaciones se instalan encima, siempre que estén firmadas con la misma clave (`agendario-release.jks`: **guárdala** con su contraseña en Vaultwarden; si se pierde, habrá que desinstalar y volver a instalar).

Para compilarla tú (necesitas Android SDK y Java 21):

```bash
cd apps/web && npm run build:app            # web para la app → dist-app
cd ../mobile && npx cap sync android
node scripts/icons.mjs                      # solo si cambia el icono
cd android && ./gradlew assembleRelease     # APK en app/build/outputs/apk/release/
```

La firma se lee de `apps/mobile/android/keystore.properties` (no se sube a git) o de las variables `AGENDARIO_KEYSTORE`, `AGENDARIO_KEYSTORE_PASSWORD` y `AGENDARIO_KEY_ALIAS`:

```properties
storeFile=/ruta/agendario-release.jks
storePassword=LA_CONTRASEÑA
keyAlias=agendario
```

La versión de la APK sale sola de `APP_VERSION` (1.0.0 → código 1200).

**Registro de llamadas**: en ⚙️ Ajustes → Aplicaciones externas → «Activar el registro de llamadas». Android pide permiso para leer el registro de llamadas y el estado del teléfono. Si las llamadas tardan en aparecer, quita a Agendario de la optimización de batería (la app te lleva al ajuste).

**Sin conexión**: la app guarda una copia de tus fichas; si el servidor no responde, ves lo guardado y los cambios se envían al volver.

### Web y app

La web funciona en cualquier navegador, sin instalar nada. En Android, para una app de verdad, instala la **APK** de la Release de GitHub.

---

## Importar contactos

En el menú **⋯ → Importar .vcf**:

1. Elige **uno o varios ficheros .vcf** o **una carpeta entera**. La opción de carpeta funciona en Edge/Chrome de escritorio e incluye las subcarpetas; en el móvil, usa la de ficheros.
2. Elige las opciones:
   - **Etiqueta** para todo lo importado. Por defecto propone una nueva, «Importado DD/MM/AAAA».
   - **Convertir categorías en etiquetas**: los grupos de Google, iCloud, etc. (campo `CATEGORIES`) pasan a ser etiquetas tuyas.
   - **Si el contacto ya existe**: saltarlo, actualizarlo o duplicarlo. Se considera el mismo si coincide el UID del vCard o, si el vCard no lo tiene, el nombre y un email o teléfono.
   - **Visibilidad** de los contactos nuevos.
3. Pulsa **Importar** y verás el progreso y un resumen.

**Para tus primeras pruebas:** importa siempre con una etiqueta propia. Si no te convence el resultado, ve a **⋯ → Etiquetas → Borrar con contactos** y se borra de golpe todo lo importado con esa etiqueta.

Qué se importa: nombre, apodo, empresa y departamento, cargo, teléfonos, emails, webs y direcciones (con sus etiquetas, incluidas las de Apple), cumpleaños (también sin año), aniversario (pasa a *Fechas importantes*), notas, **foto** y categorías. Las fotos que vienen como enlace web (algunas exportaciones de Google) no se descargan.

Formatos probados: vCard 2.1 (Android, Outlook, con quoted-printable y acentos en UTF-8 o Windows-1252), 3.0 (Google, iCloud/iPhone) y 4.0 (Nextcloud y esta misma app). Rendimiento: 1.500 contactos, 300 de ellos con foto, se importan en unos 7 segundos.

---

## Etiquetas en teléfonos, emails y direcciones

Además de etiquetar el contacto, puedes asociar cada teléfono, email o dirección a una de sus etiquetas. Por ejemplo, el fijo y el email de la oficina a «Trabajo».

- En la ficha, junto a cada dato, el botón **🏷️** lo asocia a una etiqueta. Primero se ofrecen las etiquetas del contacto; si eliges otra, se le añade también al contacto. Varios datos pueden llevar la misma etiqueta. Los datos sin etiqueta son los **generales**.
- En la ficha se ven siempre todos los datos, cada uno con su etiqueta si la tiene.
- **Filtrar** la lista por una etiqueta muestra, en cada contacto, el teléfono y el email de esa etiqueta.
- **Exportar** por etiqueta (*⋯ → Etiquetas → Exportar*, o seleccionando con la lista filtrada y marcando «Solo los datos de…») saca cada contacto con los datos de esa etiqueta.

La regla, para cada tipo de dato: se usan los que tienen esa etiqueta; si no hay ninguno, los generales; los de otras etiquetas, nunca. Ejemplo: con un móvil general y un fijo de «Trabajo», al exportar «Trabajo» sale solo el fijo. Si no hubiera fijo de «Trabajo», saldría el móvil.

---

## Direcciones y mapas

- **Buscar una dirección** (igual en la ficha y al editar): «+ Añadir dirección» o «Cambiar o buscar» → escribe lo que sepas y pulsa **Buscar** → elige un resultado → confirma los campos y el punto del mapa. Si no hay coincidencia exacta propone calles parecidas o la localidad, para poner la chincheta a mano; también puedes escribirla sin buscar. El piso y la puerta tienen su propio campo.
- **Dirección de la empresa**: si el contacto tiene su empresa enlazada, **Usar la dirección de …** la añade como «trabajo» y queda enlazada: los cambios hechos en la empresa llegan a sus contactos (se puede **Desenlazar**).
- **Abrir en mapa**: en la ficha, cada dirección tiene un botón que se adapta al dispositivo: en Android abre el selector de apps de mapas (Google Maps, Waze…), en iPhone Apple Maps y en el ordenador Google Maps. La flecha ▾ permite elegir otra app o copiar la dirección. Funciona aunque la dirección no esté geolocalizada (se busca por el texto).
- **Ir completando**: en la lista, el icono 📍 de cada contacto indica si está geolocalizado (verde), a medias (ámbar), sin geolocalizar (rojo) o sin dirección (gris). Con **Ordenar → Sin geolocalizar primero** salen arriba los que faltan.

El buscador usa **Photon**, el geocodificador de OpenStreetMap. Por defecto, el servidor público de Komoot (gratuito, sin clave, para uso razonable). Las consultas las hace tu servidor, con caché y como mucho una por segundo. Opciones en `.env`:

```env
# Photon propio (p. ej. un contenedor en el homelab con el extracto de España)
GEOCODER_URL=http://IP:2322
# Desactivar el buscador
GEOCODER=off
# Priorizar resultados cerca de un punto (lat,lon); por defecto, el centro de España
GEOCODER_BIAS=36.72,-4.42
```

---

## Compartir un contacto, copiar y gestos

- **Compartir** (botón de la ficha): marca los datos (nombre, teléfonos y emails de entrada; lo privado, desmarcado) y elige **Texto**, **PDF**, **Correo** o **Tarjeta .vcf**.
- **Copiar un dato**: en el móvil, mantenlo pulsado; en la web de ordenador, usa el icono de copiar.
- **Gestos** (app): deslizar filas en contactos, ideas, avisos, últimas notas, llamadas de la ficha, Mis deseos y papelera. Se configuran en **Ajustes → 👆 Gestos**.

---

## Seleccionar varios contactos

En la web, cada contacto de la lista tiene una casilla. En la app de Android no hay casilla: **mantén pulsada la foto** de un contacto y se convierte en un cuadro marcado; después toca los cuadros de los demás para marcarlos o desmarcarlos (si desmarcas todos, se sale de la selección). Junto al contador hay otra casilla para marcar los de la página, y su menú **▾** permite elegir:

- **Los de esta página**
- **Todos los del filtro**: los que salen con la búsqueda o la etiqueta activa.
- **Toda la agenda**
- **Ninguno**

La selección se mantiene aunque cambies de página o de filtro. Cuando hay algo seleccionado, en esa misma fila (que se queda fija arriba al desplazarte) puedes:

- **Exportar** la selección a un .vcf, con o sin tus ideas de regalo.
- **Añadir una etiqueta**, existente o nueva.
- **Quitar una etiqueta**.
- **Borrar** los contactos seleccionados. No hay papelera: haz tus copias antes.

---

## Buscar y combinar duplicados

En **Duplicados** (menú principal; el número indica cuántos grupos hay pendientes) aparece cada pareja de posibles duplicados en una tarjeta, con los dos contactos uno junto al otro y el motivo: mismo email, mismo teléfono, mismo nombre o nombre parecido. Solo se buscan entre tus contactos.

En cada tarjeta, el contacto marcado como **★ Principal** es el que manda al combinar: se conserva y recibe lo que le falte del otro. Por defecto es el más completo; para cambiarlo, pulsa **Hacer principal** en el otro.

Cada tarjeta muestra una pareja y los motivos de esa pareja. Si el grupo tiene más contactos, la tarjeta indica quiénes son: aparecerán en las siguientes parejas. En cada contacto hay un botón **✏️ Editar** para corregirlo sin salir de aquí.

Opciones de cada tarjeta:

- **Borrar**: pulsa primero el contacto que quieres borrar (queda marcado en rojo) y después **Borrar**. Si tiene ideas de regalo o fechas, te avisa de que se perderán.
- **Combinar**: combinación automática en el principal. Teléfonos, emails y direcciones se suman sin repetidos.
- **Vista previa**: muestra cómo quedará el contacto combinado. Lo que cambia respecto al principal se resalta en amarillo, lo que viene del otro aparece como «+ de …» y lo que se descarta, tachado. Desde ahí puedes cambiar el principal o combinar.
- **Ver fichas completas**: los dos contactos uno junto a otro con todos sus datos, con botones para **editar** o **borrar** cualquiera de los dos.
- **Combinar manualmente**: «Seleccione los elementos a conservar de cada contacto». Cada campo va en su recuadro con tres columnas: contacto principal, contacto a eliminar y **Quedará**, donde ves cómo quedará y puedes escribirlo a mano. Con **«↪ Mover a otro campo…»** llevas un valor a otro campo: por ejemplo, si la empresa venía en «Nombre», la pasas a «Empresa». Indicas cuál es el **contacto principal** (el otro queda como **contacto a eliminar**) y marcas lo que quieres de cada uno. En teléfonos, emails, webs y direcciones puedes quedarte con los de los dos; en los campos de un solo valor (nombre, cumpleaños, foto…), con uno. Las casillas vienen marcadas con lo que haría la combinación automática.
- **No son duplicados**: esa pareja no vuelve a aparecer. Se puede deshacer al final de la lista.

Si un grupo tiene más de dos contactos, se revisa por parejas: tras resolver una, aparece la siguiente.

**⚡ Combinar todos** combina automáticamente todos los grupos de una vez, después de pedirte confirmación. Respeta las parejas marcadas como «no son duplicados».

En cualquier combinación, las etiquetas, ideas de regalo, regalos recibidos, fechas y relaciones pasan al contacto que se conserva.

---

## Añadir más usuarios (familia)

1. En **⚙️ Ajustes → Usuarios** (solo administradores) pulsa **+ Crear usuario**: nombre, email y una contraseña temporal. Al entrar se le pedirá cambiarla.
2. Desde ahí también puedes ponerle otra contraseña, hacerle administrador o desactivarlo. Siempre queda al menos un administrador.
3. «Registro desde la web» decide si cualquiera puede crearse cuenta (abierto), solo el primero o nadie. Manda sobre `REGISTRATION` del `.env`.
4. Cada usuario tiene **su propia agenda**, separada del todo: nadie ve los contactos de los demás (desde la 1.6 ya no se comparten contactos ni hay grupos).

---

## Sincronizar con Fastmail (u otro CardDAV)

En **⚙️ Ajustes → Sincronización → Añadir sincronización**:

1. En Fastmail crea una **contraseña de app**: Settings → Privacy & Security → Connected apps & API tokens → Manage app passwords and access → New app password (acceso «Mail, Contacts & Calendars» o solo contactos).
2. En Agendario elige Fastmail, pon tu email y esa contraseña y pulsa **Conectar**.
3. Elige las **etiquetas** que quieres en Fastmail (p. ej. «Personal») y cada cuánto sincronizar.
4. Verás una **vista previa** (qué se empareja, qué se envía y qué llega). Pulsa **Empezar a sincronizar**.

Reglas: solo van los contactos con esas etiquetas y, de cada uno, los datos de esas etiquetas y los que no tienen etiqueta. Quitar la etiqueta lo borra de Fastmail (no de Agendario). Lo creado en Fastmail llega con la etiqueta. Lo borrado en Fastmail va a la papelera de Agendario. Si cambia en los dos sitios, gana lo más reciente y lo otro queda en el historial. Si de golpe se fuese a borrar más de la mitad, se para y te pregunta.

Para otro servidor (Nextcloud, Radicale, iCloud con contraseña de app…) elige «Otro servidor CardDAV» y pon su dirección.

## Agenda del móvil y del Mac (servidor CardDAV)

Agendario es también un servidor CardDAV en `https://TU_DOMINIO/dav/`. En **⚙️ Ajustes → CardDAV** eliges qué libretas verá el móvil: «Agendario» con todo y, si quieres, una por etiqueta (incluye sus subetiquetas).

- **Android**: instala **DAVx⁵** → Añadir cuenta → *Acceder con URL y nombre de usuario* → `https://TU_DOMINIO/dav/`, tu email y una **contraseña de aplicación** (Ajustes → Sincronización → Contraseñas de aplicación). Marca las libretas y en «Método de grupos» elige «categorías»: tus etiquetas aparecen como grupos.
- **iPhone/iPad**: Ajustes → Contactos → Cuentas → Añadir cuenta → Otra → *Añadir cuenta CardDAV*: servidor `TU_DOMINIO`, tu email y contraseña.
- **Mac**: Contactos → Ajustes → Cuentas → + → *Otra cuenta de Contactos* → CardDAV, manual, servidor `https://TU_DOMINIO/dav/`.

Usa siempre la dirección **https** (Nginx Proxy Manager). Lo que crees en una libreta de etiqueta llega con esa etiqueta y lo que borres en el móvil va a la papelera.

## Mis deseos y listas para regalarte

En **Regalos → 🌟 Mis deseos** apuntas lo que te gustaría que te regalaran (enlace, foto, precio y una nota). Desde el móvil también con **Compartir → Agendario → «🌟 Es para mí»** en cualquier tienda.

- **Ocasiones** (🎄 Navidad, tu cumpleaños…) con fecha, y una **lista siempre abierta** sin fecha. Eliges qué deseos entran (o todos).
- **Invitados**: los eliges de tus contactos y a cada uno le mandas **su enlace personal** (WhatsApp o copiar). Ven la lista en el navegador, sin app ni cuenta, y marcan «Lo regalo yo» o «Lo regalamos entre varios». Los demás invitados ven quién regala cada cosa; **tú no**.
- **Revelación**: al día siguiente de la ocasión (si está activada) lo regalado pasa a **Recibidos** con quién te lo hizo, los enlaces dejan de funcionar y lo que nadie eligió vuelve a Mis deseos. La lista abierta se revela cuando tú quieras.
- **«¿Falta alguien?»**: los invitados te sugieren a quién más invitar.
- **Listas de otras personas**: pega el enlace de una lista que te manden y lo que regales se apunta solo en la ficha de esa persona («Añadir a mi Agendario» hace lo mismo desde la página de la lista en Android).
- Hace falta el **subdominio de las listas** (ver *Publicarlo con Nginx Proxy Manager*).

---

## Fechas y regalos

La pestaña **Fechas** muestra un calendario mensual. Cada día con algo señalado lleva un icono de regalo:
- 🔴 **rojo**: cumpleaños, aniversario o santo sin ideas de regalo;
- 🟡 **amarillo**: tienes ideas guardadas para esa persona;
- 🟢 **verde**: ya está comprado (o regalado).

En la ficha, cada idea pasa por **Comprado** (eliges para qué evento: cumpleaños, santo, Navidad, Reyes u otra fecha) y **Regalado**. Si la fecha pasa y no lo marcas como regalado, la pestaña Fechas muestra un aviso 🛍️.

Los **santos** se pueden añadir a mano en «Fechas importantes». Si quieres que se calculen solos por el nombre (santoral español), actívalo en Ajustes → Fechas.

## Historial y papelera

- Cada vez que se **crea, modifica o borra** un contacto queda apuntado: qué campo cambió, el valor anterior y el nuevo, quién y cuándo. También los cambios automáticos (importar, combinar, renombrar la empresa enlazada). Se conserva **60 días**.
- En la lista, el icono del **reloj con la flecha hacia atrás** marca los contactos que tienen cambios después de crearse.
- En la ficha, **Historial** muestra la cronología. En cada cambio puedes:
  - **↩ Deshacer** un campo concreto (vuelve al valor anterior).
  - **Ver versión completa** (cómo quedó el contacto en ese momento) y **Recuperar** cualquier campo de esa versión.
  - **↩ Restaurar esta versión** entera.
  
  Restaurar queda apuntado como un cambio más, así que también se puede deshacer. La foto no se guarda en el historial.
- **Papelera** (⋯ → Papelera): los contactos borrados (o combinados con otro) se pueden **restaurar** durante 60 días, con su foto, fechas, regalos y enlaces de empresa. Después se eliminan del todo. También puedes eliminarlos antes o vaciar la papelera.

> Las etiquetas, ideas de regalo y apuntes son personales y no aparecen en el historial del contacto.

---

## Llamadas, mensajes y apuntes

- En la ficha, los botones **📞 Llamar**, **💬 WhatsApp** (o la app que elijas) y **✉️ Email** usan el dato por defecto. La flecha ▾ de cada botón deja usar otro y, con **☆**, dejarlo por defecto **para ese contacto**. En el de mensajes también eliges la app para ese contacto.
- En **⚙️ Ajustes → Llamadas y mensajes** eliges la app de mensajería general (WhatsApp, WhatsApp Business, Telegram, Signal o SMS) y el prefijo de país para los números sin prefijo.
- Por defecto, llamar usa el primer teléfono y los mensajes el primer móvil. WhatsApp Business se abre directamente en Android; en el ordenador y en iPhone abre WhatsApp.
- **Llamadas y apuntes**: en cada ficha puedes apuntar llamadas (saliente, entrante, perdida, con duración), reuniones, mensajes y notas de lo que habéis hablado. Son **privados**: solo los ves tú. Si llamas desde la ficha, al volver a la app te ofrece apuntar la llamada con la duración calculada.
- **Adjuntos** (desde la 1.2): fotos, PDF, Word, Excel, PowerPoint, LibreOffice, TXT/CSV y audios, hasta 25 MB cada uno. Se añaden al editar la llamada o, en la app, durante la llamada con los botones 📷 y 📎 de la burbuja de notas (se suben al colgar). Privados como la llamada y dentro de las copias de seguridad.
- **Últimas notas** (menú): todas tus anotaciones de todos los contactos, de la más reciente a la más antigua, con filtros por tipo y etiqueta y buscador.
- El registro automático de llamadas del teléfono está en la app de Android (iPhone no lo permite).

---

## Apariencia (temas y modo oscuro)

En **⚙️ Ajustes → Apariencia**:

- **Modo**: Claro, Oscuro o Auto (el del sistema). También está en el menú de usuario. Se guarda en cada dispositivo.
- **Tema de color**: Índigo, Océano, Laguna, Lavanda, Arcilla o Grafito. Se guarda en tu cuenta (te sigue en todos tus dispositivos) y cambia también el icono: en la web, el de la pestaña; en Android, el del lanzador. En la app de Android hay además «Tu fondo de pantalla» (Material You).
- **Reducir transparencia** (2.0): quita el efecto de cristal de barras y menús. Se guarda en cada dispositivo.
- **Foto de perfil** (⚙️ Ajustes → Cuentas): sube una o marca tu propia ficha de contacto y se usa su foto.

---

## Copias de seguridad

En **⚙️ Ajustes → Copias de seguridad** (solo el administrador). Cada copia es un único fichero `agendario-AAAA-MM-DD_HHMM.tar.gz.age` con toda la base de datos (todos los usuarios, historial incluido) y las fotos, **cifrado con tu contraseña** ([age](https://age-encryption.org)).

1. **Dónde**: elige el destino y rellena sus datos. **Probar conexión** escribe y borra un fichero de prueba con los datos del formulario, **antes de guardar**.
   - **Carpeta local**: por defecto `data/app/backups` en el servidor (`/opt/agendario/data/app/backups`). Sirve como copia rápida, pero conviene tener otra fuera del servidor.
   - **NFS**: escribe el servidor (IP o nombre local) y, al salir del campo, elige la **carpeta compartida** de la lista (puedes añadir una subcarpeta, que se crea sola). Agendario lleva su propio cliente NFSv3: no hay que montar nada. En el NAS solo hay que dar permiso de **lectura/escritura** a esa carpeta para la **IP local del servidor donde corre Agendario** (no su dirección web). En Synology: Panel de control → Carpeta compartida → Editar → Permisos NFS → Crear (IP del servidor, Lectura/Escritura, «Asignar todos los usuarios a admin»). Si el NAS convierte root en otro usuario sin permiso, en «avanzado» puedes indicar el UID/GID de un usuario con permiso.
   - **SMB**: servidor, recurso compartido, usuario y contraseña (Windows, NAS, Samba).
   - **Google Drive**: indica la **carpeta** (obligatoria) y pulsa **Conectar**. Agendario te da un **código**: abre `google.com/device` (en el ordenador o en el móvil), entra con tu cuenta, escribe el código y acepta. La pantalla lo detecta sola. Agendario solo puede ver los ficheros que crea él, no el resto de tu Drive, y tu contraseña nunca pasa por Agendario. Puedes retirar el permiso cuando quieras desde tu cuenta de Google (Seguridad → Conexiones con terceros).
2. **Cuándo**: cada día, semana o mes, a la hora que elijas (hora de España; cámbiala con `TZ` en `.env`).
3. **Cuántas**: el número de copias que se guardan; al hacer una nueva se borra la más antigua.
4. **Cifrado**: la contraseña con la que se cifran. ⚠️ **Sin ella no se puede abrir ninguna copia**: guárdala, por ejemplo, en Vaultwarden.

**Hacer copia ahora** lanza una al momento. El **registro** muestra las últimas copias y sus errores.

### Restaurar

En la misma pantalla, **Restaurar una copia**: elige una del destino (o sube el fichero), escribe su contraseña y pulsa **Comprobar** (muestra de cuándo es y cuántos contactos tiene). **Restaurar ahora** sustituye **todos** los datos por los de la copia; antes se guarda automáticamente el estado actual en `data/app/backups/antes-de-restaurar-….tar.gz.age`. Después hay que volver a entrar.

Las copias también se pueden abrir fuera de la app:

```bash
age -d agendario-2026-11-15_0330.tar.gz.age | tar xz   # pide la contraseña → db.json, manifest.json y photos/
```

Además, desde la web puedes descargar un `.vcf` con todos tus contactos y sus fotos (menú **⋯ → Exportar .vcf**).

---

## Actualizar

Sube el zip nuevo a `/opt` y ejecuta `bash /opt/actualizar-agendario.sh` (ver *Opción rápida*). Los cambios de cada versión están en `CHANGELOG.md`.

---

## Subir el código a GitHub y publicar en Docker Hub

La configuración de GitHub va aparte, en **`/opt/agendario/actualizar.conf`**. A su lado tienes siempre un ejemplo, `actualizar.conf.example`, que el script mantiene al día. Mientras no exista `actualizar.conf`, el script te lo indica al arrancar y actualiza solo en local.

1. **Crea el repositorio vacío** en GitHub (por ejemplo `Dagarin-es/Agendario`), sin README ni licencia.
2. **Crea un token** (Settings → Developer settings → Fine-grained tokens) con acceso solo a ese repositorio y permiso **Contents: Read and write**.
3. **Crea la configuración:**
   ```bash
   cp /opt/agendario/actualizar.conf.example /opt/agendario/actualizar.conf
   chmod 600 /opt/agendario/actualizar.conf
   nano /opt/agendario/actualizar.conf
   ```
   Rellena `GITHUB_URL` (`https://github.com/Dagarin-es/Agendario.git`), `GITHUB_TOKEN` (el token: el script lo usa sin mostrarlo ni guardarlo en otro sitio), `GIT_NAME` y `GIT_EMAIL`. `REPO` es el clon local, `/root/agendario-repo` por defecto. Si dejas `GITHUB_TOKEN` vacío, git usa tus credenciales guardadas o tu clave SSH.
4. La próxima vez que ejecutes `actualizar-agendario.sh` te preguntará: **«¿Subir también el código a GitHub al terminar?»**.

Cómo sube:

- **Betas** (versión con guion, como `0.11.0-beta`): a la rama **`beta`**, con la etiqueta `v0.11.0-beta`. Te recuerda crear la *Release* y marcarla como *pre-release*.
- **Estables** (como `1.0.0`): a **`main`**. Te pregunta qué etiqueta anterior quieres borrar (Enter = ninguna).
- Al repositorio nunca se suben el `.env`, la carpeta `data/` ni `actualizar.conf`: se copia solo el contenido del zip.

**Docker Hub**: cada etiqueta que sube el script activa **GitHub Actions** (`.github/workflows/docker.yml`), que compila la imagen para Intel/AMD y ARM y la publica en `dagarines/agendario`: las betas como `0.11.0-beta` y `beta`, las estables como `1.0.0` y `latest`. Solo hay que crear dos secretos en el repositorio (Settings → Secrets and variables → Actions): `DOCKERHUB_USERNAME` y `DOCKERHUB_TOKEN` (token de Docker Hub con permiso *Read & Write*).

---

## Solución de problemas

| Síntoma | Causa probable |
|---|---|
| No se suben las fotos (error 500, `EACCES` en los logs) | Has forzado `user:` en el compose; quítalo para que el contenedor ajuste los permisos solo |
| Inicias sesión pero vuelve a pedirte el login | `SECURE_COOKIES=true` y estás entrando por `http://` |
| Error 413 al subir una foto | Límite de Nginx Proxy Manager (ver el apartado de NPM) |
| `Falta la variable de entorno DATABASE_URL` | Estás lanzando el contenedor sin `docker compose` |
| No aparece la opción de instalar la app | Necesitas HTTPS |
| La app responde en el 3000 en vez del 3002 | Tu `.env` tiene `APP_PORT=3000`: cámbialo a 3002 (el script de actualización te lo ofrece) |

Ver los logs: `docker compose logs -f app`

---

## Cómo está hecho

```
agendario/
├── apps/
│   ├── server/          API (Node.js + Hono + Drizzle ORM + PostgreSQL)
│   │   ├── src/
│   │   │   ├── db/      esquema de la base de datos
│   │   │   ├── lib/     autenticación, permisos, fotos, vCard, fechas
│   │   │   └── routes/  endpoints de la API
│   │   └── drizzle/     migraciones SQL (generadas)
│   └── web/             Web (React + Vite + Tailwind CSS)
├── packages/
│   └── shared/          tipos y validaciones compartidos por servidor y apps
├── Dockerfile
└── docker-compose.yml
```

- **Un único lenguaje (TypeScript)** en el servidor y en la web. Las futuras apps (Capacitor para Android/iOS, Tauri para Mac/Windows) reutilizarán la web y el paquete `shared`.
- **Permisos**: toda la lógica está en `apps/server/src/lib/access.ts`.
- **Preparado para sincronizar**: cada contacto tiene un número de `revision` que sube con cada cambio (servirá como ETag de CardDAV) y los borrados son lógicos (`deleted_at`), para poder propagarlos a otros servicios.
- **Autenticación**: cookie de sesión `httpOnly` para la web, y el servidor ya acepta `Authorization: Bearer <token>` para las apps nativas. Las contraseñas se guardan con Argon2.

### Resumen de la API

Todas las rutas están bajo `/api` y, salvo `auth/status`, `auth/register`, `auth/login` y `health`, requieren sesión.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/health` | Estado del servidor |
| GET | `/auth/status` | ¿Se puede registrar alguien? |
| POST | `/auth/register` · `/auth/login` · `/auth/logout` | Sesión |
| GET | `/auth/me` | Usuario actual |
| GET/POST | `/contacts` | Listar (`?q=` para buscar) / crear |
| GET/PATCH/DELETE | `/contacts/:id` | Ficha completa / editar / borrar |
| GET/PUT/DELETE | `/contacts/:id/photo` | Foto (`?size=thumb\|full`) |
| POST/DELETE | `/contacts/:id/dates[/:subId]` | Fechas importantes |
| POST/DELETE | `/contacts/:id/relationships[/:subId]` | Relaciones |
| POST | `/contacts/:id/gift-ideas` | Nueva idea de regalo |
| PATCH/DELETE | `/gift-ideas/:id` | Editar (marcar como regalado) / borrar |
| POST | `/contacts/:id/gifts-received` | Nuevo regalo recibido |
| DELETE | `/gifts-received/:id` | Borrar regalo recibido |
| GET/POST/PATCH/DELETE | `/wishes[/:id]` | Mis deseos (+ `/wishes/:id/image`, `/wishes/public-url`, `/wishes/remote`) |
| GET/POST/PATCH/DELETE | `/wish-lists[/:id]` | Ocasiones y lista abierta (+ `/guests`, `/guests/:gid/link`, `/reveal`, `/archive`) |
| GET/POST/PATCH | `/l/*` | Página del invitado, sin sesión: cabecera `X-Lista-Token` (`/state`, `/claims`, `/suggestions`, `/images/:id`) |
| GET | `/upcoming?days=30` | Próximas fechas |
| GET | `/export/contacts.vcf[?gifts=true]` | Exportar vCard |
| POST | `/import/vcard` | Importar un lote de vCards (máx. 500 por petición) |
| GET/POST | `/tags` | Tus etiquetas (con nº de contactos) / crear |
| PATCH/DELETE | `/tags/:id[?withContacts=true]` | Renombrar o cambiar color / borrar (opcionalmente con sus contactos) |
| PUT | `/contacts/:id/tags` | Etiquetas de un contacto |
| PUT | `/contacts/:id/items/:itemId/tag` | Etiqueta de un teléfono, email o dirección (`tagId: null` = general) |
| GET | `/export/contacts.vcf?tag=<id>` | Exportar los contactos de una etiqueta con los datos de esa etiqueta |
| GET | `/contacts?tag=<id>` | Filtrar por etiqueta |
| GET | `/geo/search?q=` | Buscador de direcciones (Photon); `/geo/config` dice si está activado |
| GET | `/contacts/:id/history` · POST `/contacts/:id/history/:entryId/restore` | Historial y restaurar (`field`, `side`) |
| GET · DELETE | `/trash` · POST `/trash/:id/restore` · DELETE `/trash/:id` | Papelera |
| POST | `/contacts/:id/interactions` · PATCH/DELETE `/interactions/:id` | Llamadas y apuntes (privados) |
| GET/PUT | `/prefs` · PUT `/contacts/:id/prefs` | Preferencias de llamadas y mensajes |
| GET | `/backup` · PUT `/backup/config` · POST `/backup/run`, `/backup/test`, `/backup/restore` · GET `/backup/files` | Copias de seguridad (administrador) |
| GET | `/duplicates` | Grupos de posibles duplicados |
| POST | `/duplicates/merge` | Combinar dos contactos (valores elegidos a mano) |
| POST | `/duplicates/auto-merge` | Combinar dos contactos automáticamente |
| POST | `/duplicates/preview` | Vista previa de la combinación automática (no cambia nada) |
| POST | `/duplicates/auto-merge-all` | Combinar todos los grupos automáticamente |
| POST | `/contacts/bulk/tags` | Añadir o quitar una etiqueta a varios contactos |
| POST | `/contacts/bulk/delete` | Borrar varios contactos |
| POST | `/export/selection.vcf` | Exportar los contactos seleccionados |
| POST | `/duplicates/dismiss` | Marcar una pareja como personas distintas |
| DELETE | `/duplicates/dismissals` | Volver a revisar las parejas descartadas |

---

## Desarrollo

Necesitas Node.js 22 o superior y un PostgreSQL (por ejemplo `docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=dev postgres:17-alpine`).

```bash
npm install
cat > .env <<'EOF'
DATABASE_URL=postgres://postgres:dev@localhost:5432/postgres
REGISTRATION=open
EOF
npm run dev:server     # API en http://localhost:3002
npm run dev:web        # web en http://localhost:5173 (reenvía /api al servidor)
```

Si cambias el esquema (`apps/server/src/db/schema.ts`), genera la migración con:

```bash
npm run db:generate
```

---

## Hoja de ruta

Desde la 1.0 `IS_BETA = false` (sin etiqueta «Beta»). La versión está en `APP_VERSION` de `packages/shared/src/index.ts` (y en el `Dockerfile`).

1. ✅ **Fase 1**: servidor, usuarios, contactos, fotos, regalos, fechas, relaciones y web.
   - ✅ 0.2: etiquetas personales con filtro e importación de .vcf (ficheros y carpetas).
   - ✅ 0.3: búsqueda y fusión de duplicados, paginación y nuevo menú.
   - ✅ 0.4: selección múltiple con acciones en bloque y duplicados al estilo de Google Contacts (con vista previa y fichas completas).
   - ✅ 0.5: etiquetas en cada teléfono, email y dirección; combinación manual con edición de valores.
   - ✅ 0.8: todo pasa a llamarse Agendario (con migración automática), modo oscuro, cliente NFS propio, Google Drive con código, probar destino antes de guardar y retención por número de copias.
   - ✅ 0.7: nuevo nombre (Agendario) e interfaz, historial de cambios con restaurar, papelera, llamadas y apuntes, acciones por defecto y copias de seguridad cifradas programables.
   - ✅ 0.6: direcciones geolocalizadas (buscador, abrir en mapa o Waze, mapa en la ficha) y orden por geolocalización.
2. ✅ **Fase 2**: copias cifradas (age), programables, a una carpeta, NFS, SMB o Google Drive. Pendiente: personalizar la interfaz (colores e icono alternativo).
3. ✅ **Fase 3** (0.12): servidor **CardDAV** para la agenda nativa del móvil y del Mac, y subetiquetas ↔ grupos de Fastmail.
4. Google: traer las fotos de perfil (`scripts/fotos-google.py`) y, desde la 1.3, **enviar contactos a cuentas de Gmail** por etiquetas (varias desde la 1.3.1, que también trae de Google las fotos que falten) (solo Agendario → Google) para verlos en el nuevo Outlook.
5. **Fase 5**: ✅ app Android con Capacitor (0.12). Pendiente: iOS y Tauri (Mac/Windows).
   - ✅ 1.1: avisos y notas durante las llamadas.
   - ✅ 1.3: contactos a Gmail (para Outlook), «Novedades» en el menú y corrección del recorte de fotos en la web.
   - ✅ 1.3.1: varias cuentas de Google, fotos desde Google, «Changelog X.Y.Z» en el menú y efemérides por la próxima que llega.
   - ✅ 1.3.2: estado de cada idea de regalo (pendiente, comprado, regalado con su día), regalos recibidos de varias personas con su lista, Ajustes y menú reordenados, «Cambiar de servidor» con Cancelar y aviso de «autoalojado» en la app.
   - ✅ 1.4: favoritos (también en Gmail, Fastmail y el móvil), pantalla de Etiquetas nueva con arrastrar y soltar y 20 colores, y app con banda de navegación fija, títulos grandes y aviso de duplicados.
   - ✅ 1.4.1: marcar favoritos con la estrella de cada fila de la lista y capturas nuevas en la web.
   - ✅ 1.5: regalos en la ficha con tres pestañas (ideas, regalados y recibidos), valoración con estrellas, anotación y foto de cada regalo hecho y recibido, pestaña «Regalados» y selectores fijos en Fechas y Regalos.
   - ✅ 1.5.1: título de cada sección siempre en la cabecera de la app, pestañas en una banda fija con bordes visibles, buscador siempre a la vista, ficha con la sección «Contacto» en pestañas, títulos y flechas más grandes y señal de aviso en la lista y la ficha.
   - ✅ 2.0: diseño de cristal en la web y la app, ficha nueva y los recordatorios pasan a llamarse «Avisos».
   - ✅ 2.1.2: en la web, la parte de arriba de la ficha se queda fija; fusión final de la ficha en el móvil con la estrella de favorito; flechas de las bandas a la altura de la banda y etiqueta elegida con su color.
   - ✅ 2.1.1: retoques de la ficha, etiquetas de Contactos como Regalos, flechas discretas, genio en oscuro y colores de las tarjetas de regalo.
   - ✅ 2.1.0: tarjetas de regalos nuevas, foto al editar ideas, nombre largo en una línea y ficha con transición continua.
   - ✅ 2.0.1: ajustes del cristal (más visible en claro, barras superiores translúcidas, píldora de tamaño fijo) y portada en banda 3:1 con guías al encuadrar.
   - ✅ 2.1.0: ficha de regalos nueva (tarjetas con estado, foto al editar y precio más legible), ficha del contacto con Historial, Portada y Borrar a mano y transición suave a la cápsula, flechas de cristal en las pestañas y botones con más relieve.
   - ✅ 1.9: compartir contactos, gustos para regalar, buscador de direcciones rehecho, dirección de la empresa enlazada, copiar datos y gestos configurables en todas las listas.
   - ✅ 1.10: correcciones al compartir, iconos en webs y redes, etiqueta «cuelga de» al crearla y modo «Auto» fiel al móvil.
   - ✅ 1.8: ideas sin asignar con pestaña Ideas, menú de usuario como pestaña, gestos de deslizar para llamar y escribir, foto de Amazon al compartir y envío de listas por WhatsApp, Telegram, SMS y correo.
   - ✅ 1.7: pantalla para anotar llamadas con aviso enlazado, foto del contacto en los avisos, compartir desde tiendas con precio y ocasión, nota privada en los deseos, conflictos de sincronización guardados para revisarlos, iconos de línea, descartar llamadas de desconocidos y dependencias de seguridad al día.
   - ✅ 1.6: Mis deseos, ocasiones y lista siempre abierta con enlaces personales para los invitados (subdominio propio), revelación a Recibidos, «¿Falta alguien?» y «Añadir a mi Agendario»; fuera compartir contactos y grupos.
   - ✅ 2.5: Proyectos (bitácora con participantes, pendientes y PDF), avisos puntuales en Android, avisos de regalos sin comprar y aviso de cita personalizado.
   - ✅ 2.6: avisos de regalos por persona y con foto, configurables en la app; proyectos con emoji y color; portada en la ficha en PDF y subetiquetas en el .vcf. En la 2.6.1, traer los datos de Agendario Lite y desplegables propios. En la 2.6.2, aviso claro si falla el buscador de direcciones y arreglos de la ficha en plegables y móviles estrechos. En la 2.7: citas escritas con tus palabras, cita rápida, elegir varias personas a la vez, avisos hechos y reabrir, y «Sincronizar todo ahora». En la 2.8: «Escribe la cita» con calendario y nombres largos, «Ver más» con calendario y lista en las citas, filtros en Llamadas y apuntes, y descargar o reutilizar la foto de un contacto. En la 2.9: traer eventos de tus calendarios a Agendario, widgets y felicitación del día en Android, avisos con varias personas, galería en las efemérides y cumpleaños en «Fechas importantes». En la 2.9.1: widgets que se adaptan al tamaño, «Felicitar» en cualquier fecha importante, Ctrl+Intro para guardar la cita. En la 2.9.2: «Ver más» de las citas con la lista primero, calendario elegido más visible al escribir la cita y letra mayor en el widget de próximas fechas. En la 2.10: widgets en fichas con foto, widget de efemérides y fondo sólido o de cristal, PIN y huella opcionales, «Exportar mis datos», ajustes reorganizados por función y posponer avisos «dentro de…».
   - ✅ 3.3: citas y bitácora de proyectos en una línea de tiempo que se abre por hoy, con valoración de un toque en las pasadas.
   - En marcha: **Agendario Lite** (sin servidor, solo app Android, para Google Play).
   - ✅ 1.2.1: editar ideas de regalo, avisos con bola en el icono (vencidos y cumpleaños sin regalo) y correcciones de la app.
   - ✅ 1.2: adjuntos en las llamadas, «Últimas notas», avisos con pestaña propia y Todoist, selección por pulsación larga y avisos en Android Auto.
   - Más adelante: avisos con apps de tareas autoalojadas por CalDAV (Vikunja, Nextcloud Tasks).
6. Más adelante: historial de interacciones, "mantener el contacto" y préstamos.


## Seguridad

- Contraseñas con **argon2**; sesiones con token aleatorio guardado solo como hash; cookies `HttpOnly` + `SameSite=Lax` (+ `Secure` con `SECURE_COOKIES=true`).
- **Freno a la fuerza bruta**: 10 fallos por cuenta o 30 por IP en 15 minutos bloquean el inicio de sesión y CardDAV durante un rato. Mismo tiempo de respuesta exista o no el email.
- **Contraseñas de aplicación** para CardDAV (DAVx⁵, Mac, Outlook…): una por dispositivo, revocables. En cuanto creas una, CardDAV deja de aceptar la contraseña de la cuenta.
- La app de Android usa un **token de imágenes** aparte (solo sirve para leer fotos y descargas), así el token de sesión nunca va en una URL. Copias de la app excluidas de las copias de Android.
- Cambiar la contraseña cierra las demás sesiones; también hay «Cerrar sesión en los demás dispositivos». Las contraseñas provisionales obligan a cambiarlas antes de usar nada más.
- Cabeceras de seguridad (CSP solo con código propio, sin incrustar en otras webs, `Referrer-Policy`, `Permissions-Policy`).
- Las vistas previas de enlaces no pueden leer direcciones de la red local (protección SSRF).
- **Listas de deseos**: subdominio propio por el que solo se sirve la página de la lista (ni la web ni el login ni el resto de la API); códigos de 256 bits detrás de «#» (no llegan a los registros del proxy), guardados solo como huella SHA-256, que caducan al cerrar la ocasión y se pueden anular; `Referrer-Policy: no-referrer`, `noindex`, CSP con nonce y sin recursos de terceros; límite de peticiones y de códigos fallidos por IP; los invitados nunca hacen que el servidor descargue nada; al dueño no se le devuelve quién ha elegido qué hasta la revelación.
- Ningún secreto en el código: el `.env`, el keystore de Android y las credenciales de Google quedan fuera del repositorio.
