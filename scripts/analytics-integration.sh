#!/bin/sh
# Pruebas de `git-wrapped export` contra servidores reales, solo con Docker y de uno en uno.
# Uso, desde la raíz del repositorio, con las dependencias instaladas y compilado (npm install && npm run build):
#   sh scripts/analytics-integration.sh [neo4j mongodb mysql postgresql]
# En Windows (Git Bash): GW_ROOT=D:/ruta MSYS_NO_PATHCONV=1 sh scripts/analytics-integration.sh
# NM_VOLUME=<volumen> usa un volumen con node_modules en lugar de la carpeta del repositorio.
set -eu

ROOT=${GW_ROOT:-$(pwd)}
PREFIX=${PREFIX:-gw-an-it-$$}
NODE_IMAGE=${NODE_IMAGE:-node:22-bookworm}
NEO4J_IMAGE=${NEO4J_IMAGE:-neo4j:5.26-community@sha256:1d8d184679210c332c1ce719bc6b4d17dbed03ee80c419d0c10296fe6ecf3fd5}
MONGO_IMAGE=${MONGO_IMAGE:-mongo:8.0@sha256:409c6c0c62512e19f2b24460e17d5114ed147d555ef4b782d72c902cb816c81c}
MYSQL_IMAGE=${MYSQL_IMAGE:-mysql:8.4@sha256:40cbe63f35f4ebcf8261d4bf3eceabce8a7d0043fef38b36315206a0c91a60ea}
POSTGRES_IMAGE=${POSTGRES_IMAGE:-postgres:17-alpine@sha256:84962f84a57fd2e6333de040999ad81cb6497e10bbf428579955fec06c5db325}
PASSWORD='Contrasena-de-prueba-1'
NET="$PREFIX-net"
DB="$PREFIX-db"
NM=${NM_VOLUME:+-v $NM_VOLUME:/w/node_modules}

cleanup() { docker rm -f -v "$DB" >/dev/null 2>&1 || true; docker network rm "$NET" >/dev/null 2>&1 || true; }
trap cleanup EXIT INT TERM
docker network create "$NET" >/dev/null

wait_for() {
  i=0
  until docker exec "$DB" sh -c "$1" >/dev/null 2>&1; do
    i=$((i + 1)); [ "$i" -gt 120 ] && { docker logs "$DB" | tail -30; echo "el servidor no arrancó" >&2; exit 1; }
    sleep 2
  done
}

for engine in ${*:-neo4j mongodb mysql postgresql}; do
  started=$(date +%s)
  docker rm -f -v "$DB" >/dev/null 2>&1 || true
  case $engine in
    neo4j)
      docker run -d --name "$DB" --network "$NET" --network-alias db --memory 2g -e NEO4J_AUTH="neo4j/$PASSWORD" \
        -e NEO4J_server_memory_heap_max__size=768m -e NEO4J_server_memory_pagecache_size=256m "$NEO4J_IMAGE" >/dev/null
      wait_for "cypher-shell -u neo4j -p $PASSWORD 'RETURN 1'"
      URL=neo4j://db:7687; USER_NAME=neo4j; ADMIN_URL=$URL; ADMIN_USER=neo4j ;;
    mongodb)
      docker run -d --name "$DB" --network "$NET" --network-alias db --memory 1g \
        -e MONGO_INITDB_ROOT_USERNAME=wrapped -e MONGO_INITDB_ROOT_PASSWORD="$PASSWORD" "$MONGO_IMAGE" >/dev/null
      # El servidor provisional del arranque solo escucha en 127.0.0.1: se comprueba por la dirección de la red.
      wait_for "mongosh --quiet \"mongodb://wrapped:$PASSWORD@\$(hostname -i):27017/admin\" --eval 'db.runCommand({ping:1})'"
      docker exec "$DB" mongosh --quiet "mongodb://wrapped:$PASSWORD@127.0.0.1:27017/admin" --eval \
        "db.getSiblingDB('git_wrapped').createUser({user:'exporter',pwd:'$PASSWORD',roles:[{role:'readWrite',db:'git_wrapped'}]})" >/dev/null
      URL=mongodb://db:27017/git_wrapped; USER_NAME=exporter; ADMIN_URL='mongodb://db:27017/git_wrapped?authSource=admin'; ADMIN_USER=wrapped ;;
    mysql)
      docker run -d --name "$DB" --network "$NET" --network-alias db --memory 1g -e MYSQL_ROOT_PASSWORD="$PASSWORD" \
        -e MYSQL_DATABASE=git_wrapped "$MYSQL_IMAGE" >/dev/null
      wait_for "mysql -h 127.0.0.1 -uroot -p$PASSWORD git_wrapped -e 'SELECT 1'"
      docker exec "$DB" mysql -uroot -p"$PASSWORD" -e "CREATE USER 'wrapped'@'%' IDENTIFIED BY '$PASSWORD'; GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, INDEX, REFERENCES ON git_wrapped.* TO 'wrapped'@'%';"
      URL=mysql://db:3306/git_wrapped; USER_NAME=wrapped; ADMIN_URL=$URL; ADMIN_USER=root ;;
    postgresql)
      docker run -d --name "$DB" --network "$NET" --network-alias db --memory 1g \
        -e POSTGRES_USER=admin -e POSTGRES_PASSWORD="$PASSWORD" -e POSTGRES_DB=git_wrapped "$POSTGRES_IMAGE" >/dev/null
      wait_for "pg_isready -h 127.0.0.1 -U admin -d git_wrapped"
      docker exec "$DB" psql -q -v ON_ERROR_STOP=1 -U admin -d git_wrapped -c "CREATE ROLE wrapped LOGIN PASSWORD '$PASSWORD'; GRANT USAGE, CREATE ON SCHEMA public TO wrapped;"
      URL=postgresql://db:5432/git_wrapped; USER_NAME=wrapped; ADMIN_URL=$URL; ADMIN_USER=admin ;;
    *) echo "motor desconocido: $engine" >&2; exit 1 ;;
  esac
  echo "=== $engine: servidor listo en $(($(date +%s) - started)) s"
  # shellcheck disable=SC2086
  docker run --rm --network "$NET" -v "$ROOT:/w" $NM -w /w \
    -e GW_AN_ENGINE="$engine" -e GW_AN_URL="$URL" -e GW_AN_USER="$USER_NAME" -e GW_AN_PASSWORD="$PASSWORD" -e GW_AN_ADMIN_URL="$ADMIN_URL" -e GW_AN_ADMIN_USER="$ADMIN_USER" \
    "$NODE_IMAGE" npx vitest run --config vitest.integration.config.ts engines.it
  # Las consultas de ejemplo de la documentación, en las dos lenguas, con el cliente de cada motor y sobre los datos sintéticos.
  PASSWORD="$PASSWORD" sh "$ROOT/scripts/analytics-queries.sh" "$engine" "$DB"
  echo "=== $engine: $(($(date +%s) - started)) s en total"
done
