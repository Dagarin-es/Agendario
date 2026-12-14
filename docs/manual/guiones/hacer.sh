#!/bin/bash
# Rehace el manual de principio a fin: base de datos nueva, datos inventados, capturas y PDF.
# Solo para el entorno de desarrollo (necesita PostgreSQL local, Chrome y Playwright; el puerto 80 y el 3002 libres).
#   bash docs/manual/guiones/hacer.sh            → todo
#   bash docs/manual/guiones/hacer.sh pdf        → solo el PDF (si solo ha cambiado texto)
set -e
AQUI="$(cd "$(dirname "$0")" && pwd)"; RAIZ="$(cd "$AQUI/../../.." && pwd)"
SALIDA="$RAIZ/apps/web/public/manual/Agendario-Manual.pdf"
if [ "$1" != "pdf" ]; then
  PG="${PG:-postgres://ag:ag@127.0.0.1:5432}"   # usuario «ag» del PostgreSQL de pruebas
  service postgresql start >/dev/null
  cd "$RAIZ" && npm run build && npm run build:app -w apps/web
  su postgres -c "dropdb --if-exists --force manual && createdb -O ag manual"   # base de datos desechable, solo para esto
  DATOS="$(mktemp -d)"
  cd "$RAIZ/apps/server"
  DATABASE_URL="$PG/manual" WEB_DIR=../web/dist DATA_DIR="$DATOS" PORT=3002 node dist/index.js >"$DATOS/servidor.log" 2>&1 &
  SERVIDOR=$!; trap 'kill $SERVIDOR 2>/dev/null' EXIT
  for i in $(seq 1 40); do curl -sf http://localhost:3002/api/health >/dev/null && break; sleep 1; done
  cd "$AQUI"
  python3 capturas.py primero
  python3 datos.py
  python3 capturas.py
fi
python3 "$AQUI/construir.py" "$SALIDA"
