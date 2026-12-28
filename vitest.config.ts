import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['packages/*/test/**/*.test.ts', 'auth/worker/test/**/*.test.ts'], environment: 'node', testTimeout: 30000 },
});
