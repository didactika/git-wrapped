import { describe, expect, it } from 'vitest';
import { cleanLogin, dispatchBody, dispatchWorkflow, isLiveHash, liveHref, liveLogin, validLogin, validRepository } from '../src/sync';
import { localTime } from '../src/story/util';

type Call = { url: string; init?: RequestInit };
/** fetch de mentira: responde en orden con los estados y cuerpos indicados. */
function fake(...answers: { status: number; body?: unknown }[]): { f: typeof fetch; calls: Call[] } {
  const calls: Call[] = [];
  const f = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const a = answers[calls.length - 1] ?? { status: 500 };
    return new Response(a.status === 204 ? null : JSON.stringify(a.body ?? {}), { status: a.status });
  }) as unknown as typeof fetch;
  return { f, calls };
}
const R = 'didactika/wrapped'; const W = 'wrapped.yml'; const T = 'ghp_secreto';

describe('sincronizar ahora', () => {
  it('pide la rama por defecto y lanza el flujo sobre ella', async () => {
    const { f, calls } = fake({ status: 200, body: { default_branch: 'trunk' } }, { status: 204 });
    expect(await dispatchWorkflow(R, W, T, undefined, f)).toEqual({ ok: true, ref: 'trunk' });
    expect(calls[0]?.url).toBe('https://api.github.com/repos/didactika/wrapped');
    expect(calls[1]?.url).toBe('https://api.github.com/repos/didactika/wrapped/actions/workflows/wrapped.yml/dispatches');
    expect(calls[1]?.init?.method).toBe('POST');
    expect(JSON.parse(calls[1]?.init?.body as string)).toEqual({ ref: 'trunk' });
  });
  it('envía el token solo en la cabecera Authorization y nunca en la dirección ni en el cuerpo', async () => {
    const { f, calls } = fake({ status: 200, body: { default_branch: 'main' } }, { status: 204 });
    await dispatchWorkflow(R, W, T, '@ana-dev', f);
    for (const c of calls) {
      expect(c.url).not.toContain('ghp_secreto');
      expect(String(c.init?.body ?? '')).not.toContain('ghp_secreto');
      expect((c.init?.headers as Record<string, string>).Authorization).toBe('Bearer ghp_secreto');
    }
    expect(JSON.parse(calls[1]?.init?.body as string)).toEqual({ ref: 'main', inputs: { login: 'ana-dev' } });
  });
  it('traduce los errores de GitHub a motivos que la web explica', async () => {
    const case1 = fake({ status: 401 });
    expect(await dispatchWorkflow(R, W, T, undefined, case1.f)).toMatchObject({ ok: false, reason: 'unauthorized' });
    const case2 = fake({ status: 200, body: { default_branch: 'main' } }, { status: 403 });
    expect(await dispatchWorkflow(R, W, T, undefined, case2.f)).toMatchObject({ ok: false, reason: 'forbidden', status: 403 });
    const case3 = fake({ status: 404 });
    expect(await dispatchWorkflow(R, W, T, undefined, case3.f)).toMatchObject({ ok: false, reason: 'notfound' });
    const case4 = fake({ status: 200, body: { default_branch: 'main' } }, { status: 404 });
    expect(await dispatchWorkflow(R, W, T, undefined, case4.f)).toMatchObject({ ok: false, reason: 'notfound' });
    const case5 = fake({ status: 200, body: { default_branch: 'main' } }, { status: 422 });
    expect(await dispatchWorkflow(R, W, T, 'ana', case5.f)).toMatchObject({ ok: false, reason: 'invalid' });
    const case6 = fake({ status: 200, body: { default_branch: 'main' } }, { status: 500 });
    expect(await dispatchWorkflow(R, W, T, undefined, case6.f)).toMatchObject({ ok: false, reason: 'other', status: 500 });
  });
  it('avisa si no hay red y no deja pasar un repositorio que no es propietario/nombre', async () => {
    const down = (async () => { throw new TypeError('network'); }) as unknown as typeof fetch;
    expect(await dispatchWorkflow(R, W, T, undefined, down)).toEqual({ ok: false, reason: 'network' });
    const { f, calls } = fake();
    expect(await dispatchWorkflow('../x', W, T, undefined, f)).toMatchObject({ ok: false, reason: 'notfound' });
    expect(calls).toHaveLength(0);
  });
  it('valida nombres de cuenta y de repositorio', () => {
    expect(validRepository('didactika/git-wrapped')).toBe(true); expect(validRepository('didactika')).toBe(false); expect(validRepository('a/b/c')).toBe(false);
    expect(validLogin('ana-dev')).toBe(true); expect(validLogin('-x')).toBe(false); expect(validLogin('a b')).toBe(false); expect(validLogin('')).toBe(false);
    expect(cleanLogin('  @octocat ')).toBe('octocat'); expect(dispatchBody('main', '  ')).toEqual({ ref: 'main' });
  });
});

describe('enlace al modo en directo', () => {
  it('lleva la cuenta si se conoce y la recupera al leerlo', () => {
    expect(liveHref(null)).toBe('#/live');
    expect(liveHref('ana-dev')).toBe('#/live?login=ana-dev');
    expect(liveLogin('#/live?login=ana-dev')).toBe('ana-dev');
    expect(liveLogin('#/live?x=1&login=%40ana')).toBe('ana');
    expect(liveLogin('#/live')).toBeNull(); expect(liveLogin('#/live?login=a%20b')).toBeNull(); expect(liveLogin('#/live?login=%E0%A4%A')).toBeNull();
    expect(isLiveHash('#/live')).toBe(true); expect(isLiveHash('#/live?login=a')).toBe(true); expect(isLiveHash('#/liver')).toBe(false);
  });
});

describe('marcas de tiempo de impacto', () => {
  it('traduce día de la semana y fecha al idioma', () => {
    expect(localTime('es', 'Tue 10:00')).toMatch(/^mar\.? 10:00$/);
    expect(localTime('en', 'Tue 10:00')).toBe('Tue 10:00');
    expect(localTime('es', '01-02 08:00')).toMatch(/^2 ene\.? 08:00$/);
    expect(localTime('en', '02-29 23:58')).toBe('Feb 29 23:58');
  });
  it('deja tal cual lo que no reconoce', () => { expect(localTime('es', 'cuando sea')).toBe('cuando sea'); });
});
