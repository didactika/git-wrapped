import { describe, expect, it } from 'vitest';
import { mergeConfig } from '../../../src/features/admin/shared/configpr';
import {
  addOp,
  applyOps,
  canRedo,
  canUndo,
  commit,
  diffStats,
  discard,
  emptyHistory,
  isOp,
  lineDiff,
  loadDraft,
  redo,
  removeOp,
  result,
  saveDraft,
  undo,
  validateConfig,
  type Op,
} from '../../../src/features/admin/shared/ops';

const FILE =
  '# my site\ntitle: Team\nperiod:\n  mode: calendar-year\npeople: []\nexclude: [bot-1]\nadmins:\n  - ana # owner\n';

describe('a configuration written by hand', () => {
  const HAND = [
    '# Configuration of an instance.',
    'title: Team Wrapped',
    'encrypt: true',
    'languages: [es, en]',
    '',
    '# Administration.',
    'admins: [ana-dev, gitlab.example.com/ana]',
    'sources:',
    '  - type: github',
    '    org: acme',
    '    repos: { include: ["*"], exclude: [], archived: false, forks: false }',
    '  - type: gitlab',
    '    host: gitlab.example.com',
    '    groups: [first-group, second-group]',
    '    # Complete copies of a long history: reading them takes hours.',
    '    repos: { include: ["*"], exclude: ["monolith", "monolith-base", "monolith-lms"], archived: false, forks: false }',
    'auth:',
    '  providers: [{ type: github, client_id: Iv1.0123456789abcdef, proxy: "https://wrapped-auth.example.workers.dev", key_proxy: "https://wrapped-auth.example.workers.dev" }]',
    'people:',
    '  - id: ana',
    '    name: Ana Dev',
    '    accounts:',
    '      - { platform: github, login: ana-dev }',
    '    aliases: ["Ana Dev", "ana-dev", "ana.dev", "Ana Development Account", "ana.dev.old", "another alias of the same person", "one more"]',
    '',
  ].join('\n');

  it('changes only the line of the key that changes', () => {
    const out = applyOps(HAND, [{ k: 'set', file: 'config', key: 'title', value: 'Other title' }], 'config');
    expect(out).toBe(HAND.replace('title: Team Wrapped', 'title: Other title'));
    expect(diffStats(lineDiff(HAND, out))).toEqual({ added: 1, removed: 1 });
  });

  it('the pull request of a single page does not fold the other lines either', () => {
    expect(mergeConfig(HAND, { title: 'Other title' })).toBe(HAND.replace('title: Team Wrapped', 'title: Other title'));
  });
});

