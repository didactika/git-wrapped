#!/bin/sh
# Tests of deploy/sync.sh with a fake “node”: nothing is really built or exported. It needs GNU utilities (Linux).
# Usage, from the root of the repository: sh scripts/ci/sync-test.sh
set -eu

SCRIPT=${SYNC_SCRIPT:-$(pwd)/deploy/sync.sh}
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir "$T/bin"

# “build” writes the site according to BUILD (ok, fail or empty); “export” fails if EXPORT=fail. Every call is recorded.
cat > "$T/bin/node" <<'NODE'
#!/bin/sh
cmd=$2
echo "$cmd" >> "$CALLS"
echo "$*" >> "$CALLS.args"
if [ "$cmd" = export ]; then [ "${EXPORT:-ok}" = ok ]; exit; fi
# “settings pull” brings what the database holds, or fails if PULL=fail; “settings export” writes the first ones.
if [ "$cmd" = settings ]; then
  what=$3
  [ "${PULL:-ok}" = ok ] || exit 1
  while [ $# -gt 0 ]; do [ "$1" = --dir ] && dir=$2; shift; done
  mkdir -p "$dir"
  if [ "$what" = pull ]; then cp "$DATABASE" "$dir/settings.yml"; else echo first > "$dir/settings.yml"; fi
  exit 0
fi
while [ $# -gt 0 ]; do [ "$1" = --out ] && out=$2; shift; done
case ${BUILD:-ok} in
  ok) echo site >  "$out/index.html" ;;
  fail) echo partial >  "$out/index.html"; exit 1 ;;
  empty) echo partial >  "$out/other.txt" ;;
esac
NODE
# Every build has its own instant, although the tests do not wait a second between them.
cat > "$T/bin/date" <<'DATE'
#!/bin/sh
# “date -u +%s” is the time the test sets.
if [ "$2" = +%s ]; then cat "$NOW"; exit 0; fi
n=$(($(cat "$CLOCK") + 1)); echo "$n" > "$CLOCK"; printf '2026010100%04d\n' "$n"
DATE
# In loop mode, the first wait records its length and stops the process.
cat > "$T/bin/sleep" <<'SLEEP'
#!/bin/sh
echo "$1" > "$SLEPT"; kill "$PPID"
SLEEP
chmod +x "$T/bin/node" "$T/bin/date" "$T/bin/sleep"

export CALLS="$T/calls" CLOCK="$T/clock" SLEPT="$T/slept" NOW="$T/now" DATABASE="$T/database"
echo 0 > "$CLOCK"
echo 1000 > "$NOW"
failures=0
check() { # description, command
  if sh -c "$2"; then echo "  ok: $1"; else echo "  FAIL: $1" >&2; failures=$((failures + 1)); fi
}
# run NAME=value...: runs sync.sh on $SITE and leaves its code in $status.
run() {
  : > "$CALLS"; : > "$CALLS.args"; : > "$SLEPT"; status=0
  env PATH="$T/bin:$PATH" SITE_DIR="$SITE" CONFIG="$T/wrapped.yml" CACHE="$T/cache.json" SYNC_INTERVAL_SECONDS=111 SYNC_RETRY_SECONDS=222 "$@" sh "$SCRIPT" > "$T/out" 2>&1 || status=$?
}
releases() { ls -1 "$SITE/releases" | tr '\n' ' '; }
# A site with two good releases.
seed() {
  SITE="$T/site-$1"
  run SYNC_ONCE=1; run SYNC_ONCE=1
  before=$(releases); current=$(readlink "$SITE/current")
}
unchanged() {
  check "“current” does not change" "[ \"\$(readlink '$SITE/current')\" = '$current' ]"
  check "the earlier releases stay and the partial folder is removed" "[ '$(releases)' = '$before' ]"
}

echo "good build"
seed good
check "ends with 0" "[ $status -eq 0 ]"
check "“current” points to the last release, with index.html" "[ -f '$SITE/current/index.html' ] && [ '$current' = 'releases/20260101000002' ]"

for build in fail empty; do
  echo "$build build, SYNC_ONCE"
  seed "once-$build"
  run SYNC_ONCE=1 BUILD=$build
  check "ends with a code other than 0" "[ $status -ne 0 ]"
  unchanged
  echo "$build build, loop mode"
  seed "loop-$build"
  run BUILD=$build
  check "waits the retry time, not the interval" "[ \"\$(cat '$SLEPT')\" = 222 ]"
  unchanged
done

echo "good build, loop mode"
seed loop-good
run
check "waits the interval" "[ \"\$(cat '$SLEPT')\" = 111 ]"

echo "export that fails after publishing, SYNC_ONCE"
seed export-once
run SYNC_ONCE=1 ANALYTICS_EXPORT=neo4j EXPORT=fail
check "ends with a code other than 0" "[ $status -ne 0 ]"
check "the new site stays published" "[ \"\$(readlink '$SITE/current')\" != '$current' ] && [ -f '$SITE/current/index.html' ]"
check "an export was attempted" "grep -qx export '$CALLS'"

