import { describe, expect, it } from 'vitest';
import { HttpError, request, waitSeconds } from '../src/http';
import { json, mockServer } from './helpers';

describe('reintentos y límites de uso', () => {
  it('Retry-After en segundos o como fecha, y X-RateLimit-Reset', () => {
    const now = Date.parse('2026-01-01T00:00:00Z');
    expect(waitSeconds(new Headers({ 'retry-after': '12' }), 0, now)).toBe(12);
    expect(waitSeconds(new Headers({ 'retry-after': 'Thu, 01 Jan 2026 00:00:30 GMT' }), 0, now)).toBe(30);
    expect(waitSeconds(new Headers({ 'x-ratelimit-reset': String(now / 1000 + 10) }), 0, now)).toBe(11);
    expect(waitSeconds(new Headers(), 2, now)).toBe(8);
  });
  it('reintenta ante 429, 503 y 403 con Retry-After, y no ante 404', async () => {
    const slept: number[] = [];
    const sleep = async (ms: number) => { slept.push(ms); };
    const srv = mockServer([[/./, (_c, n) => (n === 1 ? json({}, { status: 429, headers: { 'retry-after': '2' } }) : n === 2 ? json({}, { status: 503 }) : n === 3 ? new Response('denied', { status: 403, headers: { 'retry-after': '5' } }) : json({ ok: true }))]]);
    const res = await request(srv.fetch, 'https://h.example/x', {}, 3, { sleep });
    expect(await res.json()).toEqual({ ok: true });
    expect(slept).toEqual([2000, 4000, 5000]);
    const nf = mockServer([[/./, json({}, { status: 404 })]]);
    await expect(request(nf.fetch, 'https://h.example/x', {}, 3, { sleep })).rejects.toBeInstanceOf(HttpError);
    expect(nf.calls).toHaveLength(1);
  });
  it('se rinde tras los reintentos y limita la espera pedida', async () => {
    const slept: number[] = [];
    const srv = mockServer([[/./, json({}, { status: 429, headers: { 'retry-after': '99999' } })]]);
    await expect(request(srv.fetch, 'https://h.example/x', {}, 2, { sleep: async (ms) => { slept.push(ms); } })).rejects.toThrow(/HTTP 429/);
    expect(slept).toEqual([120000, 120000]);
    expect(srv.calls).toHaveLength(3);
  });
  it('un 403 sin relación con el límite de uso no se reintenta', async () => {
    const srv = mockServer([[/./, new Response('Resource not accessible', { status: 403 })]]);
    await expect(request(srv.fetch, 'https://h.example/x', {}, 3, { sleep: async () => {} })).rejects.toThrow(/HTTP 403/);
    expect(srv.calls).toHaveLength(1);
  });
});
