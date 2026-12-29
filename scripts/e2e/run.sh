#!/bin/sh
# Ejecuta una prueba de extremo a extremo dentro del contenedor de Playwright:
#   docker run --rm -v "<repo>:/w" -v wrapped-pw:/pw -w /w mcr.microsoft.com/playwright:v1.49.1-jammy sh scripts/e2e/run.sh scripts/e2e/admin.cjs
# Sirve dist-demo (8080) y dist-admin (8081, la instancia con proveedores) y lanza el guion que se le pasa.
set -e
node scripts/e2e/fixture.mjs dist-demo dist-admin
node scripts/serve.mjs dist-demo 8080 > /dev/null &
node scripts/serve.mjs dist-admin 8081 > /dev/null &
sleep 1
export NODE_PATH=/pw/node_modules PLAYWRIGHT_BROWSERS_PATH=/pw/browsers
set +e
node "$@"
code=$?
kill %1 %2 2>/dev/null
exit $code
