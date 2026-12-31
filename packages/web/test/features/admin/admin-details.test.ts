import { describe, expect, it } from 'vitest';
import { excludeOps, loginsOf } from '../../../src/features/admin/people/people';
import {
  builtinArchetypes,
  builtinBadges,
  sameRule,
  validateRule,
  withBuiltinNames,
} from '../../../src/features/admin/studio/rules';
import { dicts } from '../../../src/app/i18n';
import { shiftInside } from '../../../src/ui/inside';

describe('floating lists', () => {
  it('move only when an edge would cut them', () => {
    expect(shiftInside(100, 300, 360)).toBe(0);
    expect(shiftInside(-150, 60, 360)).toBe(158);
    expect(shiftInside(300, 500, 360)).toBe(-148);
    // Wider than the screen: its start is what shows.
    expect(shiftInside(20, 420, 360)).toBe(-12);
  });
});

describe('rules of the product in the editor', () => {
  it('open with their names in every language of the site, and are valid as they are', () => {
    for (const rule of [...builtinBadges(), ...builtinArchetypes()]) {
      const open = withBuiltinNames(rule, ['es', 'en'], dicts);
      expect(open.name.es, rule.id).toBeTruthy();
      expect(open.name.en, rule.id).toBeTruthy();
      expect(validateRule(open), rule.id).toEqual({});
      expect(sameRule(open, withBuiltinNames(rule, ['es', 'en'], dicts))).toBe(true);
    }
  });
  it('keep a name of their own, and tell a change apart', () => {
    const rule = builtinBadges()[0]!;
    const open = withBuiltinNames({ ...rule, name: { en: 'Mine' } }, ['es', 'en'], dicts);
    expect(open.name.en).toBe('Mine');
    expect(sameRule(open, { ...open, name: { ...open.name, en: 'Other' } })).toBe(false);
  });
});

describe('leaving a person out', () => {
  // The site publishes only the part before «@» of an address.
  const eva = { id: 'org-1', login: 'eva', accounts: [{ platform: 'azure-devops', login: 'eva' }] };
  const written = [{ id: 'org-1', accounts: [{ platform: 'azure-devops', login: 'eva@contoso.com' }] }];
  it('writes the account as the file has it', () => {
    expect(excludeOps(eva, written)).toEqual([{ k: 'add', file: 'config', key: 'exclude', value: 'eva@contoso.com' }]);
    expect(excludeOps(eva)).toEqual([{ k: 'add', file: 'config', key: 'exclude', value: 'eva' }]);
  });
  it('knows both names, to mark the person and to bring them back', () => {
    expect(loginsOf(eva, written)).toEqual(['eva@contoso.com', 'eva']);
  });
});
