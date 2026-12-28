#!/bin/bash
# actualizar-agendario.sh — instala o actualiza Agendario a partir de un zip. No pregunta nada.
#
# Uso:  bash /opt/actualizar-agendario.sh
#
# Qué hace:
#   1. Busca el ÚNICO agendario-*.zip que haya en /opt. Si hay cero o varios, se para y te lo dice.
#   2. Lo descomprime en /var/tmp/agendario-build (borrando antes lo de la vez anterior).
#   3. Construye la imagen  agendario-local
#   4. Recrea los contenedores en /opt/agendario (no se tocan ni el .env ni la carpeta data).
#      El docker-compose.yml se sincroniza siempre con el de la versión (guarda copia del anterior).
#      La primera vez crea /opt/agendario con su docker-compose.yml y un .env con contraseña aleatoria.
#   5. Borra el zip (si algo falla, el zip se conserva) y se actualiza a sí mismo con la versión del zip
#
# El código no se sube a GitHub desde aquí: se sube al generar cada versión.
#
# Variables opcionales:  BASE=/opt  APP_DIR=/opt/agendario  BUILD=/var/tmp/agendario-build

BASE="${BASE:-/opt}"
APP_DIR="${APP_DIR:-$BASE/agendario}"
BUILD="${BUILD:-/var/tmp/agendario-build}"   # fuera de /opt para que Arcane no lo vea como proyecto
IMAGE="agendario-local"
SELF="$(readlink -f "$0")"

fallo() { echo; echo "✗ $1"; exit 1; }

# ---- comprobaciones previas ----
[ "$(id -u)" -eq 0 ] || fallo "Ejecútalo como root."
if [ -z "$SKIP_DOCKER" ]; then
  command -v docker >/dev/null || fallo "No encuentro docker."
  docker compose version >/dev/null 2>&1 || fallo "No encuentro «docker compose»."
fi
command -v unzip >/dev/null || fallo "Falta unzip. Instálalo con:  apt install -y unzip"
command -v curl >/dev/null || fallo "Falta curl. Instálalo con:  apt install -y curl"

