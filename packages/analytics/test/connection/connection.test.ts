import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AnalyticsSchema, type AnalyticsEngine } from '@git-wrapped/core';
import { fromEnv, parseConnection, safeMessage } from '../../src/index';

const section = (allow: string[] = []) => AnalyticsSchema.parse({ instance: 'i', allow_plaintext_to_hosts: allow });
const open = (engine: AnalyticsEngine, url: string, allow: string[] = [], env: Record<string, string> = {}) =>
  parseConnection(engine, section(allow), { ANALYTICS_URL: url, ...env });

describe('connection', () => {
  it('encrypts with a verified certificate everything that is not this machine', () => {
    const remote: [AnalyticsEngine, string][] = [
      ['neo4j', 'neo4j://db:7687'],
      ['mongodb', 'mongodb://db/gw'],
      ['mysql', 'mysql://db/gw'],
      ['postgresql', 'postgres://db/gw'],
    ];
    for (const [engine, url] of remote) {
      expect(open(engine, url).tls, url).toBe(true);
      expect(open(engine, url, ['db']).tls, url).toBe(false);
      expect(open(engine, url.replace('//db', '//127.0.0.1')).tls, url).toBe(false);
      expect(open(engine, url.replace('//db', '//[::1]')).tls, url).toBe(false);
    }
    expect(open('mongodb', 'mongodb+srv://cluster.example/gw').tls).toBe(true);
    expect(open('neo4j', 'neo4j+s://localhost').tls).toBe(true);
    expect(open('postgresql', 'postgresql://localhost/gw?sslmode=require').tls).toBe(true);
  });

  it('requires every server of a list to be allowed before not encrypting', () => {
    expect(open('mongodb', 'mongodb://localhost:1,db:2/gw').tls).toBe(true);
    expect(open('mongodb', 'mongodb://localhost:1,db:2/gw', ['db']).tls).toBe(false);
  });

  it('does not let the security be lowered from the address', () => {
    for (const [engine, url] of [
      ['neo4j', 'neo4j+ssc://db'],
      ['mongodb', 'mongodb://db/gw?tls=false'],
      ['mongodb', 'mongodb://db/gw?ssl=false'],
      ['mongodb', 'mongodb://db/gw?tlsInsecure=true'],
      ['mongodb', 'mongodb://db/gw?tlsAllowInvalidCertificates=true'],
      ['mysql', 'mysql://db/gw?ssl=false'],
      ['mysql', 'mysql://db/gw?multipleStatements=true'],
      ['postgresql', 'postgres://db/gw?sslmode=disable'],
      ['postgresql', 'postgres://db/gw?sslmode=no-verify'],
      ['postgresql', 'postgres://db/gw?host=other'],
      ['postgresql', 'http://db/gw'],
      ['mysql', 'mysql://a,b/gw'],
      ['mysql', 'mysql://db'],
    ] as [AnalyticsEngine, string][])
      expect(() => open(engine, url), url).toThrow(/is not valid/);
  });

  it('splits the credentials from the address and does not repeat them in errors', () => {
    const c = open('postgresql', 'postgres://wr:s%40cret-pass@db:6/gw');
    expect(c).toMatchObject({ user: 'wr', password: 's@cret-pass', host: 'db', port: 6, database: 'gw' });
    expect(c.url).not.toContain('cret');
    expect(open('neo4j', 'neo4j://h', [], { ANALYTICS_PASSWORD: 'from-env-pass' })).toMatchObject({
      user: 'neo4j',
      password: 'from-env-pass',
    });
    for (const url of [
      'mysql://u:hunter2-secret@db/gw?x=1',
      'nonsense hunter2-secret',
      'mysql://u:hunter2-secret@ho st/gw',
    ]) {
      expect(() => open('mysql', url)).toThrow();
      try {
        open('mysql', url);
      } catch (e) {
        expect((e as Error).message).not.toContain('hunter2');
      }
    }
    expect(
      safeMessage(new Error('auth failed for mysql://u:hunter2-secret@db/gw (hunter2-secret)\nstack'), [
        'hunter2-secret',
      ]),
    ).not.toContain('hunter2');
  });

  it('reads a variable or the file NAME_FILE points to', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'gw-')), 's');
    writeFileSync(file, 'from-file\n');
    expect(fromEnv({ X_FILE: file }, 'X')).toBe('from-file');
    // The file takes precedence; one that does not exist does not count.
    expect(fromEnv({ X: 'direct', X_FILE: file }, 'X')).toBe('from-file');
    expect(fromEnv({ X: 'direct', X_FILE: `${file}.no` }, 'X')).toBe('direct');
    expect(fromEnv({ X_FILE: `${file}.no` }, 'X')).toBeUndefined();
    expect(() => fromEnv({ X_FILE: dirname(file) }, 'X')).toThrow(/X_FILE/);
    expect(() => parseConnection('mysql', section(), {})).toThrow(/ANALYTICS_URL/);
  });
});
