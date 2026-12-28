# Pasar a la versión definitiva 3.0.0 (guía para el servidor)

Todos los comandos son para ejecutar como **root**, sin `sudo`. No se toca nunca `/opt/agendario/.env` ni `/opt/agendario/data` a mano: el script de actualización ya los respeta.

La 3.0.0 es la beta convertida en definitiva. Sale de la 2.10.2 con **cinco migraciones de base de datos** (0045 a 0049, columnas y tablas nuevas con valores por defecto; se aplican solas al arrancar). No hace falta cambiar el `.env`.

## 1. Antes de actualizar (5 minutos, imprescindible)

1. **Copia de seguridad desde la propia app**: Ajustes › Servidor › copias → «Hacer copia ahora». Comprueba que aparece en la lista (y que su destino, la carpeta local, el NAS o Drive, la tiene).
2. **Volcado de la base de datos a mano**, por si hubiera que volver atrás:

   ```bash
   mkdir -p /root/copias-agendario
   docker exec agendario-db pg_dump -U agendario agendario | gzip > /root/copias-agendario/antes-3.0.0-$(date +%F).sql.gz
   ls -lh /root/copias-agendario/
   ```

3. Anota la versión actual (la que sale abajo a la derecha en la web): debería ser la 2.10.2.
4. **Opcional, para quedarte tranquilo:** ensayar en el servidor de pruebas (`/opt/agendario-beta`, puerto 3003): instala allí el zip como una beta más, restaura la copia de producción (Ajustes › Servidor) y comprueba que arranca y se ve todo. Al ir con `MODO_PRUEBA` no sincroniza con Gmail, Fastmail ni calendarios, ni lanza copias.

## 2. Instalar

1. Copia `agendario-3.0.0.zip` a `/opt/` (tiene que ser el único `agendario-*.zip` que haya allí).
2. Ejecuta:

   ```bash
   bash /opt/actualizar-agendario.sh
   ```

3. Lo que te va a preguntar y qué contestar:
   - **«¿Subir también el código a GitHub?»** → **s**. Es una versión estable: irá a la rama `main` (el contenido de `main` se sustituye por el de la 3.0.0, que ya incluye todo lo de la 2.10.2) y se creará la etiqueta `v3.0.0`.
   - **«¿Etiqueta de qué versión anterior se borra?»** → escribe `2.10.2` (solo el número) si quieres que desaparezca su etiqueta, o Enter para no borrar ninguna. Es indiferente para el funcionamiento.
   - Si te dice que el `docker-compose.yml` no coincide, lo sustituye y guarda una copia `.bak` al lado: lo normal es no tocar nada más.
4. Al terminar debe poner «Agendario 3.0.0 instalado» y el comprobante de salud con la versión 3.0.0.

Para mirar los registros:

```bash
cd /opt/agendario && docker compose logs --tail=80 app
```

Debe verse que se aplican las migraciones 0045 a 0049 (o «sin migraciones pendientes» si ya estuvieran) y «Agendario escuchando».

## 3. Comprobar que todo está bien

- Entra en la web: abajo a la derecha debe poner **Agendario v3.0.0** y no debe verse ninguna franja de «modo prueba» (en producción no está activo).
- Abre un contacto: **Línea de tiempo**, etiquetas, botón **Duplicar**.
- Fechas › Citas: las tres vistas **Lista · Semana · Mes**.
- Ajustes › Cuenta: **Espacio privado**, **Correo de avisos** y **Asistente de configuración** (si quieres, prepara ahora el correo de avisos).
- Ajustes › Servidor: lanza una copia de prueba y mira que funciona.
- Comprueba una sincronización con Gmail o Fastmail (solo para ver que sigue funcionando).
- En el móvil, abre la web (instalada como PWA): si se queda con la versión anterior, ciérrala del todo y vuelve a abrirla.

## 4. La app de Android (APK)

1. Cuando termine GitHub Actions (pestaña **Actions** del repositorio, flujo de Android), la **APK firmada 3.0.0 aparece en la Release de `v3.0.0`**. Si no existe la Release, créala a mano sobre la etiqueta `v3.0.0` (**sin** marcar «pre-release»).
2. Instálala encima de la que tienes (es la misma app, `es.dagarin.agendario`, y conserva tus datos). **Se recomienda instalarla** para tener la ficha, las citas y el espacio privado como en la web.
3. La app **«Agendario β»** de las betas es otra aplicación distinta: ya puedes desinstalarla cuando quieras.

## 5. Docker Hub

El flujo `docker.yml` publica la imagen `3.0.0` y `latest` (amd64 y arm64). Mira en Actions que termina en verde (puede tardar). Si alguna vez se queda colgado, tiene un límite de 30 minutos y se puede relanzar.

## 6. Si algo saliera mal (volver atrás)

Las migraciones solo añaden cosas, pero la 2.10.2 no entiende una base ya migrada a 3.0.0, así que para volver atrás hay que restaurar el volcado:

```bash
cd /opt/agendario
docker compose down
docker compose up -d db
sleep 5
docker exec agendario-db psql -U agendario -d postgres -c "DROP DATABASE agendario;" -c "CREATE DATABASE agendario OWNER agendario;"
gunzip -c /root/copias-agendario/antes-3.0.0-FECHA.sql.gz | docker exec -i agendario-db psql -U agendario agendario
```

Y volver a instalar el zip de la 2.10.2. Si llegas a este punto, **no toques nada más y cuéntamelo antes** (no borres `/opt/agendario/data`).

## 7. Después

- El servidor de pruebas (`/opt/agendario-beta`) puede quedarse para ensayar futuras versiones o apagarse (`cd /opt/agendario-beta && docker compose -f docker-compose.beta.yml down`; los datos de la carpeta se conservan).
- El manual nuevo (PDF de 62 páginas) viene dentro de la app: botón «Manual (PDF)» de la ventana «Acerca de», o `/manual/Agendario-Manual.pdf`.
- Contactos privados: solo están descritos en el manual (capítulo 10); las páginas web (landings) todavía no los mencionan.
