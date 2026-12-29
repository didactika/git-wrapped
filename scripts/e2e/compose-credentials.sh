#!/bin/sh
# Las credenciales de extremo a extremo con Docker Compose: la sincronización lee la credencial de .env o de un archivo, contra un
# servidor de Gitea simulado, y el valor no aparece en los registros ni en el sitio publicado. Uso: sh scripts/e2e/compose-credentials.sh
# Trabaja sobre una copia del repositorio en una carpeta temporal y al terminar elimina sus contenedores y volúmenes.
set -eu
export MSYS_NO_PATHCONV=1
repo=$(git rev-parse --show-toplevel)
work=$(mktemp -d); if command -v cygpath >/dev/null 2>&1; then work=$(cygpath -m "$work"); fi
project=gw-cred-e2e
marker=marker-credential-7f3a9c2e51
git -C "$repo" archive HEAD | tar -x -C "$work"
dir="$work/deploy/compose"
compose() { docker compose -p "$project" --project-directory "$dir" -f "$dir/docker-compose.yml" -f "$dir/e2e.yml" "$@"; }
trap 'compose down -v --remove-orphans >/dev/null 2>&1 || true; rm -rf "$work"' EXIT

mkdir -p "$work/e2e" "$work/config"
docker run --rm -v "$work/e2e:/c" alpine/openssl req -x509 -newkey rsa:2048 -nodes -days 2 -keyout /c/key.pem -out /c/cert.pem -subj /CN=git.example.test -addext subjectAltName=DNS:git.example.test 2>/dev/null
chmod 644 "$work/e2e/key.pem"
cat > "$work/e2e/server.js" <<'JS'
// Gitea mínimo: solo responde con el token correcto y, al rechazar, devuelve lo recibido (lo que no debe llegar a ningún registro).
const https = require('node:https'), fs = require('node:fs');
const now = new Date().toISOString();
const repo = { name: 'app', full_name: 'acme/app', owner: { login: 'acme' }, private: false, archived: false, fork: false, has_issues: false, has_pull_requests: false };
const commit = { sha: 'a'.repeat(40), commit: { message: 'feat: first', author: { name: 'Ana', email: 'ana@example.test', date: now }, committer: { date: now } }, author: { login: 'ana' }, stats: { additions: 3, deletions: 1 }, files: [{ filename: 'a.ts' }] };
https.createServer({ key: fs.readFileSync('/e2e/key.pem'), cert: fs.readFileSync('/e2e/cert.pem') }, (req, res) => {
  const send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
  if (req.headers.authorization !== `token ${fs.readFileSync('/e2e/expected', 'utf8')}`) return send(401, { message: `bad credentials ${req.headers.authorization}` });
  const path = req.url.split('?')[0];
  if (path === '/api/v1/orgs/acme/repos') return send(200, [repo]);
  if (path === '/api/v1/repos/acme/app/commits') return send(200, [commit]);
  send(200, []);
}).listen(443);
JS
expect() { printf '%s' "$1" > "$work/e2e/expected"; }
expect "$marker"
cat > "$dir/e2e.yml" <<YML
services:
  fake:
    image: node:22-bookworm
    command: ["node", "/e2e/server.js"]
    volumes: ["$work/e2e:/e2e:ro"]
    networks: { default: { aliases: [git.example.test] } }
  sync:
    image: $project-sync
    environment: { NODE_EXTRA_CA_CERTS: /e2e/cert.pem, SYNC_ONCE: "1" }
    volumes: ["$work/e2e:/e2e:ro"]
YML
cat > "$work/config/wrapped.yml" <<'YML'
title: Credenciales
visibility: public
sources:
  - { type: gitea, host: git.example.test, owners: [acme] }
admins: [ana]
YML
(cd "$dir" && touch secrets/github_client_secret secrets/bitbucket_client_secret secrets/worker_accounts.json secrets/github_app_private_key.pem secrets/gitlab_token secrets/master_key)

env_file() { printf 'SITE_URL=https://wrapped.example.org\nCONFIG_DIR=%s\n%s\n' "$work/config" "$1" > "$dir/.env"; }
sync_once() { compose run --rm -T sync > "$work/sync.log" 2>&1; }
# Todo lo que hay en el volumen del sitio, con sus rutas.
site() { compose run --rm -T --no-deps --entrypoint sh sync -c "cd /site && $1"; }
fail() { echo "FALLO: $1" >&2; cat "$work/sync.log" >&2; exit 1; }
clean() {
  if grep -qF "$marker" "$work/sync.log"; then fail "$1: el valor aparece en el registro"; fi
  found=$(site "grep -rlF '$marker' . || true"); [ -z "$found" ] || fail "$1: el valor aparece en el sitio: $found"
}
report() { site 'cat current/data/credentials.json'; }

env_file ''
compose build -q sync
compose up -d fake >/dev/null

env_file "GITEA_TOKEN=$marker"
sync_once || fail '.env: la compilación falló'
report | grep -q '"name":"GITEA_TOKEN","state":"present"' || fail ".env: $(report)"
site 'grep -o "\"deployment\":\"compose\"" current/data/config.json' >/dev/null || fail 'no publica el despliegue'
clean .env
echo 'ok .env'

# Un valor con «$», «#», espacios y comillas dobles, escrito como dice la administración, llega tal cual.
odd="$marker-"'a$b#c "d'
expect "$odd"
env_file "GITEA_TOKEN='$odd'"
sync_once || fail ".env con símbolos: la compilación falló"
report | grep -q '"state":"present"' || fail ".env con símbolos: $(report)"
clean '.env con símbolos'
echo 'ok .env con símbolos'
expect "$marker"

mkdir -p "$dir/secrets/sources"
printf '%s\n' "$marker" > "$dir/secrets/sources/gitea_token"
env_file 'GITEA_TOKEN_FILE=/run/credentials/gitea_token'
sync_once || fail '_FILE: la compilación falló'
report | grep -q '"state":"present"' || fail "_FILE: $(report)"
clean _FILE
echo 'ok _FILE'

printf 'not-the-token-0000\n' > "$dir/secrets/sources/gitea_token"
if sync_once; then fail 'rechazada: la compilación no debía terminar bien'; fi
report | grep -q '"state":"rejected"' || fail "rechazada: $(report)"
if grep -q 'not-the-token-0000' "$work/sync.log"; then fail 'rechazada: el valor rechazado aparece en el registro'; fi
clean rechazada
echo 'ok rechazada'

env_file ''
if sync_once; then fail 'falta: la compilación no debía terminar bien'; fi
report | grep -q '"state":"missing"' || fail "falta: $(report)"
clean falta
echo 'ok falta'
echo 'credenciales con Compose: correcto'
