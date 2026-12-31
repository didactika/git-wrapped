import { defineConfig } from 'vitest/config';

/** Integration tests against real servers in containers (see scripts/ci/integration.sh). They are not part of `npx vitest run`. */
export default defineConfig({
  test: {
    include: ['packages/*/test/**/*.it.ts'],
    environment: 'node',
    testTimeout: 180000,
    hookTimeout: 180000,
    fileParallelism: false,
  },
});
