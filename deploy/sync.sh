#!/bin/sh
# Scheduled git-wrapped synchronisation: builds the site and publishes it by switching the “current” link atomically.
#   SYNC_ONCE=1           builds once and ends (Kubernetes CronJob).
#   SYNC_INTERVAL_SECONDS time between builds in loop mode (one week by default).
#   ANALYTICS_EXPORT      optional: engine to copy the data to (“git-wrapped export”) after publishing.
#   SYNC_TASK=export      does not build the site: only exports.
#   KEYS_OUT              on an encrypted instance, file the personal keys are written to (next to it, worker-accounts.json).
# Secrets (GITHUB_APP_PRIVATE_KEY_FILE, the source tokens, WRAPPED_MASTER_KEY) arrive only through the environment.
# An encrypted instance without a fixed master key is not published: the personal links would change on every build.
set -eu

SITE_DIR=${SITE_DIR:-/site}
CONFIG=${CONFIG:-/config/wrapped.yml}
INTERVAL=${SYNC_INTERVAL_SECONDS:-604800}
RETRY=${SYNC_RETRY_SECONDS:-600}
KEEP=${KEEP_RELEASES:-2}
CACHE=${CACHE:-/tmp/wrapped-dataset.json}

# Secrets mounted as files are read without leaving them on the command line.
# Any source credential mounted as a file (NAME_TOKEN_FILE, NAME_PASSWORD_FILE, NAME_SSH_KEY_FILE, NAME_KNOWN_HOSTS_FILE) is read the same way.
for f in $(env | sed -n 's/^\([A-Z0-9_]*_\(TOKEN\|PASSWORD\|SSH_KEY\|KNOWN_HOSTS\|API_KEY\)\)_FILE=.*/\1/p'); do
  eval "file=\${${f}_FILE}"
  [ -n "$file" ] && [ -s "$file" ] && [ -r "$file" ] && eval "$f=\$(cat \"\$file\")" && export "$f"
done
if [ -n "${WRAPPED_MASTER_KEY_FILE:-}" ] && [ -s "$WRAPPED_MASTER_KEY_FILE" ] && [ -r "$WRAPPED_MASTER_KEY_FILE" ]; then
  WRAPPED_MASTER_KEY=$(cat "$WRAPPED_MASTER_KEY_FILE")
  export WRAPPED_MASTER_KEY
fi
# The keys are never written to the site volume, which the web server shares.
case "${KEYS_OUT:-}" in
  "$SITE_DIR"/*) echo "KEYS_OUT ($KEYS_OUT) is inside the site volume ($SITE_DIR): use a private volume" >&2; exit 1 ;;
esac

# Relative paths of “modules” (and of their files) start at the folder of the configuration file.
cd "$(dirname "$CONFIG")"
CONFIG=$(basename "$CONFIG")

# Every step stops with “|| return 1”: in “if publish” the shell does not apply “set -e” inside the function.
publish() {
  ts=$(date -u +%Y%m%d%H%M%S) || return 1
  out="$SITE_DIR/releases/$ts"
  mkdir -p "$SITE_DIR/releases" || return 1
  # Without “-p”: if the folder already exists nothing is built over an earlier release.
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
  echo "site published: releases/$ts"
  ls -1dt "$SITE_DIR"/releases/* | tail -n +"$((KEEP + 1))" | xargs -r rm -rf || return 1
  if [ -n "${ANALYTICS_EXPORT:-}" ] && ! export_data --from-cache --cache "$CACHE"; then
    echo "the database export failed; the site is already published" >&2
    if [ "${SYNC_ONCE:-0}" = "1" ]; then return 1; fi
  fi
}

build_site() {
  node /opt/git-wrapped/cli.js build --config "$CONFIG" --out "$1" --cache "$CACHE" --require-master-key ${KEYS_OUT:+--keys-out "$KEYS_OUT"} --status-file "$SITE_DIR/current/data/credentials.json" || return 1
  [ -f "$1/index.html" ] || { echo "the build did not write index.html; nothing is published" >&2; return 1; }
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
  if publish; then sleep "$INTERVAL"; else echo "the synchronisation failed; the published site is kept and it is retried in ${RETRY}s" >&2; sleep "$RETRY"; fi
done
