#!/bin/sh
# Sincronización programada de git-wrapped: compila el sitio y lo publica cambiando de forma atómica el enlace «current».
#   SYNC_ONCE=1           compila una vez y termina (Kubernetes CronJob).
#   SYNC_INTERVAL_SECONDS tiempo entre compilaciones en modo bucle (por defecto, una semana).
#   ANALYTICS_EXPORT      opcional: motor al que copiar los datos («git-wrapped export») después de publicar.
#   SYNC_TASK=export      no compila el sitio: solo exporta.
# Los secretos (GITHUB_APP_PRIVATE_KEY_FILE, los tokens de las fuentes, WRAPPED_MASTER_KEY) llegan solo por el entorno.
set -eu

SITE_DIR=${SITE_DIR:-/site}
CONFIG=${CONFIG:-/config/wrapped.yml}
INTERVAL=${SYNC_INTERVAL_SECONDS:-604800}
RETRY=${SYNC_RETRY_SECONDS:-600}
KEEP=${KEEP_RELEASES:-2}
CACHE=${CACHE:-/tmp/wrapped-dataset.json}

# Los secretos montados como archivo se leen sin dejarlos en la línea de órdenes.
# Cualquier credencial de una fuente montada como archivo (NOMBRE_TOKEN_FILE, NOMBRE_PASSWORD_FILE, NOMBRE_SSH_KEY_FILE, NOMBRE_KNOWN_HOSTS_FILE) se lee igual.
for f in $(env | sed -n 's/^\([A-Z0-9_]*_\(TOKEN\|PASSWORD\|SSH_KEY\|KNOWN_HOSTS\|API_KEY\)\)_FILE=.*/\1/p'); do
  eval "file=\${${f}_FILE}"
  [ -n "$file" ] && [ -r "$file" ] && eval "$f=\$(cat \"\$file\")" && export "$f"
done
[ -n "${WRAPPED_MASTER_KEY_FILE:-}" ] && WRAPPED_MASTER_KEY=$(cat "$WRAPPED_MASTER_KEY_FILE") && export WRAPPED_MASTER_KEY

publish() {
  ts=$(date -u +%Y%m%d%H%M%S)
  out="$SITE_DIR/releases/$ts"
  mkdir -p "$out"
  if [ -n "${KEYS_OUT:-}" ]; then
    node /opt/git-wrapped/cli.js build --config "$CONFIG" --out "$out" --cache "$CACHE" --keys-out "$KEYS_OUT"
  else
    node /opt/git-wrapped/cli.js build --config "$CONFIG" --out "$out" --cache "$CACHE"
  fi
  ln -sfn "releases/$ts" "$SITE_DIR/current.tmp"
  mv -T "$SITE_DIR/current.tmp" "$SITE_DIR/current"
  ls -1dt "$SITE_DIR"/releases/* | tail -n +"$((KEEP + 1))" | xargs -r rm -rf
  echo "sitio publicado: releases/$ts"
  if [ -n "${ANALYTICS_EXPORT:-}" ] && ! export_data --from-cache --cache "$CACHE"; then
    echo "la exportación a la base de datos falló; el sitio ya está publicado" >&2
    if [ "${SYNC_ONCE:-0}" = "1" ]; then return 1; fi
  fi
}

export_data() {
  node /opt/git-wrapped/cli.js export --config "$CONFIG" ${ANALYTICS_EXPORT:+--to "$ANALYTICS_EXPORT"} "$@"
}
if [ "${SYNC_TASK:-}" = "export" ]; then
  publish() { export_data; }
fi

if [ "${SYNC_ONCE:-0}" = "1" ]; then
  publish
  exit 0
fi

while true; do
  if publish; then sleep "$INTERVAL"; else echo "la compilación falló; se mantiene el sitio anterior y se reintenta en ${RETRY}s" >&2; sleep "$RETRY"; fi
done
