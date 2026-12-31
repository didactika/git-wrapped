#!/bin/sh
# Installs, type-checks, runs the tests and builds. Used the same way locally (Docker) and in CI.
set -e
npm install --no-audit --no-fund --loglevel=error
echo "--- types"
npx tsc -p tsconfig.json --noEmit
npx tsc -p scripts/tsconfig.json
echo "--- tests"
npx vitest run
echo "--- scheduled synchronisation"
sh scripts/ci/sync-test.sh
echo "--- build"
npm run build
echo "--- notices, with the built command line and local receivers"
npx vitest run --config vitest.integration.config.ts notify.it
echo "--- security policy of the site"
rm -rf dist-demo
node packages/cli/dist/cli.js demo --out dist-demo
node scripts/checks/check-site.ts dist-demo
echo "--- security policy of a site with modules"
rm -rf dist-demo-modules
node packages/cli/dist/cli.js demo --out dist-demo-modules --modules ./packages/module-api/test/fixtures/coffee
node scripts/checks/check-site.ts dist-demo-modules
rm -rf dist-demo-modules
