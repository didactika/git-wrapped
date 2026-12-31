#!/bin/sh
# Integration tests with real servers, with Docker only: nothing is installed on the machine.
#   - Official Gitea: organizations, repositories, commits, PRs, reviews and issues are created through the API and collected.
#     A private repository of that Gitea is also cloned with the token (git-remote).
#   - Official Gogs: the API lists the repositories and the engine reads them by cloning them.
# Usage, from the root of the repository:   sh scripts/ci/integration.sh
# On Windows (Git Bash), with the path of the repository: GW_ROOT=D:/path MSYS_NO_PATHCONV=1 sh scripts/ci/integration.sh
set -eu

ROOT=${GW_ROOT:-$(pwd)}
GITEA_IMAGE=${GITEA_IMAGE:-gitea/gitea:1.23}
GOGS_IMAGE=${GOGS_IMAGE:-gogs/gogs:0.13}
NODE_IMAGE=${NODE_IMAGE:-node:22-bookworm}
NM_VOLUME=${NM_VOLUME:-wrapped-nm-integration}
GITEA="gw-it-gitea-$$"
GOGS="gw-it-gogs-$$"

cleanup() { docker rm -f "$GITEA" "$GOGS" >/dev/null 2>&1 || true; }
trap cleanup EXIT INT TERM

# The tests share the network of the server: they see it as “localhost”, the only name over which http is allowed.
vitest_in() {
  docker run --rm --network "container:$1" \
    -v "$ROOT:/w" -v "$NM_VOLUME:/w/node_modules" -v wrapped-npm:/root/.npm -w /w \
    -e GW_IT_GITEA_TOKEN="${GITEA_TOKEN:-}" -e GW_IT_GITEA="${GITEA_HOST:-}" -e GW_IT_GOGS="${GOGS_HOST:-}" \
    "$NODE_IMAGE" sh -c "npm install --no-audit --no-fund --loglevel=error && npx vitest run --config vitest.integration.config.ts $2"
}

docker run -d --name "$GITEA" \
  -e GITEA__security__INSTALL_LOCK=true -e GITEA__database__DB_TYPE=sqlite3 -e GITEA__server__DOMAIN=localhost \
  -e GITEA__server__ROOT_URL=http://localhost:3000/ -e GITEA__service__DISABLE_REGISTRATION=true \
  -e GITEA__repository__DEFAULT_BRANCH=main -e GITEA__log__LEVEL=Warn \
  "$GITEA_IMAGE" >/dev/null
docker run -d --name "$GOGS" "$GOGS_IMAGE" >/dev/null

echo "waiting for Gitea..."
i=0
until docker exec "$GITEA" curl -fsS http://localhost:3000/api/healthz >/dev/null 2>&1; do
  i=$((i + 1)); [ "$i" -gt 90 ] && { docker logs "$GITEA" | tail -20; echo "Gitea did not start" >&2; exit 1; }
  sleep 2
done
docker exec -u git "$GITEA" gitea admin user create --admin --username root --password 'Test-password-1' --email root@example.org --must-change-password=false >/dev/null
GITEA_TOKEN=$(docker exec -u git "$GITEA" gitea admin user generate-access-token --username root --token-name it --scopes all --raw)
GITEA_HOST=localhost:3000
vitest_in "$GITEA" gitea.it

GITEA_TOKEN=''; GITEA_HOST=''; GOGS_HOST=localhost:3000
vitest_in "$GOGS" gogs.it
