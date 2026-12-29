import { describe, expect, it } from 'vitest';
import { buildModel, counts, MAX_LENGTH, TABLE_NAMES, TABLES, type Model } from '../src/index';
import { stripEmails, text } from '../src/text';
import { assemble, commit, config, hostilePeople, NOW, person, syntheticDataset } from './fixture';

const build = (assembled = assemble(syntheticDataset(), config()), commitMessages = false) =>
  buildModel({ cfg: config(), assembled, instance: 'demo', commitMessages, now: NOW });

/** Toda clave es única y toda referencia existe: lo mismo que exigirá la base de datos. */
export function consistent(m: Model): void {
  for (const t of TABLE_NAMES) {
    const keys = m.rows[t].map((r) => JSON.stringify(TABLES[t].key.map((k) => r[k])));
    expect(new Set(keys).size, `clave repetida en ${t}`).toBe(keys.length);
    for (const ref of TABLES[t].refs ?? []) {
      const targets = new Set(m.rows[ref.table].map((r) => JSON.stringify(ref.to.map((k) => r[k]))));
      for (const r of m.rows[t]) {
        const values = ref.columns.map((k) => r[k]);
        if (values.some((v) => v === null)) continue;
        expect(targets.has(JSON.stringify(values)), `${t} -> ${ref.table} ${values.join(' ').slice(0, 80)}`).toBe(true);
      }
    }
    for (const r of m.rows[t]) {
      expect(Object.keys(r).sort()).toEqual(TABLES[t].columns.map((c) => c.name).sort());
      for (const c of TABLES[t].columns) if (!c.optional) expect(r[c.name], `${t}.${c.name}`).not.toBeNull();
    }
  }
}

describe('modelo', () => {
  const model = build();

  it('es coherente y lleva todas las entidades', () => {
    consistent(model);
    const n = counts(model);
    for (const t of TABLE_NAMES) expect(n[t], t).toBeGreaterThan(0);
    expect(n.person).toBe(12);
  });

  it('es determinista, aunque las personas lleguen en otro orden', () => {
    const again = build([...assemble(syntheticDataset(), config())].reverse());
    expect(again).toEqual(model);
  });

  it('no guarda mensajes de commit salvo que se pida', () => {
    expect(model.rows.commit.every((r) => r.message === null)).toBe(true);
    expect(build(undefined, true).rows.commit.every((r) => typeof r.message === 'string' && r.message.length > 0)).toBe(true);
  });

  it('respeta exclude y people como el sitio, y no escribe el usuario de quien queda fuera', () => {
    const cfg = config('exclude: [ana]\npeople_mode: list\npeople:\n  - { id: luis, name: Luis, accounts: [{ platform: github, login: luis }] }\n  - { id: eva, name: Eva, accounts: [{ platform: github, login: eva }] }\n  - { id: ana, name: Ana, accounts: [{ platform: github, login: ana }] }\n');
    const m = buildModel({ cfg, assembled: assemble(syntheticDataset(), cfg), instance: 'demo', commitMessages: false, now: NOW });
    consistent(m);
    expect(m.rows.person.map((p) => p.id)).toEqual(['eva', 'luis']);
    expect(JSON.stringify(m.rows)).not.toMatch(/"ana"/);
    expect(m.rows.review.some((r) => r.author_id === null)).toBe(true);
  });

  it('no publica a quien no tiene commits, cambios ni revisiones', () => {
    const m = build([person('solo', { issues: [{ repo: 'r', number: 1, createdAt: '2026-01-01T00:00:00Z' }] })]);
    expect(m.rows.person).toEqual([]);
    expect(m.rows.issue).toEqual([]);
  });

  it('nunca escribe una dirección de correo', () => {
    const m = build([{ ...person('bo', { commits: [commit('bo@corp.example', 'a', 'x\n\nSigned-off-by: Bo <bo.real@corp.example>\nfrom root@localhost and <ci@build>')] }, 'bo.real@corp.example'),
      person: { id: 'bo', name: 'bo.real@corp.example', accounts: [{ platform: 'azure-devops', login: 'bo.real@corp.example', tenant: '00000000-0000-0000-0000-000000000001', subject: '00000000-0000-0000-0000-000000000002' }] } }], true);
    const all = JSON.stringify(m.rows);
    expect(all).not.toMatch(/@/);
    expect(all).not.toMatch(/corp\.example|00000000-0000/);
    expect(m.rows.account[0]!.login).toBe('bo.real');
    expect(stripEmails('uses actions/checkout@v4 and pkg@1.2.3, thanks @ana')).toBe('uses actions/checkout@v4 and pkg@1.2.3, thanks @ana');
  });

  it('limpia y recorta los textos hostiles sin juntar dos distintos', () => {
    const m = build(hostilePeople(), true);
    consistent(m);
    const all = JSON.stringify(m.rows);
    expect(all).not.toContain('\\u0000');
    expect(all).not.toContain('@');
    for (const t of TABLE_NAMES) for (const r of m.rows[t]) for (const c of TABLES[t].columns) {
      const v = r[c.name];
      if (typeof v === 'string' && c.type in MAX_LENGTH) expect(Array.from(v).length, `${t}.${c.name}`).toBeLessThanOrEqual(MAX_LENGTH[c.type as 'id']);
    }
    expect(text('a'.repeat(400), 255)).not.toBe(text(`${'a'.repeat(399)}b`, 255));
  });

  it('descarta los registros sin una fecha válida y avisa', () => {
    const logs: string[] = [];
    const m = buildModel({ cfg: config(), assembled: [person('p', { commits: [commit('r', 'a'), { ...commit('r', 'b'), date: 'nunca' }] })], instance: 'i', commitMessages: false, now: NOW, log: (l) => logs.push(l) });
    expect(m.rows.commit).toHaveLength(1);
    expect(logs.join()).toContain('1 registros');
  });
});
