# Instalar la beta privada (3.0.0-beta) en un servidor aparte

La beta va **separada de producción**: otra carpeta (`/opt/agendario-beta`), otro puerto (**3003**), su propia base de datos y otros nombres de contenedor (`agendario-beta`, `agendario-beta-db`). **No uses `actualizar-agendario.sh`** con este zip: ese script sube el código a `main`/`beta` y crea etiquetas `v*` que lanzan Docker Hub y la APK.

La beta arranca con **`MODO_PRUEBA=1`**: no sincroniza con Gmail, Fastmail, CardDAV, calendarios ni Todoist, y no lanza copias programadas. Así, aunque restaures datos reales, no escribe en tus cuentas. Desde la beta.6 se ve una franja ámbar en la cabecera y el administrador puede apagarlo o encenderlo en Ajustes › Servidor (lo que elija ahí manda sobre `MODO_PRUEBA`).

## 1. Primera vez

Copia `agendario-3.0.0-beta.zip` al servidor (por ejemplo a `/root/`) y ejecuta, como root:

```bash
mkdir -p /opt/agendario-beta
cd /opt/agendario-beta
unzip -o /root/agendario-3.0.0-beta.zip
cat > .env <<EOT
POSTGRES_PASSWORD=$(openssl rand -hex 24)
APP_PORT=3003
REGISTRATION=first
SECURE_COOKIES=false
SESSION_DAYS=30
EOT
chmod 600 .env
docker compose -f docker-compose.beta.yml up -d --build
docker compose -f docker-compose.beta.yml logs --tail=30 app
```

Debe salir «MODO_PRUEBA activo» y «Agendario escuchando». Abre `http://IP_DEL_SERVIDOR:3003` y crea la cuenta de administrador.

**Importante: el espacio privado necesita HTTPS** (o `localhost`). Con `http://IP:3003` el navegador desactiva el cifrado y no se puede crear la clave. Publica la beta con Nginx Proxy Manager (HTTPS), apunta un dominio nuevo (p. ej. `beta.…`) a `IP:3003` y pon `SECURE_COOKIES=true` en el `.env` (después: `docker compose -f docker-compose.beta.yml up -d`).

## 2. Con qué datos probar

- **Recomendado al principio: vacío.** Crea unos cuantos contactos, un regalo, una fecha, una cita y un apunte de prueba.
- **Con tus datos reales (opcional):** en la beta, Ajustes › Servidor permite restaurar una copia de seguridad de producción (necesita su contraseña de cifrado). Al ir con `MODO_PRUEBA`, no se sincroniza nada con cuentas externas. Aun así, no uses la beta como tu agenda de verdad: los datos que cambies aquí no vuelven a producción.

## 3. Actualizar la beta con una versión nueva

```bash
cd /opt/agendario-beta
unzip -o /root/agendario-NUEVA.zip
docker compose -f docker-compose.beta.yml up -d --build
```

El zip no lleva `.env` ni `data/`, así que se conservan.

## 4. Quitar la beta del todo

```bash
cd /opt/agendario-beta
docker compose -f docker-compose.beta.yml down
cd /opt && rm -rf /opt/agendario-beta
```

(Producción, en `/opt/agendario`, no se toca en ningún paso.)

## 5. Probar lo nuevo

1. **Abrir:** en la web, **Ctrl+Alt+P** (Cmd+Opción+P en Mac; se cambia en Ajustes › Cuenta › Espacio privado). En el móvil, 5 toques seguidos en la cabecera (la barra de arriba).
2. **Crear el espacio:** Ajustes › Cuenta › Espacio privado › «Abrir o crear…» › «Crear uno nuevo».
3. **Pasar a privado lo que ya existe:** abre un regalo, cita, fecha o apunte para editarlo y cambia «Privacidad» a «Privado».
4. **Contacto entero:** en su ficha, «Hacer privado». Aparece en «Contactos privados» (arriba de la lista) y allí se puede devolver a normal.
5. **Segunda clave:** entra a mano con la clave 1, Ajustes › Espacio privado › «Clave adicional (opcional)».

## Beta.5: novedades al instalar
- La actualización aplica sola la migración 0046 (tabla `vault_blobs`). Para subir la ficha completa de un contacto al hacerlo privado, el servidor admite cuerpos grandes en `/api/vault/blobs` (hasta 600 MB, como las copias).
- Una APK beta se instala junto a la normal (`es.dagarin.agendario.beta`, «Agendario β»). Las dos abren enlaces `agendario://`; si Android pregunta con cuál, elige la que quieras.
- Para probar «Hacer privado» sin riesgo, usa antes un contacto de prueba y compara su ficha al volverlo normal.

## Script de actualización de la beta
`scripts/actualizar-agendario-beta.sh` (cópialo a `/opt/actualizar-agendario-beta.sh`): copia el zip de la beta a `/opt`, ejecuta `bash /opt/actualizar-agendario-beta.sh` y se encarga de todo (sustituye el código sin tocar `.env` ni `data`, reconstruye, comprueba, y si quieres sube a la rama `beta-privado` de GitHub, con etiqueta opcional y borrado de etiquetas antiguas). No toca producción. Se actualiza solo con la versión del zip.
