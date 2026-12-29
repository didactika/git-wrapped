#!/bin/sh
# Checks that Compose, Kubernetes and Helm serve the site with the same nginx, pinned by digest, and that the two images
# build modules without privileges, without network and with a read-only file system.
#   sh scripts/check-images.sh <sync-image> <command-line-image> [platform]
# The test configuration has the shape of a mounted ConfigMap (symbolic links), as in Kubernetes and Helm.
set -eu
SYNC=$1
CLI=$2
PLATFORM=${3:-}
run() { docker run --rm ${PLATFORM:+--platform "$PLATFORM"} "$@"; }
hard() { run --read-only --cap-drop ALL --security-opt no-new-privileges --network none --tmpfs /tmp "$@"; }
config=gw-check-config-$$
site=gw-check-site-$$
trap 'docker volume rm -f "$config" "$site" >/dev/null' EXIT

echo "--- nginx image of the deployments"
pinned='nginxinc/nginx-unprivileged:[A-Za-z0-9_.-]+@sha256:[0-9a-f]{64}'
compose=$(sed -nE "s#^ *image: ($pinned)\$#\1#p" deploy/compose/docker-compose.yml)
kubernetes=$(sed -nE "s#^ *image: ($pinned)\$#\1#p" deploy/kubernetes/50-web.yaml)
helm=$(sed -nE 's#^ *tag: ([A-Za-z0-9_.-]+@sha256:[0-9a-f]{64})$#nginxinc/nginx-unprivileged:\1#p' deploy/helm/git-wrapped/values.yaml)
if [ -z "$compose" ] || [ "$compose" != "$kubernetes" ] || [ "$compose" != "$helm" ]; then
  printf 'Compose, Kubernetes and Helm must use the same nginx, pinned by digest:\n  Compose:    %s\n  Kubernetes: %s\n  Helm:       %s\n' "$compose" "$kubernetes" "$helm" >&2
  exit 1
fi
# That image accepts the site configuration under the same restrictions as in the deployments.
hard --add-host auth:127.0.0.1 -v "$PWD/deploy/compose/nginx.conf:/etc/nginx/conf.d/default.conf:ro" --entrypoint nginx "$compose" -t

# The example module of the tests, a git history and a configuration that uses them.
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

echo "--- sync image"
hard -v "$config:/config:ro" -v "$site:/site" -e SYNC_ONCE=1 "$SYNC"
hard -v "$site:/site:ro" --entrypoint sh "$SYNC" -c 'test -s /site/current/modules.js && test -s /site/current/modules.css && grep -q 731 /site/current/data/people/ana.json'

echo "--- command line image"
hard -v "$config:/work:ro" --entrypoint sh "$CLI" -c 'node /opt/git-wrapped/cli.js build --config wrapped.yml --out /tmp/out --cache /tmp/cache.json && test -s /tmp/out/modules.js && grep -q 731 /tmp/out/data/people/ana.json'
echo "both images build modules"
