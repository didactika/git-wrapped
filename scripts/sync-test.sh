#!/bin/sh
# Pruebas de deploy/sync.sh con un «node» simulado: nada se compila ni se exporta de verdad. Necesita utilidades GNU (Linux).
# Uso, desde la raíz del repositorio: sh scripts/sync-test.sh
set -eu

SCRIPT=${SYNC_SCRIPT:-$(pwd)/deploy/sync.sh}
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir "$T/bin"

# «build» escribe el sitio según BUILD (ok, fail o empty); «export» falla si EXPORT=fail. Cada llamada queda anotada.
cat > "$T/bin/node" <<'NODE'
#!/bin/sh
cmd=$2
echo "$cmd" >> "$CALLS"
echo "$*" >> "$CALLS.args"
if [ "$cmd" = export ]; then [ "${EXPORT:-ok}" = ok ]; exit; fi
while [ $# -gt 0 ]; do [ "$1" = --out ] && out=$2; shift; done
case ${BUILD:-ok} in
  ok) echo sitio > "$out/index.html" ;;
  fail) echo a-medias > "$out/index.html"; exit 1 ;;
  empty) echo a-medias > "$out/otro.txt" ;;
esac
NODE
# Cada compilación tiene su propio instante, aunque las pruebas no esperen un segundo entre ellas.
cat > "$T/bin/date" <<'DATE'
#!/bin/sh
n=$(($(cat "$CLOCK") + 1)); echo "$n" > "$CLOCK"; printf '2026010100%04d\n' "$n"
DATE
# En modo bucle, la primera espera anota su duración y detiene el proceso.
cat > "$T/bin/sleep" <<'SLEEP'
#!/bin/sh
echo "$1" > "$SLEPT"; kill "$PPID"
SLEEP
chmod +x "$T/bin/node" "$T/bin/date" "$T/bin/sleep"

export CALLS="$T/calls" CLOCK="$T/clock" SLEPT="$T/slept"
echo 0 > "$CLOCK"
failures=0
check() { # descripción, orden
  if sh -c "$2"; then echo "  bien: $1"; else echo "  MAL: $1" >&2; failures=$((failures + 1)); fi
}
# run NOMBRE=valor...: ejecuta sync.sh sobre $SITE y deja su código en $status.
run() {
  : > "$CALLS"; : > "$CALLS.args"; : > "$SLEPT"; status=0
  env PATH="$T/bin:$PATH" SITE_DIR="$SITE" CONFIG="$T/wrapped.yml" CACHE="$T/cache.json" SYNC_INTERVAL_SECONDS=111 SYNC_RETRY_SECONDS=222 "$@" sh "$SCRIPT" > "$T/out" 2>&1 || status=$?
}
releases() { ls -1 "$SITE/releases" | tr '\n' ' '; }
# Un sitio con dos publicaciones buenas.
seed() {
  SITE="$T/site-$1"
  run SYNC_ONCE=1; run SYNC_ONCE=1
  before=$(releases); current=$(readlink "$SITE/current")
}
unchanged() {
  check "«current» no cambia" "[ \"\$(readlink '$SITE/current')\" = '$current' ]"
  check "las publicaciones anteriores siguen y la carpeta a medias se elimina" "[ '$(releases)' = '$before' ]"
}

echo "compilación buena"
seed good
check "termina con 0" "[ $status -eq 0 ]"
check "«current» apunta a la última publicación, con index.html" "[ -f '$SITE/current/index.html' ] && [ '$current' = 'releases/20260101000002' ]"

for build in fail empty; do
  echo "compilación $build, SYNC_ONCE"
  seed "once-$build"
  run SYNC_ONCE=1 BUILD=$build
  check "termina con un código distinto de 0" "[ $status -ne 0 ]"
  unchanged
  echo "compilación $build, modo bucle"
  seed "loop-$build"
  run BUILD=$build
  check "espera el tiempo de reintento, no el intervalo" "[ \"\$(cat '$SLEPT')\" = 222 ]"
  unchanged
done

echo "compilación buena, modo bucle"
seed loop-good
run
check "espera el intervalo" "[ \"\$(cat '$SLEPT')\" = 111 ]"

echo "exportación que falla tras publicar, SYNC_ONCE"
seed export-once
run SYNC_ONCE=1 ANALYTICS_EXPORT=neo4j EXPORT=fail
check "termina con un código distinto de 0" "[ $status -ne 0 ]"
check "el sitio nuevo queda publicado" "[ \"\$(readlink '$SITE/current')\" != '$current' ] && [ -f '$SITE/current/index.html' ]"
check "se ha intentado exportar" "grep -qx export '$CALLS'"

echo "exportación que falla tras publicar, modo bucle"
seed export-loop
run ANALYTICS_EXPORT=neo4j EXPORT=fail
check "el sitio nuevo queda publicado" "[ \"\$(readlink '$SITE/current')\" != '$current' ]"
check "espera el intervalo, sin volver a compilar antes" "[ \"\$(cat '$SLEPT')\" = 111 ]"

echo "instancias cifradas"
SITE="$T/site-keys"
printf 'secreto\n' > "$T/master"
run SYNC_ONCE=1 KEYS_OUT="$T/keys/keys.json" WRAPPED_MASTER_KEY_FILE="$T/master"
check "la compilación exige una clave maestra fija y escribe las claves fuera del sitio" "grep -q -- '--require-master-key --keys-out $T/keys/keys.json' '$CALLS.args'"
run SYNC_ONCE=1
check "sin KEYS_OUT no se pasa --keys-out" "grep -q -- --require-master-key '$CALLS.args' && ! grep -q -- --keys-out '$CALLS.args'"
run SYNC_ONCE=1 KEYS_OUT="$SITE/keys.json"
check "se niega a escribir las claves en el volumen del sitio, sin compilar" "[ $status -ne 0 ] && [ ! -s '$CALLS' ]"

echo "rotación"
for keep in 2 3; do
  seed "keep-$keep"
  run SYNC_ONCE=1 KEEP_RELEASES=$keep; run SYNC_ONCE=1 KEEP_RELEASES=$keep
  check "KEEP_RELEASES=$keep deja $keep publicaciones" "[ $(ls -1 "$SITE/releases" | wc -l) -eq $keep ]"
  check "la publicada es la más reciente y sigue en disco" "[ \"\$(readlink '$SITE/current')\" = \"releases/\$(ls -1 '$SITE/releases' | tail -1)\" ] && [ -f '$SITE/current/index.html' ]"
done

[ "$failures" -eq 0 ] || { echo "sync.sh: $failures comprobaciones fallidas" >&2; exit 1; }
echo "sync.sh: todas las comprobaciones pasan"
