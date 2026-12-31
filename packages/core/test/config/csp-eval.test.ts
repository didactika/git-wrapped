import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

/**
 * The site runs under a policy without `unsafe-eval`. Zod compiles its validators with `new Function` and, before that, probes whether it may
 * (a caught `new Function('')`); a browser reports even the caught probe as a policy violation in every visitor's console.
 * Loading the configuration module must switch that off and must not build any code from strings.
 */
describe('without eval or new Function in the browser', () => {
  it('loading and using the configuration schemas builds no code with Function', async () => {
    vi.resetModules();
    const calls: string[] = [];
    const Real = globalThis.Function;
    globalThis.Function = new Proxy(Real, {
      construct(target, args, newTarget) {
        calls.push(args.join(','));
        return Reflect.construct(target, args, newTarget);
      },
      apply(target, thisArg, args) {
        calls.push(args.join(','));
        return Reflect.apply(target, thisArg, args);
      },
    });
    try {
      const core = await import('../../src/index');
      core.parseConfig('title: Team\nlanguages: [es, en]\nsources: []\npeople: []\n');
      expect(() => core.parseConfig('title: 3\nsources: nope')).toThrow();
    } finally {
      globalThis.Function = Real;
    }
    expect(calls).toEqual([]);
  });

  it('zod stays without inline compilation', async () => {
    await import('../../src/config/schema');
    expect(z.core.globalConfig.jitless).toBe(true);
  });
});
