#!/bin/sh
# Runs an end-to-end test inside the Playwright container:
#   docker run --rm -v "<repo>:/w" -v wrapped-pw:/pw -w /w mcr.microsoft.com/playwright:v1.49.1-jammy sh scripts/e2e/run.sh scripts/e2e/admin/admin.ts
# Serves dist-demo (8080) and dist-admin (8081, the instance with providers) and launches the script given.
set -e
# The Node of the Playwright image needs to be told to run TypeScript.
export NODE_OPTIONS=--experimental-strip-types
node scripts/e2e/fixture.ts dist-demo dist-admin
node scripts/dev/serve.ts dist-demo 8080 > /dev/null &
node scripts/dev/serve.ts dist-admin 8081 > /dev/null &
sleep 1
export NODE_PATH=/pw/node_modules PLAYWRIGHT_BROWSERS_PATH=/pw/browsers
set +e
node "$@"
code=$?
kill %1 %2 2>/dev/null
exit $code
