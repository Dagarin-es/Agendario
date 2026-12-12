#!/bin/bash
# Capturas de las landings con datos inventados. Solo en el entorno de desarrollo (mismos requisitos que el manual).
# Antes: npm run build && npm run build:app -w apps/web
set -e
AQUI="$(cd "$(dirname "$0")" && pwd)"; RAIZ="$(cd "$AQUI/../.." && pwd)"
service postgresql start >/dev/null
su postgres -c "dropdb --if-exists --force manual && createdb -O ag manual"   # base de datos desechable
DATOS="$(mktemp -d)"
cd "$RAIZ/apps/server"
DATABASE_URL="postgres://ag:ag@127.0.0.1:5432/manual" WEB_DIR=../web/dist DATA_DIR="$DATOS" PORT=3002 node dist/index.js >"$DATOS/servidor.log" 2>&1 &
SERVIDOR=$!; trap 'kill $SERVIDOR 2>/dev/null' EXIT
for i in $(seq 1 40); do curl -sf http://localhost:3002/api/health >/dev/null && break; sleep 1; done
python3 "$AQUI/capturas.py" primero
python3 "$AQUI/../manual/guiones/datos.py"
python3 "$AQUI/capturas.py"
