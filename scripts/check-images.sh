#!/bin/sh
# Comprueba que Compose, Kubernetes y Helm sirven el sitio con el mismo nginx, fijado por resumen, y que las dos imágenes
# compilan módulos, sin privilegios, sin red y con el sistema de archivos de solo lectura.
#   sh scripts/check-images.sh <imagen-sync> <imagen-de-línea-de-órdenes> [plataforma]
# La configuración de prueba tiene la forma de un ConfigMap montado (enlaces simbólicos), como en Kubernetes y Helm.
set -eu
SYNC=$1
CLI=$2
PLATFORM=${3:-}
run() { docker run --rm ${PLATFORM:+--platform "$PLATFORM"} "$@"; }
hard() { run --read-only --cap-drop ALL --security-opt no-new-privileges --network none --tmpfs /tmp "$@"; }
config=gw-check-config-$$
site=gw-check-site-$$
trap 'docker volume rm -f "$config" "$site" >/dev/null' EXIT

echo "--- imagen de nginx de los despliegues"
pinned='nginxinc/nginx-unprivileged:[A-Za-z0-9_.-]+@sha256:[0-9a-f]{64}'
compose=$(sed -nE "s#^ *image: ($pinned)\$#\1#p" deploy/compose/docker-compose.yml)
kubernetes=$(sed -nE "s#^ *image: ($pinned)\$#\1#p" deploy/kubernetes/50-web.yaml)
helm=$(sed -nE 's#^ *tag: ([A-Za-z0-9_.-]+@sha256:[0-9a-f]{64})$#nginxinc/nginx-unprivileged:\1#p' deploy/helm/git-wrapped/values.yaml)
if [ -z "$compose" ] || [ "$compose" != "$kubernetes" ] || [ "$compose" != "$helm" ]; then
  printf 'Compose, Kubernetes y Helm deben usar el mismo nginx, fijado por resumen:\n  Compose:    %s\n  Kubernetes: %s\n  Helm:       %s\n' "$compose" "$kubernetes" "$helm" >&2
  exit 1
fi
# Esa imagen acepta la configuración del sitio con las mismas restricciones que en los despliegues.
hard --add-host auth:127.0.0.1 -v "$PWD/deploy/compose/nginx.conf:/etc/nginx/conf.d/default.conf:ro" --entrypoint nginx "$compose" -t

# El módulo de ejemplo de las pruebas, una historia de git y una configuración que los usa.
tar -C packages/module-api/test/fixtures -cf - coffee | run -i --user root --entrypoint sh -v "$config:/config" "$SYNC" -c '
  set -e
  mkdir -p /config/..files/modules /config/..files/data && ln -s ..files /config/..data
  tar -C /config/..files/modules -xf -
  ln -s ..data/modules /config/modules && ln -s ..data/data /config/data
  echo "{ \"ana\": { \"cups\": 731, \"favourite\": \"Cortado\", \"shops\": [\"Corner\"] } }" > /config/..files/data/coffee.json
  git init -q -b main /config/repo
  cd /config/repo && echo "export const a = 1;" > a.ts && git add a.ts
  git -c user.name=Ana -c user.email=ana@example.org commit -qm "feat: a"
  printf "%s\n" "title: Images" "modules: [./modules/coffee]" "people_mode: list" "sources:" "  - { type: git, path: ./repo }" \
    "people:" "  - { id: ana, name: Ana, accounts: [{ platform: github, login: ana }], aliases: [\"email:ana@example.org\"] }" > /config/wrapped.yml
  chown -R node:node /config
'

echo "--- imagen sync"
hard -v "$config:/config:ro" -v "$site:/site" -e SYNC_ONCE=1 "$SYNC"
hard -v "$site:/site:ro" --entrypoint sh "$SYNC" -c 'test -s /site/current/modules.js && test -s /site/current/modules.css && grep -q 731 /site/current/data/people/ana.json'

echo "--- imagen de línea de órdenes"
hard -v "$config:/work:ro" --entrypoint sh "$CLI" -c 'node /opt/git-wrapped/cli.js build --config wrapped.yml --out /tmp/out --cache /tmp/cache.json && test -s /tmp/out/modules.js && grep -q 731 /tmp/out/data/people/ana.json'
echo "las dos imágenes compilan módulos"
