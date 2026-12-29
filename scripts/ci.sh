#!/bin/sh
# Instala, comprueba tipos, pasa las pruebas y compila. Se usa igual en local (Docker) y en CI.
set -e
npm install --no-audit --no-fund --loglevel=error
echo "--- tipos"
npx tsc -p tsconfig.json --noEmit
echo "--- pruebas"
npx vitest run
echo "--- sincronización programada"
sh scripts/sync-test.sh
echo "--- compilación"
npm run build
echo "--- política de seguridad del sitio"
rm -rf dist-demo
node packages/cli/dist/cli.js demo --out dist-demo
node scripts/check-site.mjs dist-demo
echo "--- política de seguridad de un sitio con módulos"
rm -rf dist-demo-modules
node packages/cli/dist/cli.js demo --out dist-demo-modules --modules ./packages/module-api/test/fixtures/coffee
node scripts/check-site.mjs dist-demo-modules
rm -rf dist-demo-modules
