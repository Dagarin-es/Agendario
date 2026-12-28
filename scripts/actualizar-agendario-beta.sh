#!/bin/bash
# actualizar-agendario-beta.sh — actualiza el servidor de PRUEBAS de la beta privada a partir de un zip
# y, si quieres, sube el código a GitHub (rama «beta-privado»).
#
# Uso:  bash /opt/actualizar-agendario-beta.sh
#
# Qué hace:
#   1. Busca el ÚNICO agendario-*beta*.zip que haya en /opt. Si hay cero o varios, se para y te lo dice.
#   2. Te enseña qué hay ahora en GitHub (rama beta-privado, últimas etiquetas de beta) y te pregunta:
#        - si subes el código a la rama «beta-privado»,
#        - si creas también la etiqueta v<versión> (por defecto NO: las etiquetas v* lanzan Docker Hub y la APK),
#        - qué etiqueta anterior quieres borrar (Enter = ninguna).
#   3. Sustituye el código de /opt/agendario-beta/agendario por el del zip (NO toca .env, data ni actualizar.conf).
#   4. Reconstruye y recrea los contenedores de la beta (agendario-beta, agendario-beta-db; puerto del .env, 3003).
#   5. Si dijiste que sí, sube a GitHub. Borra el zip (si algo falla, se conserva) y se actualiza a sí mismo.
#
# NO toca la instalación de producción (/opt/agendario).
#
# Configuración de GitHub: /opt/agendario-beta/agendario/actualizar.conf (mismo formato que el de producción;
# si no existe, se usa el de /opt/agendario/actualizar.conf, y si tampoco, solo se actualiza en local).
#
# Variables opcionales:  BASE=/opt  BETA_DIR=/opt/agendario-beta  BRANCH=beta-privado

BASE="${BASE:-/opt}"
BETA_DIR="${BETA_DIR:-$BASE/agendario-beta}"
APP_DIR="$BETA_DIR/agendario"                 # aquí viven docker-compose.beta.yml, .env y data
BRANCH="${BRANCH:-beta-privado}"
BUILD="${BUILD:-/var/tmp/agendario-beta-build}"
COMPOSE="docker compose -f docker-compose.beta.yml"
SELF="$(readlink -f "$0")"

fallo() { echo; echo "✗ $1"; exit 1; }
si() { case "$1" in s|S|si|SI|sí|Sí|SÍ) return 0;; *) return 1;; esac; }

# ---- comprobaciones previas ----
[ "$(id -u)" -eq 0 ] || fallo "Ejecútalo como root."
command -v docker >/dev/null || fallo "No encuentro docker."
docker compose version >/dev/null 2>&1 || fallo "No encuentro «docker compose»."
command -v unzip >/dev/null || fallo "Falta unzip. Instálalo con:  apt install -y unzip"
command -v curl >/dev/null || fallo "Falta curl. Instálalo con:  apt install -y curl"

shopt -s nullglob
ZIPS=("$BASE"/agendario-*beta*.zip)
shopt -u nullglob
[ "${#ZIPS[@]}" -eq 1 ] || fallo "Tiene que haber exactamente UN agendario-*beta*.zip en $BASE y hay ${#ZIPS[@]}${ZIPS[*]:+: ${ZIPS[*]}}"
ZIP="${ZIPS[0]}"
ZV="$(unzip -p "$ZIP" agendario/package.json 2>/dev/null | grep -m1 '"version"' | sed -E 's/.*"version": *"([^"]+)".*/\1/')"
[ -n "$ZV" ] || fallo "El zip $ZIP no parece de Agendario (no tiene agendario/package.json)."
case "$ZV" in *-*) ;; *) fallo "El zip es la versión estable $ZV, no una beta. Para eso usa actualizar-agendario.sh.";; esac
unzip -Z1 "$ZIP" | grep -qx 'agendario/docker-compose.beta.yml' || fallo "El zip no trae docker-compose.beta.yml: no es el zip de la beta."

PRIMERA=n
[ -f "$APP_DIR/docker-compose.beta.yml" ] || PRIMERA=s

# ---- configuración de GitHub ----
CONF="$APP_DIR/actualizar.conf"
[ -f "$CONF" ] || CONF="$BASE/agendario/actualizar.conf"
SUBIR=n; ETIQUETA=n; OLD_TAG=""
if [ ! -f "$CONF" ]; then
  echo "ℹ No hay configuración de GitHub ($APP_DIR/actualizar.conf ni $BASE/agendario/actualizar.conf): solo se actualiza en local."
