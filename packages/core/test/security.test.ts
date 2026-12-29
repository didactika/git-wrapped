import { describe, expect, it } from 'vitest';
import {
  ConfigSchema, DECRYPT_ERROR, assertKey, decryptJSON, deriveKey, encryptJSON, importKey, isSafeId, maskEmails, matchGlob, parseConfig, randomKey, redact, safeId, secretsFromEnv,
} from '@git-wrapped/core';

const flip = (blob: string, at: number): string => {
  const i = at < 0 ? blob.length + at : at;
  const ch = blob[i] === 'A' ? 'B' : 'A';
  return blob.slice(0, i) + ch + blob.slice(i + 1);
};

describe('cifrado: manipulación y claves', () => {
  it('rechaza una etiqueta alterada, un IV alterado y un texto cifrado alterado', async () => {
    const key = randomKey();
    const blob = await encryptJSON({ secreto: 'x'.repeat(200) }, key, 'f1');
    expect(await decryptJSON(blob, key, 'f1')).toEqual({ secreto: 'x'.repeat(200) });
    for (const at of [0, 5, 40, -3]) await expect(decryptJSON(flip(blob, at), key, 'f1')).rejects.toThrow(DECRYPT_ERROR);
  });
  it('rechaza datos truncados, ampliados o que no son base64url, siempre con el mismo mensaje', async () => {
    const key = randomKey();
    const blob = await encryptJSON({ a: 1 }, key, 'f1');
    for (const bad of ['', 'abc', blob.slice(0, 20), blob.slice(0, -4), blob + 'AAAA', '!!!!', blob.replace(/./, '*')]) {
      await expect(decryptJSON(bad, key, 'f1')).rejects.toThrow(DECRYPT_ERROR);
    }
  });
  it('con la clave errónea, el error no distingue la causa ni incluye las claves', async () => {
    const good = randomKey(); const bad = randomKey();
    const blob = await encryptJSON({ a: 1 }, good, 'f1');
    const err = await decryptJSON(blob, bad, 'f1').catch((e: Error) => e);
    expect((err as Error).message).toBe(DECRYPT_ERROR);
    expect((err as Error).message).not.toContain(bad);
    const err2 = await decryptJSON(blob, 'no-es-una-clave', 'f1').catch((e: Error) => e);
    expect((err2 as Error).message).toBe(DECRYPT_ERROR);
  });
  it('no reutiliza el IV: dos cifrados idénticos con la misma clave difieren y llevan IV distinto', async () => {
    const key = randomKey();
    const blobs = await Promise.all(Array.from({ length: 200 }, () => encryptJSON({ a: 1 }, key, 'f1')));
    expect(new Set(blobs).size).toBe(200);
    expect(new Set(blobs.map((b) => b.slice(0, 16))).size).toBe(200); // versión y 11 de los 12 bytes del IV = 16 caracteres
  });
  it('el tamaño es versión (1) + IV (12) + texto + etiqueta (16), y la versión es la 2', async () => {
    const blob = await encryptJSON('hola', randomKey(), 'f1');
    const bytes = Buffer.from(blob.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    expect(bytes.length).toBe(1 + 12 + JSON.stringify('hola').length + 16);
    expect(bytes[0]).toBe(2);
  });
  it('exige claves de 256 bits', async () => {
    const short = Buffer.alloc(16, 1).toString('base64url');
    await expect(encryptJSON({}, short, 'f1')).rejects.toThrow(/256 bits/);
    await expect(deriveKey(short, 'ana')).rejects.toThrow(/256 bits/);
    expect(() => assertKey('***')).toThrow(/base64url/);
    expect(() => assertKey(randomKey())).not.toThrow();
    await expect(deriveKey(randomKey(), '')).rejects.toThrow();
  });
  it('la derivación es determinista, de 256 bits y separa personas y secretos maestros', async () => {
    const m1 = randomKey(); const m2 = randomKey();
    const a = await deriveKey(m1, 'ana');
    expect(a).toBe(await deriveKey(m1, 'ana'));
    expect(a).not.toBe(await deriveKey(m1, 'ana2'));
    expect(a).not.toBe(await deriveKey(m2, 'ana'));
    expect(a).not.toBe(m1);
    expect(a).toHaveLength(43);
  });
  it('la clave de una persona no abre el archivo de otra', async () => {
    const m = randomKey();
    const blob = await encryptJSON({ de: 'ana' }, await deriveKey(m, 'ana'), 'f1');
    await expect(decryptJSON(blob, await deriveKey(m, 'luis'), 'f1')).rejects.toThrow(DECRYPT_ERROR);
  });
  it('un archivo colocado con el nombre de otro no se descifra, ni siquiera con su clave', async () => {
    const key = randomKey();
    const blob = await encryptJSON({ de: 'ana' }, key, 'fichero-de-ana');
    expect(await decryptJSON(blob, key, 'fichero-de-ana')).toEqual({ de: 'ana' });
    await expect(decryptJSON(blob, key, 'fichero-de-luis')).rejects.toThrow(DECRYPT_ERROR);
    await expect(encryptJSON({}, key, '')).rejects.toThrow();
  });
  it('un archivo sin la versión 2 no se lee', async () => {
    const key = randomKey();
    const bytes = Buffer.from(await encryptJSON({ a: 1 }, key, 'f1'), 'base64url');
    for (const old of [bytes.subarray(1), Buffer.concat([Buffer.from([1]), bytes.subarray(1)])]) await expect(decryptJSON(old.toString('base64url'), key, 'f1')).rejects.toThrow(DECRYPT_ERROR);
  });
  it('descifra con una CryptoKey que no se puede volver a leer', async () => {
    const key = randomKey();
    const blob = await encryptJSON({ a: 1 }, key, 'f1');
    const sealed = await importKey(key);
    expect(sealed.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('raw', sealed)).rejects.toThrow();
    expect(await decryptJSON(blob, sealed, 'f1')).toEqual({ a: 1 });
  });
});

describe('identificadores y configuración', () => {
  it('reconoce los identificadores seguros y sanea los demás', () => {
    for (const ok of ['ana', 'Ana.Dev', 'a_b-c', 'org-3', '0abc']) expect(isSafeId(ok), ok).toBe(true);
    for (const bad of ['', '.', '..', '../x', 'a/b', 'a\\b', '.hidden', '-x', 'a b', 'a..b', 'x'.repeat(65), 'a\0b', 'ñu']) expect(isSafeId(bad), bad).toBe(false);
    expect(safeId('../../etc/passwd')).toBe('etc-passwd');
    expect(safeId('..')).toBe('user');
    expect(safeId('Ana Dev <a@x.io>')).toBe('Ana-Dev-a-x.io-');
    expect(isSafeId(safeId('\\..\\..\\x'))).toBe(true);
  });
  it('la configuración rechaza ids con rutas, servidores con esquema o ruta y nombres de variable raros', () => {
    const base = 'people:\n  - id: "%ID%"\n    name: Ana\n    accounts: []\n';
    expect(() => parseConfig(base.replace('%ID%', 'ana'))).not.toThrow();
    for (const id of ['../x', 'a/b', '..', '.x']) expect(() => parseConfig(base.replace('%ID%', id)), id).toThrow();
    expect(() => parseConfig('sources:\n  - { type: gitlab, host: "evil.com/x#", groups: [a] }')).toThrow();
    expect(() => parseConfig('sources:\n  - { type: gitlab, host: "https://gitlab.com", groups: [a] }')).toThrow();
    expect(() => parseConfig('sources:\n  - { type: gitlab, host: "gitlab.example.com:8443", groups: [a/b] }')).not.toThrow();
    expect(() => parseConfig('sources:\n  - { type: github, org: "a/../b?x=1", token_env: GITHUB_TOKEN }')).toThrow();
    expect(() => parseConfig('sources:\n  - { type: github, org: acme, token_env: "A B" }')).toThrow();
    expect(() => parseConfig('domain: "x.org\\nevil"')).toThrow();
    expect(() => parseConfig('languages: ["es", "<img>"]')).toThrow();
    expect(ConfigSchema.safeParse({ languages: ['pt-BR', 'es'] }).success).toBe(true);
  });
  it('los comodines repetidos no producen una expresión regular costosa', () => {
    const t0 = Date.now();
    expect(matchGlob('*'.repeat(5000) + 'x', 'a'.repeat(5000))).toBe(false);
    expect(Date.now() - t0).toBeLessThan(1000);
  });
});

describe('secretos en mensajes', () => {
  it('sustituye valores conocidos y formatos habituales de token', () => {
    const t = 'ghp_' + 'a1B2c3D4e5F6g7H8i9J0'; const pat = 'github_pat_' + 'A'.repeat(30); const gl = 'glpat-' + 'x'.repeat(20);
    const msg = `fallo con ${t}, ${pat}, ${gl}, Bearer abcdefghijklmnop12345, https://user:pw@host/x y MIVALORSECRETO`;
    const out = redact(msg, ['MIVALORSECRETO']);
    for (const s of [t, pat, gl, 'abcdefghijklmnop12345', 'user:pw', 'MIVALORSECRETO']) expect(out).not.toContain(s);
    expect(out).toContain('https://***@host/x');
    expect(redact('sin secretos: 12 commits')).toBe('sin secretos: 12 commits');
  });
  it('toma de la entorno solo las variables que parecen secretos', () => {
    const env = { GITHUB_TOKEN: 'ghs_12345678901234567890', WRAPPED_MASTER_KEY: 'k'.repeat(43), PATH: '/usr/bin', CI: 'true', MY_TOKEN: 'corto', OTRA: 'valor-largo-pero-no-secreto' };
    expect(secretsFromEnv(env).sort()).toEqual(['k'.repeat(43), 'ghs_12345678901234567890'].sort());
    expect(secretsFromEnv(env, ['OTRA'])).toContain('valor-largo-pero-no-secreto');
  });
  it('oculta los correos', () => {
    expect(maskEmails('Ana Dev <ana.dev@empresa.io> (3)')).toBe('Ana Dev <an***@empresa.io> (3)');
  });
});
