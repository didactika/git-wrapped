import { defineConfig } from 'vitest/config';

/**
 * Integration tests, not part of `npx vitest run`: against real servers in containers (see scripts/ci/integration.sh) and of
 * the built command line (notify.it.ts, run by scripts/ci/ci.sh).
 */
export default defineConfig({
  test: {
    include: ['packages/*/test/**/*.it.ts'],
    environment: 'node',
    testTimeout: 180000,
    hookTimeout: 180000,
    fileParallelism: false,
  },
});