describe('draft operations', () => {
  it('keeps comments and the rest of the file when it sets, adds and removes', () => {
    const ops: Op[] = [
      { k: 'set', file: 'config', key: 'period', value: { mode: 'custom', start: '09-01', months: 12 } },
      { k: 'add', file: 'config', key: 'exclude', value: 'dependabot' },
      { k: 'del', file: 'config', key: 'exclude', value: 'BOT-1' },
      { k: 'add', file: 'config', key: 'admins', value: 'bob' },
      {
        k: 'upsert',
        file: 'config',
        key: 'people',
        id: 'ana',
        value: { id: 'ana', name: 'Ana', accounts: [{ platform: 'github', login: 'ana' }] },
      },
    ];
    const out = applyOps(FILE, ops, 'config');
    expect(out).toContain('# my site');
    expect(out).toContain('# owner');
    expect(out).toContain('title: Team');
    expect(out).toContain('mode: custom');
    expect(out).toContain('dependabot');
    expect(out).not.toContain('bot-1');
    expect(out).toContain('- bob');
    expect(out).toContain('id: ana');
    expect(validateConfig(out)).toEqual([]);
  });
  it('leaves the lines it does not change exactly as they were written', () => {
    const lines = ['languages: [es, en]', 'sources:', '  - { type: github, org: a }', 'title: T', ''];
    const out = applyOps(lines.join('\n'), [{ k: 'set', file: 'config', key: 'title', value: 'U' }], 'config');
    expect(out).toBe(lines.join('\n').replace('title: T', 'title: U'));
  });
  it('updates an item field by field, replaces it when asked, and removes it', () => {
    const base =
      'badges:\n  - id: a\n    icon: star\n    rarity: 1\n    when: { metric: commits, gte: 1 }\n  - id: b\n    icon: sun\n    rarity: 0\n    when: { metric: streak, gte: 3 }\n';
    expect(
      applyOps(base, [{ k: 'upsert', file: 'rules', key: 'badges', id: 'a', value: { rarity: 2 } }], 'rules'),
    ).toMatch(/id: a\n    icon: star\n    rarity: 2/);
    const repl = applyOps(
      base,
      [{ k: 'upsert', file: 'rules', key: 'badges', id: 'a', value: { id: 'a', icon: 'moon' }, replace: true }],
      'rules',
    );
    expect(repl).toContain('icon: moon');
    expect(repl).not.toContain('icon: star');
    expect(repl).toContain('id: b');
    const gone = applyOps(base, [{ k: 'drop', file: 'rules', key: 'badges', id: 'a' }], 'rules');
    expect(gone).not.toContain('id: a');
    expect(gone).toContain('id: b');
  });
  it('creates a missing file and a missing list, and refuses a file that is not a mapping', () => {
    expect(applyOps(null, [{ k: 'add', file: 'config', key: 'exclude', value: 'x' }], 'config')).toBe(
      'exclude:\n  - x\n',
    );
    expect(
      applyOps('', [{ k: 'upsert', file: 'rules', key: 'badges', id: 'n', value: { id: 'n' } }], 'rules'),
    ).toContain('id: n');
    expect(() => applyOps('- a\n- b\n', [{ k: 'set', file: 'config', key: 'title', value: 'x' }], 'config')).toThrow();
    expect(() => applyOps('a: [', [], 'config')).toThrow();
  });
  it('only applies the operations of its own file', () => {
    const ops: Op[] = [{ k: 'set', file: 'rules', key: 'x', value: 1 }];
    expect(applyOps('title: a\n', ops, 'config')).toBe('title: a\n');
    expect(Object.keys(result({ config: 'title: a\n' }, ops))).toEqual(['rules']);
  });
  it('merges and cancels operations of the same thing', () => {
    let ops: Op[] = [];
    ops = addOp(ops, { k: 'set', file: 'config', key: 'period', value: { mode: 'quarter' } });
    ops = addOp(ops, { k: 'set', file: 'config', key: 'period', value: { mode: 'half-year' } });
    expect(ops).toHaveLength(1);
    expect((ops[0] as { value: { mode: string } }).value.mode).toBe('half-year');
    ops = addOp(ops, { k: 'add', file: 'config', key: 'exclude', value: 'Zed' });
    ops = addOp(ops, { k: 'del', file: 'config', key: 'exclude', value: 'zed' });
    expect(ops).toHaveLength(1);
    ops = addOp(ops, { k: 'upsert', file: 'config', key: 'people', id: 'a', value: { id: 'a', name: 'A' } });
    ops = addOp(ops, { k: 'upsert', file: 'config', key: 'people', id: 'a', value: { aliases: ['x'] } });
    expect(ops).toHaveLength(2);
    expect((ops[1] as { value: Record<string, unknown> }).value).toEqual({ id: 'a', name: 'A', aliases: ['x'] });
    ops = addOp(ops, { k: 'drop', file: 'config', key: 'people', id: 'a' });
    expect(ops.map((o) => o.k)).toEqual(['set', 'drop']);
    expect(removeOp(ops, 0)).toHaveLength(1);
  });
  it('edits a list that is being replaced as a whole inside that same replacement', () => {
    const ops = addOp([{ k: 'set', file: 'config', key: 'people', value: [{ id: 'a', name: 'A' }] }], {
      k: 'upsert',
      file: 'config',
      key: 'people',
      id: 'a',
      value: { name: 'B' },
    });
    expect(ops).toEqual([{ k: 'set', file: 'config', key: 'people', value: [{ id: 'a', name: 'B' }] }]);
  });
});