shopt -s nullglob
ZIPS=("$BASE"/agendario-*.zip)
shopt -u nullglob
[ "${#ZIPS[@]}" -eq 1 ] || fallo "Tiene que haber exactamente UN agendario-*.zip en $BASE y hay ${#ZIPS[@]}${ZIPS[*]:+: ${ZIPS[*]}}"
ZIP="${ZIPS[0]}"
ZV="$(unzip -p "$ZIP" agendario/package.json 2>/dev/null | grep -m1 '"version"' | sed -E 's/.*"version": *"([^"]+)".*/\1/')"
[ -n "$ZV" ] || fallo "El zip $ZIP no parece de Agendario (no tiene agendario/package.json)."

PRIMERA=n
[ -f "$APP_DIR/docker-compose.yml" ] || PRIMERA=s

# ---- el docker-compose.yml se sincroniza SIEMPRE con el de la versión nueva ----
# (tus ajustes van en el .env, que nunca se toca; así no quedan compose antiguos con otro puerto o imagen)
if [ "$PRIMERA" = n ]; then
  NUEVO_COMPOSE="$(mktemp)"
  unzip -p "$ZIP" agendario/docker-compose.yml > "$NUEVO_COMPOSE"
  if ! cmp -s "$NUEVO_COMPOSE" "$APP_DIR/docker-compose.yml"; then
    BAK="$APP_DIR/docker-compose.yml.$(date +%F-%H%M).bak"
    cp "$APP_DIR/docker-compose.yml" "$BAK"
    echo "ℹ El docker-compose.yml de $APP_DIR no coincide con el de la versión nueva. Lo sustituyo."
    echo "  Copia del anterior: $BAK"
    echo "  Cambios (− el tuyo, + el nuevo):"
    diff -u "$BAK" "$NUEVO_COMPOSE" | grep -E '^[-+][^-+]' | sed 's/^/    /' | head -20 || true
    cp "$NUEVO_COMPOSE" "$APP_DIR/docker-compose.yml"
  fi
  rm -f "$NUEVO_COMPOSE"
fi

echo
echo "Zip:        $ZIP  (versión $ZV)"
echo "Carpeta:    $BUILD"
echo "Agendario:  $APP_DIR$( [ "$PRIMERA" = s ] && echo "  (primera instalación)")"
echo

set -e

# ---- 1. descomprimir ----
echo "▶ Descomprimiendo…"
rm -rf "$BUILD"
mkdir -p "$BUILD"
unzip -q "$ZIP" -d "$BUILD"
SRC="$BUILD/agendario"
[ -d "$SRC" ] || fallo "El zip no tiene la carpeta agendario dentro."
VERSION="$(grep -m1 '"version"' "$SRC/package.json" | sed -E 's/.*"version": *"([^"]+)".*/\1/')"
echo "  versión: $VERSION"
NEW_SELF=""
if [ -f "$SRC/scripts/actualizar-agendario.sh" ]; then NEW_SELF="$SELF.nuevo"; cp "$SRC/scripts/actualizar-agendario.sh" "$NEW_SELF"; fi

# ---- 2. preparar /opt/agendario ----
mkdir -p "$APP_DIR"
if [ "$PRIMERA" = s ]; then
  echo "▶ Primera instalación: creando $APP_DIR…"
  cp "$SRC/docker-compose.yml" "$APP_DIR/"
fi
if [ ! -f "$APP_DIR/.env" ]; then
  cp "$SRC/.env.example" "$APP_DIR/.env"
  PW="$(head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 32)"
  sed -i "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$PW|" "$APP_DIR/.env"
  echo "  .env creado con una contraseña aleatoria para la base de datos"
fi
cp "$SRC/.env.example" "$APP_DIR/.env.example"
PORT="$(sed -n 's/^APP_PORT=//p' "$APP_DIR/.env" | tail -1)"; PORT="${PORT:-3002}"

# ---- 3. construir la imagen ----
cd "$SRC"
if [ -z "$SKIP_DOCKER" ]; then
  echo "▶ Construyendo $IMAGE (descarga la base actualizada; unos minutos)…"
  docker build --pull -q --build-arg "APP_VERSION=$VERSION" -t "$IMAGE" . >/dev/null
  # ---- 4. recrear los contenedores ----
  echo "▶ Recreando Agendario…"
  (cd "$APP_DIR" && docker compose up -d --force-recreate --remove-orphans)

  echo "▶ Comprobando que responde en el puerto $PORT…"
  OK=n
  for _ in $(seq 1 60); do
    if curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; then OK=s; break; fi
    sleep 2
  done
  if [ "$OK" != s ]; then
    (cd "$APP_DIR" && docker compose logs --tail 40 app) || true
    PUB="$(cd "$APP_DIR" && docker compose port app 3002 2>/dev/null | sed 's/.*://')"
    [ -n "$PUB" ] && [ "$PUB" != "$PORT" ] && fallo "Docker publica la app en el puerto $PUB pero tu .env dice APP_PORT=$PORT. Revisa $APP_DIR/.env y $APP_DIR/docker-compose.yml (el zip se conserva)."
    [ -z "$PUB" ] && fallo "El contenedor no publica el puerto 3002 interno. Revisa la sección ports de $APP_DIR/docker-compose.yml (el zip se conserva)."
    fallo "No responde en http://127.0.0.1:$PORT/api/health. Mira los logs de arriba (el zip se conserva)."
  fi
  PUB="$(cd "$APP_DIR" && docker compose port app 3002 2>/dev/null | sed 's/.*://')"
  echo "  Puerto: $PORT (servidor) → 3002 (contenedor)$( [ -n "$PUB" ] && [ "$PUB" != "$PORT" ] && echo "  ⚠ Docker dice $PUB")"
  echo "  $(curl -fsS "http://127.0.0.1:$PORT/api/health")"
else
  echo "  (SKIP_DOCKER: sin construir ni recrear)"
fi

# ---- 5. limpieza ----
[ -z "$SKIP_DOCKER" ] && { docker image prune -f >/dev/null 2>&1 || true; }
rm -f "$ZIP"
rm -rf "$BUILD"

echo
if [ "$PRIMERA" = s ]; then
  IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
  echo "✓ Agendario $VERSION instalado. Entra en http://${IP:-IP_DEL_SERVIDOR}:$PORT y crea la cuenta de administrador. Zip borrado."
else
  echo "✓ Listo: Agendario está en la versión $VERSION. Zip borrado."
fi
[ -z "$SKIP_DOCKER" ] && { docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}' | grep -Ei 'NAMES|agendario' || true; }
echo
echo "Si algo fallara, mira los logs:  (cd $APP_DIR && docker compose logs --tail 30)"

# ---- el script se actualiza a sí mismo con la versión que venía en el zip ----
# (mv sustituye el archivo sin tocar el que bash está leyendo ahora)
if [ -n "$NEW_SELF" ] && ! cmp -s "$NEW_SELF" "$SELF"; then
  chmod +x "$NEW_SELF" && mv -f "$NEW_SELF" "$SELF" && echo "(Este script se ha actualizado a la versión del zip.)"
fi
rm -f "$NEW_SELF" 2>/dev/null || true
