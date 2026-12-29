import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('GitHub Action', () => {
  it('no compila una instancia cifrada sin clave maestra: cambiarían todos los enlaces en cada ejecución', () => {
    const action = readFileSync(new URL('../../../action.yml', import.meta.url), 'utf8');
    expect(action.split('\n').find((l) => l.includes('args=(build'))).toContain('--require-master-key');
  });
});
