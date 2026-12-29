import { defineConfig } from 'vitest/config';

/** Pruebas de integración contra servidores reales en contenedores (véase scripts/integration.sh). No forman parte de `npx vitest run`. */
export default defineConfig({
  test: { include: ['packages/*/test/**/*.it.ts'], environment: 'node', testTimeout: 180000, hookTimeout: 180000, fileParallelism: false },
});
