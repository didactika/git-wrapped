#!/bin/sh
# Ejecuta las consultas de ejemplo de la documentación en el contenedor de un motor y falla si alguna da error o no devuelve nada.
#   PASSWORD=... sh scripts/analytics-queries.sh neo4j|mongodb|mysql|postgresql <contenedor>
# Lo usa scripts/analytics-integration.sh. SHOW=1 muestra los resultados.
set -eu

engine=$1
db=$2
root=${ROOT:-$(cd "$(dirname "$0")/.." && pwd)}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
case $engine in neo4j) title=Neo4j ;; mongodb) title=MongoDB ;; mysql) title=MySQL ;; postgresql) title=PostgreSQL ;; *) exit 1 ;; esac

for doc in "$root"/docs/*/reference/analytics-queries.md; do
  lang=$(basename "$(dirname "$(dirname "$doc")")")
  rm -f "$work"/q*
  awk -v want="## $title" -v dir="$work" '
    /^## / { inside = ($0 == want) }
    inside && /^```/ { if (code) { code = 0; close(out) } else { code = 1; out = sprintf("%s/q%02d", dir, ++n) }; next }
    code { print > out }
  ' "$doc"
  total=0
  for query in "$work"/q*; do
    case $engine in
      neo4j) result=$(docker exec -i "$db" cypher-shell -u neo4j -p "$PASSWORD" --format plain --fail-fast < "$query"); rows=$(($(printf '%s\n' "$result" | wc -l) - 1)) ;;
      postgresql) result=$(docker exec -i "$db" psql -q -v ON_ERROR_STOP=1 -U admin -d git_wrapped --csv < "$query"); rows=$(($(printf '%s\n' "$result" | wc -l) - 1)) ;;
      mysql) result=$(docker exec -i -e MYSQL_PWD="$PASSWORD" "$db" mysql -uwrapped --default-character-set=utf8mb4 git_wrapped < "$query"); rows=$(($(printf '%s\n' "$result" | wc -l) - 1)) ;;
      mongodb)
        result=$(docker exec -i "$db" mongosh --quiet "mongodb://exporter:$PASSWORD@127.0.0.1:27017/git_wrapped" --eval "const r = $(cat "$query")
          print(JSON.stringify(r.toArray()))")
        rows=$([ "$result" = "[]" ] && echo 0 || echo 1) ;;
    esac
    total=$((total + 1))
    if [ "$rows" -lt 1 ]; then echo "consulta sin resultados ($lang, $engine):" >&2; cat "$query" >&2; exit 1; fi
    if [ "${SHOW:-0}" = 1 ]; then cat "$query"; printf '%s\n' "$result" | head -8; fi
  done
  [ "$total" -ge 8 ] || { echo "solo $total consultas de $engine en $doc" >&2; exit 1; }
  echo "consultas de ejemplo ($lang): $total de $engine ejecutadas, todas con resultados"
done
