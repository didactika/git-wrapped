#!/bin/sh
# Scheduled git-wrapped synchronisation: builds the site and publishes it by switching the “current” link atomically.
#   SYNC_ONCE=1           builds once and ends (Kubernetes CronJob).
#   SYNC_INTERVAL_SECONDS time between builds in loop mode (one week by default).
#   ANALYTICS_EXPORT      optional: engine to copy the data to (“git-wrapped export”) after publishing.
#   SYNC_TASK=export      does not build the site: only exports.
#   KEYS_OUT              on an encrypted instance, file the personal keys are written to (next to it, worker-accounts.json).
#   SETTINGS_DIR          optional: folder with the settings saved from the administration (“settings.dir” of the configuration).
#                         The site is published again when they change: the folder is checked every SETTINGS_POLL_SECONDS (60).
#   CREDENTIALS_PRIVATE_KEY_FILE optional: opens the credentials saved from the administration (“git-wrapped credentials keys”).
#   SETTINGS_DATABASE_URL (or …_FILE) optional: the settings are in a database and are brought into SETTINGS_DIR (/settings).
#   SYNC_IF_DUE=1         with SYNC_ONCE and SETTINGS_DIR: publishes only if the settings changed, the interval passed or the
#                         last try failed (Kubernetes CronJob that runs often).
# Secrets (GITHUB_APP_PRIVATE_KEY_FILE, the source tokens, WRAPPED_MASTER_KEY) arrive only through the environment.
# An encrypted instance without a fixed master key is not published: the personal links would change on every build.
set -eu

SITE_DIR=${SITE_DIR:-/site}
CONFIG=${CONFIG:-/config/wrapped.yml}
INTERVAL=${SYNC_INTERVAL_SECONDS:-604800}
RETRY=${SYNC_RETRY_SECONDS:-600}
KEEP=${KEEP_RELEASES:-2}
CACHE=${CACHE:-/tmp/wrapped-dataset.json}
POLL=${SETTINGS_POLL_SECONDS:-60}
FROM_DATABASE=${SETTINGS_DATABASE_URL:-}${SETTINGS_DATABASE_URL_FILE:-}
SETTINGS=${SETTINGS_DIR:-}
if [ -n "$FROM_DATABASE" ]; then
  SETTINGS=${SETTINGS:-/settings}
  export SETTINGS_DIR="$SETTINGS"
fi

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
  if ! pull_settings || ! build_site "$out"; then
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

# With the settings in a database, a build reads the copy made here. A store that holds nothing yet gets the first settings
# from the configuration.
pull_settings() {
  if [ -n "$FROM_DATABASE" ]; then
    node /opt/git-wrapped/cli.js settings pull --dir "$SETTINGS" --config "$CONFIG" || return 1
  elif [ -n "${SETTINGS_DIR:-}" ] && [ ! -e "$SETTINGS_DIR/settings.yml" ]; then
    node /opt/git-wrapped/cli.js settings export --config "$CONFIG" --dir "$SETTINGS_DIR" || return 1
  fi
}

export_data() {
  node /opt/git-wrapped/cli.js export --config "$CONFIG" ${ANALYTICS_EXPORT:+--to "$ANALYTICS_EXPORT"} "$@"
}
if [ "${SYNC_TASK:-}" = "export" ]; then
  publish() { pull_settings || return 1; export_data; }
  # An export runs when it is asked for, not when the settings change.
  SETTINGS=
fi

# What the settings are now. A change of either file or of a saved credential, or one appearing or going, gives another value.
fingerprint() {
  { cat "$SETTINGS/settings.yml" 2>/dev/null; echo "--- ${SETTINGS}"; cat "$SETTINGS/rules.yml" 2>/dev/null; cat "$SETTINGS"/credentials/*.json 2>/dev/null; } | sha256sum | cut -d ' ' -f 1
}
# Kept beside “current”, not inside: the web server does not serve it.
STATE="$SITE_DIR/.settings-published"

# Publishes and records which settings were used. They are read before the build: one saved meanwhile is published next.
publish_settings() {
  pull_settings || return 1
  seen=$(fingerprint) || return 1
  result=ok
  publish || result=failed
  mkdir -p "$SITE_DIR" && echo "$seen $(date -u +%s) $result" > "$STATE" || return 1
  [ "$result" = ok ]
}

# Due: never published, other settings than last time, the interval passed or, after a failure, the retry time.
due() {
  pull_settings || return 0
  [ -f "$STATE" ] || return 0
  read -r last at result < "$STATE" || return 0
  [ "$(fingerprint)" = "$last" ] || return 0
  wait_for=$INTERVAL
  [ "$result" = ok ] || wait_for=$RETRY
  [ $(($(date -u +%s) - at)) -ge "$wait_for" ]
}

if [ "${SYNC_ONCE:-0}" = "1" ]; then
  if [ -z "$SETTINGS" ]; then publish || exit 1; exit 0; fi
  if [ "${SYNC_IF_DUE:-0}" = "1" ] && ! due; then exit 0; fi
  publish_settings || exit 1
  exit 0
fi

if [ -n "$SETTINGS" ]; then
  while true; do
    if due && ! publish_settings; then echo "the synchronisation failed; the published site is kept and it is retried" >&2; fi
    sleep "$POLL"
  done
fi

while true; do
  if publish; then sleep "$INTERVAL"; else echo "the synchronisation failed; the published site is kept and it is retried in ${RETRY}s" >&2; sleep "$RETRY"; fi
done
