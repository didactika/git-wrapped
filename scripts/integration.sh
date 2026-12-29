#!/bin/sh
# Pruebas de integración con servidores reales, solo con Docker: no se instala nada en el equipo.
#   - Gitea oficial: se crean organizaciones, repositorios, commits, PR, revisiones e incidencias por la API y se recolectan.
#   - git-remote: se clona un repositorio privado de ese Gitea (con token) y uno servido por `git daemon`.
# Uso, desde la raíz del repositorio:   sh scripts/integration.sh
# En Windows (Git Bash), con la ruta del repositorio: GW_ROOT=D:/ruta MSYS_NO_PATHCONV=1 sh scripts/integration.sh
set -eu

ROOT=${GW_ROOT:-$(pwd)}
GITEA_IMAGE=${GITEA_IMAGE:-gitea/gitea:1.23}
NODE_IMAGE=${NODE_IMAGE:-node:22-bookworm}
NM_VOLUME=${NM_VOLUME:-wrapped-nm-integration}
NAME="gw-it-gitea-$$"

cleanup() { docker rm -f "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT INT TERM

docker run -d --name "$NAME" \
  -e GITEA__security__INSTALL_LOCK=true -e GITEA__database__DB_TYPE=sqlite3 -e GITEA__server__DOMAIN=localhost \
  -e GITEA__server__ROOT_URL=http://localhost:3000/ -e GITEA__service__DISABLE_REGISTRATION=true \
  -e GITEA__repository__DEFAULT_BRANCH=main -e GITEA__log__LEVEL=Warn \
  "$GITEA_IMAGE" >/dev/null

echo "esperando a Gitea..."
i=0
until docker exec "$NAME" curl -fsS http://localhost:3000/api/healthz >/dev/null 2>&1; do
  i=$((i + 1)); [ "$i" -gt 90 ] && { docker logs "$NAME" | tail -20; echo "Gitea no arrancó" >&2; exit 1; }
  sleep 2
done

docker exec -u git "$NAME" gitea admin user create --admin --username root --password 'Contrasena-de-prueba-1' --email root@example.org --must-change-password=false >/dev/null
TOKEN=$(docker exec -u git "$NAME" gitea admin user generate-access-token --username root --token-name it --scopes all --raw)

docker run --rm --network "container:$NAME" \
  -v "$ROOT:/w" -v "$NM_VOLUME:/w/node_modules" -v wrapped-npm:/root/.npm -w /w \
  -e GW_IT_GITEA_TOKEN="$TOKEN" -e GW_IT_GITEA=localhost:3000 \
  "$NODE_IMAGE" sh -c 'npm install --no-audit --no-fund --loglevel=error && npx vitest run --config vitest.integration.config.ts'
