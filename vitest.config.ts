import { defineConfig } from 'vitest/config';

export default defineConfig({
  esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  test: {
    include: ['packages/*/test/**/*.test.ts', 'auth/worker/test/**/*.test.ts'],
    environment: 'node',
    testTimeout: 30000,
  },
});
