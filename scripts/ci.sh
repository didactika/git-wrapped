#!/bin/sh
# Instala, comprueba tipos, pasa las pruebas y compila. Se usa igual en local (Docker) y en CI.
set -e
npm install --no-audit --no-fund --loglevel=error
echo "--- tipos"
npx tsc -p tsconfig.json --noEmit
echo "--- pruebas"
npx vitest run
echo "--- compilación"
npm run build