#!/bin/sh
# Sincronización programada de git-wrapped: compila el sitio y lo publica cambiando de forma atómica el enlace «current».
#   SYNC_ONCE=1           compila una vez y termina (Kubernetes CronJob).
#   SYNC_INTERVAL_SECONDS tiempo entre compilaciones en modo bucle (por defecto, una semana).
#   ANALYTICS_EXPORT      opcional: motor al que copiar los datos («git-wrapped export») después de publicar.
#   SYNC_TASK=export      no compila el sitio: solo exporta.
#   KEYS_OUT              en una instancia cifrada, archivo donde se escriben las claves personales (junto a él, worker-accounts.json).
# Los secretos (GITHUB_APP_PRIVATE_KEY_FILE, los tokens de las fuentes, WRAPPED_MASTER_KEY) llegan solo por el entorno.
# Una instancia cifrada sin una clave maestra fija no se publica: los enlaces personales cambiarían en cada compilación.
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
  [ -n "$file" ] && [ -s "$file" ] && [ -r "$file" ] && eval "$f=\$(cat \"\$file\")" && export "$f"
done
if [ -n "${WRAPPED_MASTER_KEY_FILE:-}" ] && [ -s "$WRAPPED_MASTER_KEY_FILE" ] && [ -r "$WRAPPED_MASTER_KEY_FILE" ]; then
  WRAPPED_MASTER_KEY=$(cat "$WRAPPED_MASTER_KEY_FILE")
  export WRAPPED_MASTER_KEY
fi
# Las claves nunca se escriben en el volumen del sitio, que comparte el servidor web.
case "${KEYS_OUT:-}" in
  "$SITE_DIR"/*) echo "KEYS_OUT ($KEYS_OUT) está dentro del volumen del sitio ($SITE_DIR): use un volumen privado" >&2; exit 1 ;;
esac

# Las rutas relativas de «modules» (y de sus archivos) parten de la carpeta del archivo de configuración.
cd "$(dirname "$CONFIG")"
CONFIG=$(basename "$CONFIG")

# Cada paso corta con «|| return 1»: en «if publish» el intérprete no aplica «set -e» dentro de la función.
publish() {
  ts=$(date -u +%Y%m%d%H%M%S) || return 1
  out="$SITE_DIR/releases/$ts"
  mkdir -p "$SITE_DIR/releases" || return 1
  # Sin «-p»: si la carpeta ya existe no se compila encima de una publicación anterior.
  mkdir "$out" || return 1
  if ! build_site "$out"; then
    rm -rf "$out"
    return 1
  fi
  if ! switch_to "releases/$ts"; then
    rm -f "$SITE_DIR/current.tmp"
    rm -rf "$out"
    return 1
  fi
  echo "sitio publicado: releases/$ts"
  ls -1dt "$SITE_DIR"/releases/* | tail -n +"$((KEEP + 1))" | xargs -r rm -rf || return 1
  if [ -n "${ANALYTICS_EXPORT:-}" ] && ! export_data --from-cache --cache "$CACHE"; then
    echo "la exportación a la base de datos falló; el sitio ya está publicado" >&2
    if [ "${SYNC_ONCE:-0}" = "1" ]; then return 1; fi
  fi
}

build_site() {
  node /opt/git-wrapped/cli.js build --config "$CONFIG" --out "$1" --cache "$CACHE" --require-master-key ${KEYS_OUT:+--keys-out "$KEYS_OUT"} --status-file "$SITE_DIR/current/data/credentials.json" || return 1
  [ -f "$1/index.html" ] || { echo "la compilación no ha escrito index.html; no se publica" >&2; return 1; }
}

switch_to() {
  ln -sfn "$1" "$SITE_DIR/current.tmp" || return 1
  mv -T "$SITE_DIR/current.tmp" "$SITE_DIR/current" || return 1
}

export_data() {
  node /opt/git-wrapped/cli.js export --config "$CONFIG" ${ANALYTICS_EXPORT:+--to "$ANALYTICS_EXPORT"} "$@"
}
if [ "${SYNC_TASK:-}" = "export" ]; then
  publish() { export_data; }
fi

if [ "${SYNC_ONCE:-0}" = "1" ]; then
  publish || exit 1
  exit 0
fi

while true; do
  if publish; then sleep "$INTERVAL"; else echo "la sincronización falló; se mantiene el sitio publicado y se reintenta en ${RETRY}s" >&2; sleep "$RETRY"; fi
done