describe('validation with the schema of the command line', () => {
  it('accepts a good file and names the field of a bad one', () => {
    expect(validateConfig('title: x\nperiod: { mode: calendar-year }\n')).toEqual([]);
    const bad = validateConfig('period: { mode: nonsense }\nvisibility: maybe\n');
    expect(bad.map((i) => i.path).sort()).toEqual(['period.mode', 'visibility']);
    expect(validateConfig('a: [')[0]?.path).toBe('');
    expect(validateConfig('people:\n  - { id: "../x", name: A, accounts: [] }\n').length).toBeGreaterThan(0);
  });
});

describe('readable diff', () => {
  it('marks added and removed lines and folds the rest', () => {
    const a = Array.from({ length: 30 }, (_, i) => `k${i}: ${i}`).join('\n') + '\n';
    const b = a.replace('k15: 15', 'k15: 99').replace('k29: 29', 'k29: 29\nextra: 1');
    const d = lineDiff(a, b);
    expect(diffStats(d)).toEqual({ added: 2, removed: 1 });
    expect(d.some((l) => l.t === '…')).toBe(true);
    expect(d.filter((l) => l.t === '+').map((l) => l.text)).toEqual(['k15: 99', 'extra: 1']);
  });
  it('shows a new file as additions and an identical one as nothing', () => {
    expect(lineDiff('', 'a: 1\nb: 2\n').map((l) => l.t)).toEqual(['+', '+']);
    expect(lineDiff('a: 1\n', 'a: 1\n')).toEqual([]);
  });
});

describe('undo and redo of the draft', () => {
  const op = (v: string): Op => ({ k: 'set', file: 'config', key: 'title', value: v });
  it('steps back and forth, and a new change drops what could be redone', () => {
    let h = emptyHistory();
    h = commit(h, [op('a')], { now: 0 });
    h = commit(h, [op('a'), { k: 'add', file: 'config', key: 'exclude', value: 'x' }], { now: 10_000 });
    expect(canUndo(h)).toBe(true);
    expect(h.present).toHaveLength(2);
    h = undo(h);
    expect(h.present).toHaveLength(1);
    expect(canRedo(h)).toBe(true);
    h = redo(h);
    expect(h.present).toHaveLength(2);
    h = undo(undo(h));
    expect(h.present).toEqual([]);
    expect(canUndo(h)).toBe(false);
    h = commit(h, [op('z')], { now: 20_000 });
    expect(canRedo(h)).toBe(false);
  });
  it('groups the typing of one field in one step and ignores a change that changes nothing', () => {
    let h = emptyHistory();
    for (const [i, v] of ['T', 'Te', 'Tea', 'Team'].entries())
      h = commit(h, [op(v)], { coalesce: 'title', now: i * 200 });
    expect(h.past).toHaveLength(1);
    expect(undo(h).present).toEqual([]);
    const same = commit(h, [op('Team')], { now: 5000 });
    expect(same).toBe(h);
    const later = commit(h, [op('Teams')], { coalesce: 'title', now: 9_000 });
    expect(later.past).toHaveLength(2);
  });
  it('discards everything but can bring it back', () => {
    let h = commit(emptyHistory(), [op('a')], { now: 0 });
    h = discard(h);
    expect(h.present).toEqual([]);
    expect(undo(h).present).toHaveLength(1);
  });
});

describe('keeping the draft', () => {
  it('stores it and reads it back, dropping anything that is not an operation', () => {
    const mem = new Map<string, string>();
    const store = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    };
    const ops: Op[] = [{ k: 'add', file: 'config', key: 'exclude', value: 'x' }];
    saveDraft(store, 'd', ops);
    expect(loadDraft(store, 'd')).toEqual(ops);
    mem.set('d', JSON.stringify([...ops, { k: 'set', file: 'other', key: 'a', value: 1 }, { k: 'rm -rf' }, 5, null]));
    expect(loadDraft(store, 'd')).toEqual(ops);
    saveDraft(store, 'd', []);
    expect(mem.has('d')).toBe(false);
    mem.set('d', '{not json');
    expect(loadDraft(store, 'd')).toEqual([]);
    expect(isOp({ k: 'set', file: 'config', key: '__proto__ x', value: 1 })).toBe(false);
  });
});