else
  # shellcheck disable=SC1090
  . "$CONF"
  REPO="${REPO_BETA:-/root/agendario-repo-beta}"   # clon propio de la beta: no toca el de producción
  if [ -z "$GITHUB_URL" ]; then
    echo "ℹ En $CONF no hay GITHUB_URL: solo se actualiza en local."
  else
    printf "¿Subir también el código a GitHub (rama «%s») al terminar? (s/n) " "$BRANCH"
    read -r R
    si "$R" && SUBIR=s
  fi
fi
# Con GITHUB_TOKEN, git usa ese token sin guardarlo ni mostrarlo
gh() {
  if [ -n "$GITHUB_TOKEN" ]; then
    GITHUB_TOKEN="$GITHUB_TOKEN" git -c credential.helper= -c 'credential.helper=!f() { echo username=x-access-token; echo "password=$GITHUB_TOKEN"; }; f' "$@"
  else
    git "$@"
  fi
}
if [ "$SUBIR" = s ]; then
  command -v git >/dev/null || fallo "Falta git. Instálalo con:  apt install -y git"
  if [ ! -d "$REPO/.git" ]; then
    echo "  No hay clon del repositorio en $REPO; lo clono de $GITHUB_URL…"
    gh clone -q "$GITHUB_URL" "$REPO" || fallo "No he podido clonar $GITHUB_URL (¿token o credenciales?)."
  fi
  [ -n "$GIT_NAME" ] && git -C "$REPO" config user.name "$GIT_NAME"
  [ -n "$GIT_EMAIL" ] && git -C "$REPO" config user.email "$GIT_EMAIL"
  git -C "$REPO" config http.postBuffer 524288000
  [ -n "$(git -C "$REPO" config user.name)" ] && [ -n "$(git -C "$REPO" config user.email)" ] || fallo "Git no sabe quién eres. Pon GIT_NAME y GIT_EMAIL en $CONF  o ejecuta:  git config --global user.name \"Tu nombre\"  y  git config --global user.email \"tu@correo\""
  gh -C "$REPO" ls-remote -q origin >/dev/null 2>&1 || fallo "No consigo hablar con GitHub desde $REPO (¿credenciales?)."

  # Qué hay ahora en GitHub
  gh -C "$REPO" fetch -q origin "$BRANCH" 2>/dev/null || true
  ACTIVA="$(git -C "$REPO" show "origin/$BRANCH:package.json" 2>/dev/null | grep -m1 '"version"' | sed -E 's/.*"version": *"([^"]+)".*/\1/')"
  ETIQ="$(gh -C "$REPO" ls-remote --tags --refs origin 'v*-beta*' 2>/dev/null | sed -E 's#.*refs/tags/v##' | sort -V | tail -5 | tr '\n' ' ')"
  echo "  Subirás la beta $ZV a la rama «$BRANCH»."
  echo "  Versión que hay ahora en esa rama de GitHub: ${ACTIVA:-ninguna (rama nueva)}"
  echo "  Últimas etiquetas de beta en GitHub:        ${ETIQ:-ninguna}"
  [ "$ACTIVA" = "$ZV" ] && echo "  ⚠ Es la misma versión que ya hay subida."
  echo "  Las etiquetas v* lanzan GitHub Actions (imagen Docker «beta» y APK). Sin etiqueta solo se sube el código."
  printf "  ¿Creo también la etiqueta v%s? (s/n, por defecto n) " "$ZV"
  read -r R
  si "$R" && ETIQUETA=s
  printf "  ¿Etiqueta de qué versión anterior se borra? (solo el número, p. ej. %s; Enter = ninguna) " "${ETIQ%% *}"
  read -r OLD_TAG
  OLD_TAG="${OLD_TAG#v}"
fi

echo
echo "Zip:       $ZIP  (versión $ZV)"
echo "Beta en:   $APP_DIR$( [ "$PRIMERA" = s ] && echo "  (primera instalación)")"
echo

set -e

# ---- 1. descomprimir ----
echo "▶ Descomprimiendo…"
rm -rf "$BUILD"; mkdir -p "$BUILD"
unzip -q "$ZIP" -d "$BUILD"
SRC="$BUILD/agendario"
[ -d "$SRC" ] || fallo "El zip no tiene la carpeta agendario dentro."
VERSION="$(grep -m1 '"version"' "$SRC/package.json" | sed -E 's/.*"version": *"([^"]+)".*/\1/')"
echo "  versión: $VERSION"
NEW_SELF=""
if [ -f "$SRC/scripts/actualizar-agendario-beta.sh" ]; then NEW_SELF="$SELF.nuevo"; cp "$SRC/scripts/actualizar-agendario-beta.sh" "$NEW_SELF"; fi

# ---- 2. sustituir el código (sin tocar .env, data ni actualizar.conf) ----
mkdir -p "$APP_DIR"
find "$APP_DIR" -mindepth 1 -maxdepth 1 ! -name .env ! -name data ! -name actualizar.conf -exec rm -rf {} +
cp -a "$SRC/." "$APP_DIR/"
if [ ! -f "$APP_DIR/.env" ]; then
  PW="$(head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 32)"
  cat > "$APP_DIR/.env" <<EOT
POSTGRES_PASSWORD=$PW
APP_PORT=3003
REGISTRATION=first
SECURE_COOKIES=false
SESSION_DAYS=30
EOT
  chmod 600 "$APP_DIR/.env"
  echo "  .env creado (puerto 3003, contraseña aleatoria para la base de datos)"
fi
PORT="$(sed -n 's/^APP_PORT=//p' "$APP_DIR/.env" | tail -1)"; PORT="${PORT:-3003}"

# ---- 3. construir y recrear ----
cd "$APP_DIR"
echo "▶ Construyendo y recreando la beta (unos minutos)…"
$COMPOSE build --pull --build-arg "APP_VERSION=$VERSION" >/dev/null
$COMPOSE up -d --force-recreate --remove-orphans

echo "▶ Comprobando que responde en el puerto $PORT…"
OK=n
for _ in $(seq 1 60); do
  if curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; then OK=s; break; fi
  sleep 2
done
if [ "$OK" != s ]; then
  $COMPOSE logs --tail 40 app || true
  fallo "No responde en http://127.0.0.1:$PORT/api/health. Mira los logs de arriba (el zip se conserva)."
fi
echo "  $(curl -fsS "http://127.0.0.1:$PORT/api/health")"

# ---- 4. subir a GitHub (si lo pediste) ----
if [ "$SUBIR" = s ]; then
  echo "▶ Subiendo a GitHub (rama $BRANCH)…"
  cd "$REPO"
  gh fetch -q origin 2>/dev/null || true
  if [ "$(git rev-parse --abbrev-ref HEAD 2>/dev/null)" != "$BRANCH" ]; then
    if git show-ref -q --verify "refs/heads/$BRANCH"; then git checkout -q "$BRANCH"
    elif git show-ref -q --verify "refs/remotes/origin/$BRANCH"; then git checkout -q -b "$BRANCH" "origin/$BRANCH"
    else git checkout -q -b "$BRANCH" 2>/dev/null || git checkout -q --orphan "$BRANCH"; fi
  fi
  if git show-ref -q --verify "refs/remotes/origin/$BRANCH"; then git reset -q "origin/$BRANCH"; fi
  find "$REPO" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
  cp -a "$SRC/." "$REPO/"
  git add -A
  if git diff --cached --quiet; then echo "  (no hay cambios respecto a lo ya subido: no hago commit)"; else git commit -q -m "Agendario $VERSION (beta privada)"; fi
  gh push -q -u origin "$BRANCH"
  if [ -n "$OLD_TAG" ] && [ "$OLD_TAG" != "-" ]; then
    git tag -d "v$OLD_TAG" 2>/dev/null || true
    gh push -q origin --delete "v$OLD_TAG" 2>/dev/null || echo "  (la etiqueta v$OLD_TAG no estaba en GitHub)"
  fi
  if [ "$ETIQUETA" = s ]; then
    git tag -f "v$VERSION" >/dev/null
    gh push -q -f origin "v$VERSION"
    echo "  Etiqueta v$VERSION subida: GitHub Actions compilará la APK y la imagen Docker «beta»."
    echo "  Recuerda: en GitHub crea la Release de v$VERSION y marca «Set as a pre-release»."
  fi
  URL="$(git remote get-url origin | sed -E 's#\.git$##; s#^git@github.com:#https://github.com/#; s#//[^/@]*@#//#')"
  echo "  Subido a la rama $BRANCH: $URL/tree/$BRANCH"
fi

# ---- 5. limpieza ----
docker image prune -f >/dev/null 2>&1 || true
rm -f "$ZIP"
rm -rf "$BUILD"

echo
echo "✓ Listo: la beta está en la versión $VERSION (puerto $PORT).$( [ "$SUBIR" = s ] && echo " Subido a GitHub.") Zip borrado."
docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}' | grep -Ei 'NAMES|agendario-beta' || true
echo
echo "Si algo fallara, mira los logs:  (cd $APP_DIR && $COMPOSE logs --tail 30 app)"

# ---- el script se actualiza a sí mismo con la versión del zip ----
if [ -n "$NEW_SELF" ] && ! cmp -s "$NEW_SELF" "$SELF"; then
  chmod +x "$NEW_SELF" && mv -f "$NEW_SELF" "$SELF" && echo "(Este script se ha actualizado a la versión del zip.)"
fi
rm -f "$NEW_SELF" 2>/dev/null || true
