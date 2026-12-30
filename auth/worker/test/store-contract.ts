/** What every store of settings does, whatever keeps them. */
import { describe, expect, it } from 'vitest';
import type { SettingsFiles, SettingsStore } from '../src/store';

export const FIRST: SettingsFiles = { settings: '# Saved from the administration\ntitle: Team\n', rules: null };
const RULES = 'badges:\n  - { id: coffee }\n';

/** `make` gives a store that holds `first` and nothing else, or nothing at all with null. */
export function storeContract(name: string, make: (first: SettingsFiles | null) => Promise<SettingsStore>): void {
  describe(`${name}: a store of settings`, () => {
    const started = async () => {
      const store = await make(FIRST);
      return { store, first: (await store.read())! };
    };

    it('holds nothing before the first settings and accepts no write', async () => {
      const store = await make(null);
      expect(await store.read()).toBeNull();
      expect(await store.write('1.-', FIRST, 'Settings: title')).toBe('conflict');
      expect(await store.read()).toBeNull();
    });
    it('reads the first settings with a version', async () => {
      const { first } = await started();
      expect(first).toEqual({ ...FIRST, version: expect.stringMatching(/^[\w.-]+$/) });
    });
    it('saves over the version that was read, rules appearing and going', async () => {
      const { store, first } = await started();
      const next = { settings: 'title: “Niñas y niños” 🎉\n', rules: RULES };
      const saved = await store.write(first.version, next, 'Settings: title');
      expect(saved).toEqual({ ...next, version: expect.any(String) });
      expect(saved !== 'conflict' && saved.version).not.toBe(first.version);
      expect(await store.read()).toEqual(saved);
      if (saved === 'conflict') return;
      const without = await store.write(saved.version, { settings: next.settings, rules: null }, 'Settings: rules');
      expect(without).toMatchObject({ rules: null });
      expect(await store.read()).toMatchObject({ settings: next.settings, rules: null });
    });
    it('writes nothing over a version that is no longer the current one', async () => {
      const { store, first } = await started();
      const saved = await store.write(first.version, { settings: 'title: One\n', rules: null }, 'Settings: one');
      expect(await store.write(first.version, { settings: 'title: Two\n', rules: null }, 'Settings: two')).toBe('conflict');
      expect(await store.read()).toEqual(saved);
      expect((await store.history()).map((h) => h.message)).not.toContain('Settings: two');
    });
    it('lets only one of two writers of the same version through', async () => {
      const { store, first } = await started();
      const both = await Promise.all(['A', 'B'].map((t) => store.write(first.version, { settings: `title: ${t}\n`, rules: null }, `Settings: ${t}`)));
      expect(both.filter((r) => r === 'conflict')).toHaveLength(1);
      expect(await store.read()).toEqual(both.find((r) => r !== 'conflict'));
    });
    it('adds nothing when nothing changes', async () => {
      const { store, first } = await started();
      const before = await store.history();
      expect(await store.write(first.version, FIRST, 'Settings: nothing')).toEqual(first);
      expect(await store.history()).toEqual(before);
    });
    it('keeps the history, the newest first, and reads any revision of it', async () => {
      const { store, first } = await started();
      const long = { settings: `title: ${'é'.repeat(100_000)}\n`, rules: RULES };
      await store.write(first.version, long, 'Settings: a long one');
      const history = await store.history();
      expect(history[0]).toEqual({ id: expect.any(String), date: expect.stringMatching(/^\d{4}-\d\d-\d\dT/), message: 'Settings: a long one' });
      expect(await store.read(history[0]!.id)).toMatchObject(long);
      expect(await store.read(history[1]!.id)).toMatchObject(FIRST);
    });
    it('knows no revision it was not given', async () => {
      const { store } = await started();
      for (const id of ['0', '99', '../current', '..', 'revision.json', 'a'.repeat(40), '1 OR 1=1', '']) expect(await store.read(id), id).toBeNull();
    });
  });
}