echo "export that fails after publishing, loop mode"
seed export-loop
run ANALYTICS_EXPORT=neo4j EXPORT=fail
check "the new site stays published" "[ \"\$(readlink '$SITE/current')\" != '$current' ]"
check "waits the interval, without building again first" "[ \"\$(cat '$SLEPT')\" = 111 ]"

echo "encrypted instances"
SITE="$T/site-keys"
printf 'secret\n' > "$T/master"
run SYNC_ONCE=1 KEYS_OUT="$T/keys/keys.json" WRAPPED_MASTER_KEY_FILE="$T/master"
check "the build demands a fixed master key and writes the keys outside the site" "grep -q -- '--require-master-key --keys-out $T/keys/keys.json' '$CALLS.args'"
run SYNC_ONCE=1
check "without KEYS_OUT, --keys-out is not passed" "grep -q -- --require-master-key '$CALLS.args' && ! grep -q -- --keys-out '$CALLS.args'"
run SYNC_ONCE=1 KEYS_OUT="$SITE/keys.json"
check "refuses to write the keys to the site volume, without building" "[ $status -ne 0 ] && [ ! -s '$CALLS' ]"

echo "rotation"
for keep in 2 3; do
  seed "keep-$keep"
  run SYNC_ONCE=1 KEEP_RELEASES=$keep; run SYNC_ONCE=1 KEEP_RELEASES=$keep
  check "KEEP_RELEASES=$keep leaves $keep releases" "[ $(ls -1 "$SITE/releases" | wc -l) -eq $keep ]"
  check "the published one is the newest and is still on disk" "[ \"\$(readlink '$SITE/current')\" = \"releases/\$(ls -1 '$SITE/releases' | tail -1)\" ] && [ -f '$SITE/current/index.html' ]"
done

echo "saved settings in a folder"
SITE="$T/site-settings"
mkdir -p "$T/settings"
echo 'title: One' > "$T/settings/settings.yml"
watch() { run SETTINGS_DIR="$T/settings" SETTINGS_POLL_SECONDS=5 "$@"; }
due() { watch SYNC_ONCE=1 SYNC_IF_DUE=1 "$@"; }
built() { grep -cx build "$CALLS"; }
due
check "publishes the first time" "[ $status -eq 0 ] && [ $(built) -eq 1 ]"
due
check "nothing to do while the settings and the interval stay" "[ $status -eq 0 ] && [ $(built) -eq 0 ]"
echo 'title: Two' > "$T/settings/settings.yml"
due
check "a save is published" "[ $(built) -eq 1 ]"
echo 'badges: []' > "$T/settings/rules.yml"
due
check "rules that appear are published" "[ $(built) -eq 1 ]"
echo 1111 > "$NOW"
due
check "the interval publishes again" "[ $(built) -eq 1 ]"
echo 'title: Three' > "$T/settings/settings.yml"
due BUILD=fail
check "a failed build of a save ends with a code other than 0" "[ $status -ne 0 ]"
due
check "and waits the retry time" "[ $(built) -eq 0 ]"
echo 1333 > "$NOW"
due
check "after which it is tried again" "[ $(built) -eq 1 ]"
watch
check "the loop only checks, after the poll time, when nothing changed" "[ \"\$(cat '$SLEPT')\" = 5 ] && [ $(built) -eq 0 ]"
echo 'title: Four' > "$T/settings/settings.yml"
watch
check "the loop publishes a save" "[ $(built) -eq 1 ]"
run SETTINGS_DIR="$T/empty" SYNC_ONCE=1
check "an empty folder gets the first settings before the build" "[ $status -eq 0 ] && grep -q -- 'settings export --config wrapped.yml --dir $T/empty' '$CALLS.args'"

echo "saved settings in a database"
SITE="$T/site-database"
echo 'title: One' > "$DATABASE"
database() { run SETTINGS_DIR="$T/pulled" SETTINGS_DATABASE_URL_FILE="$T/url" SYNC_ONCE=1 SYNC_IF_DUE=1 "$@"; }
database
check "brings the settings before building" "[ $status -eq 0 ] && grep -q -- 'settings pull' '$CALLS.args' && [ $(built) -eq 1 ]"
database
check "nothing to do while they stay" "[ $(built) -eq 0 ]"
echo 'title: Two' > "$DATABASE"
database
check "a save is published" "[ $(built) -eq 1 ]"
database PULL=fail
check "without the database nothing is built and the site stays" "[ $status -ne 0 ] && [ $(built) -eq 0 ] && [ -f '$SITE/current/index.html' ]"

[ "$failures" -eq 0 ] || { echo "sync.sh: $failures checks failed" >&2; exit 1; }
echo "sync.sh: all checks pass"
