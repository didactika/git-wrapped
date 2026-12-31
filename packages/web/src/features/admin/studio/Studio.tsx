import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  DEFAULT_PACK,
  MAX_RULES_BYTES,
  mergeRulePack,
  type ArchetypeRule,
  type RulePack,
  byHandText,
  metricWords,
} from '@git-wrapped/core';
import {
  builtinArchetypes,
  builtinBadges,
  archetypeFromRule,
  badgeFromRule,
  blankArchetype,
  blankBadge,
  draftToCond,
  importRules,
  previewArchetype,
  previewBadge,
  imageOps,
  ruleOps,
  sameRule,
  withBuiltinNames,
  type ImportItem,
  type RuleDraft,
} from './rules';
import { condLang, freeId, slug } from './rule-help';
import type { Op } from '../shared/ops';
import { useApp } from '../../../app/ctx';
import { dicts } from '../../../app/i18n';
import { hrefs } from '../../../app/route';
import { Alert, Badge, Button, EmptyState, LinkButton, Segmented, Skeleton, Tabs } from '../../../ui/kit';
import { Icon } from '../../../ui/icons';
import { SearchBox } from '../../../ui/inputs';
import { Confirm, Menu, Modal } from '../../../ui/overlay';
import { Mark } from './Mark';
import { PageHead } from '../shared/parts';
import { cx } from '../../../utils/cx';
import { useAdmin, type PersonStats } from '../shared/state';
import { numberFmt } from '../shared/format';

type Origin = 'builtin' | 'custom' | 'override';
interface Entry {
  draft: RuleDraft;
  origin: Origin;
  pending: boolean;
}
interface Editing {
  draft: RuleDraft;
  isNew: boolean;
  builtin?: boolean;
  gallery?: boolean;
}

/** The editor, its templates and its catalogues are fetched the first time one of them is opened. */
function useEditor(open: boolean) {
  const [mod, setMod] = useState<typeof import('./Editor') | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (open && !mod) import('./Editor').then(setMod, () => setFailed(true));
  }, [open]);
  return { Editor: mod?.Editor ?? null, failed };
}

export function Studio({ sub }: { sub: string | null }) {
  const { t, locale, cfg } = useApp();
  const a = useAdmin();
  const nf = numberFmt(locale);
  const [tab, setTab] = useState<'badge' | 'archetype'>(sub?.includes('archetype') ? 'archetype' : 'badge');
  const [q, setQ] = useState('');
  const [origin, setOrigin] = useState<'all' | Origin>('all');
  const [people, setPeople] = useState<PersonStats[] | null>(null);
  const [del, setDel] = useState<Entry | null>(null);
  const [imp, setImp] = useState(false);
  useEffect(() => {
    let live = true;
    if (a.data.status === 'ready') void a.people().then((p) => live && setPeople(p));
    return () => {
      live = false;
    };
  }, [a.data.status, a.data.index]);
  const touched = useMemo(
    () => new Set(a.ops.filter((o) => o.file === 'rules').map((o) => `${o.key}:${(o as { id?: string }).id}`)),
    [a.ops],
  );
  const customBadges = useMemo(() => new Map(a.rulesFile.badges.map((r) => [String(r.id), r])), [a.rulesFile]);
  const customArch = useMemo(() => new Map(a.rulesFile.archetypes.map((r) => [String(r.id), r])), [a.rulesFile]);
  const badgeEntries: Entry[] = useMemo(() => {
    const built = new Set(builtinBadges().map((b) => b.id));
    return [
      ...builtinBadges().map((b): Entry => {
        const c = customBadges.get(b.id);
        return {
          draft: c ? badgeFromRule(c) : b,
          origin: c ? 'override' : 'builtin',
          pending: touched.has(`badges:${b.id}`),
        };
      }),
      ...[...customBadges.values()]
        .filter((r) => !built.has(String(r.id)))
        .map((r): Entry => ({ draft: badgeFromRule(r), origin: 'custom', pending: touched.has(`badges:${r.id}`) })),
    ];
  }, [customBadges, touched]);
  const archEntries: Entry[] = useMemo(() => {
    const built = new Set(builtinArchetypes().map((b) => b.id));
    return [
      ...builtinArchetypes().map((b): Entry => {
        const c = customArch.get(b.id);
        return {
          draft: c ? archetypeFromRule(c) : b,
          origin: c ? 'override' : 'builtin',
          pending: touched.has(`archetypes:${b.id}`),
        };
      }),
      ...[...customArch.values()]
        .filter((r) => !built.has(String(r.id)))
        .map((r): Entry => ({
          draft: archetypeFromRule(r),
          origin: 'custom',
          pending: touched.has(`archetypes:${r.id}`),
        })),
    ];
  }, [customArch, touched]);
  const entries = tab === 'badge' ? badgeEntries : archEntries;

  const images = a.rulesFile.images ?? {};

  const nameOf = (d: RuleDraft): string => {
    const own = d.name[locale] ?? d.name[locale.split('-')[0] as string] ?? d.name.en ?? Object.values(d.name)[0];
    if (own) return own;
    const key = `${d.kind}.${d.id}`;
    const tr = t(key);
    return tr !== key ? tr : d.id;
  };
  const lineOf = (d: RuleDraft): string =>
    d.kind === 'archetype'
      ? d.score.map((s) => metricWords(s.metric, condLang(locale)).name).join(' · ')
      : byHandText(draftToCond(d.when) ?? undefined, Array.isArray(d.extra?.people))[condLang(locale)];
  const shown = entries.filter(
    (e) =>
      (origin === 'all' || e.origin === origin) &&
      `${nameOf(e.draft)} ${e.draft.id}`.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const others = useMemo(
    () =>
      (mergeRulePack(DEFAULT_PACK, { archetypes: a.rulesFile.archetypes as never }) as RulePack)
        .archetypes as ArchetypeRule[],
    [a.rulesFile],
  );
  // Counted once per change of the rules or of the people: typing in the search does not count again.
  const winners = useMemo(
    () =>
      new Map(
        entries.map((e) => {
          const d = e.draft;
          if (!people) return [d.id, null] as const;
          if (d.kind === 'archetype')
            return [d.id, { n: previewArchetype(d, others, people).won.length, rarity: d.rarity }] as const;
          const p = previewBadge(d, people);
          return [d.id, { n: p.won.length, rarity: d.rarity === 'auto' ? p.rarity : d.rarity }] as const;
        }),
      ),
    [entries, people, others],
  );

  const editing = useMemo<Editing | null>(() => {
    if (!sub) return null;
    if (sub === 'new') return { draft: blankBadge(), isNew: true, gallery: true };
    if (sub === 'new-archetype') return { draft: blankArchetype(), isNew: true, gallery: true };
    const copy = sub.startsWith('copy:');
    const [k, ...rest] = (copy ? sub.slice(5) : sub).split(':');
    const id = rest.join(':');
    const list = k === 'archetype' ? archEntries : badgeEntries;
    const e = list.find((x) => x.draft.id === id);
    if (!e) return null;
    const d = e.origin === 'builtin' ? withBuiltinNames(e.draft, cfg.languages, dicts) : e.draft;
    if (!copy) return { draft: d, isNew: false, builtin: e.origin === 'builtin' };
    const name = Object.fromEntries(
      Object.entries(d.name).map(([l, v]) => [
        l,
        v.trim() ? (dicts[l] ?? dicts[l.split('-')[0]!] ?? dicts.en!)['adm.ed.copyName']!.replace('{name}', v) : v,
      ]),
    );
    return {
      draft: {
        ...d,
        name,
        id: freeId(slug(Object.values(name)[0] ?? `${id}-copy`), new Set(list.map((x) => x.draft.id))),
      } as RuleDraft,
      isNew: true,
    };
  }, [sub, badgeEntries, archEntries, cfg.languages]);
  const close = () => {
    location.hash = hrefs.admin('studio');
  };
  const { Editor, failed } = useEditor(!!editing);

  const ensureRules = () => {
    if (!a.config.rules)
      a.put({ k: 'set', file: 'config', key: 'rules', value: a.paths.rules.split('/').pop() ?? 'rules.yml' });
  };
  const save = (d: RuleDraft, ops: Op[]) => {
    // Saved as it was opened: nothing to write, and a rule of the product stays one.
    if (editing && !editing.isNew && sameRule(d, editing.draft)) return close();
    ensureRules();
    a.putMany(ops);
    a.notify(t('adm.studio.saved', { name: nameOf(d) }), a.undo);
    close();
  };
  const remove = (e: Entry) => {
    a.dropItem('rules', e.draft.kind === 'badge' ? 'badges' : 'archetypes', e.draft.id);
    setDel(null);
    a.notify(
      t(e.origin === 'override' ? 'adm.studio.restored' : 'adm.studio.deleted', { name: nameOf(e.draft) }),
      a.undo,
    );
  };
  const exportText =
    a.outputs.find((o) => o.file === 'rules')?.after ?? (a.files.rules?.state === 'ready' ? a.files.rules.text : null);
  const download = () => {
    const url = URL.createObjectURL(new Blob([exportText ?? ''], { type: 'text/yaml' }));
    const l = document.createElement('a');
    l.href = url;
    l.download = 'rules.yml';
    l.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  const existing = useMemo(
    () =>
      new Set(
        [...customBadges.keys()].map((k) => `badges:${k}`).concat([...customArch.keys()].map((k) => `archetypes:${k}`)),
      ),
    [customBadges, customArch],
  );
  const taken = (e: Editing) =>
    new Set(
      (e.draft.kind === 'badge' ? badgeEntries : archEntries)
        .map((x) => x.draft.id)
        .filter((id) => e.isNew || id !== e.draft.id),
    );

  return (
    <div class="adm-stack">
      <PageHead
        title={t('adm.nav.studio')}
        lede={t('adm.studio.lede')}
        actions={
          <>
            <Menu
              label={t('adm.studio.more')}
              icon="more"
              variant="outline"
              items={[
                { id: 'imp', label: t('adm.studio.import'), icon: 'upload', onSelect: () => setImp(true) },
                {
                  id: 'exp',
                  label: t('adm.studio.export'),
                  icon: 'download',
                  onSelect: download,
                  disabled: !exportText,
                },
              ]}
            />
            <LinkButton
              variant="primary"
              icon="plus"
              href={hrefs.admin('studio', tab === 'badge' ? 'new' : 'new-archetype')}
            >
              {tab === 'badge' ? t('adm.studio.newBadge') : t('adm.studio.newArch')}
            </LinkButton>
          </>
        }
      />
      {a.files.rules?.state === 'unavailable' && (
        <Alert tone="info" title={t('adm.studio.unreadTitle')}>
          {t('adm.studio.unread')}
        </Alert>
      )}
      {failed && (
        <Alert tone="danger" title={t('adm.ed.loadFailed')}>
          {t('adm.ed.loadFailedText')}
        </Alert>
      )}
      <Tabs
        label={t('adm.nav.studio')}
        idPrefix="stu"
        value={tab}
        onSelect={setTab}
        items={[
          { id: 'badge', label: t('adm.studio.badges', { n: badgeEntries.length }), icon: 'award' },
          { id: 'archetype', label: t('adm.studio.archetypes', { n: archEntries.length }), icon: 'sparkle' },
        ]}
      />
      <div role="tabpanel" id="stu-panel" aria-labelledby={`stu-tab-${tab}`} class="adm-stack">
        <div class="toolbar adm-toolbar">
          <SearchBox label={t('adm.studio.search')} value={q} onInput={setQ} clearLabel={t('ui.clear')} />
          <Segmented
            label={t('adm.studio.origin')}
            value={origin}
            onChange={setOrigin}
            options={[
              { value: 'all', label: t('adm.filter.all') },
              { value: 'builtin', label: t('adm.studio.builtin') },
              { value: 'custom', label: t('adm.studio.custom') },
            ]}
          />
        </div>
        {people === null && a.data.status === 'loading' ? (
          <Skeleton lines={6} />
        ) : shown.length === 0 ? (
          <EmptyState
            icon="award"
            title={t('dash.none.title')}
            actions={
              <Button
                variant="outline"
                onClick={() => {
                  setQ('');
                  setOrigin('all');
                }}
              >
                {t('ui.reset')}
              </Button>
            }
          >
            {t('dash.none.text')}
          </EmptyState>
        ) : (
          <ul class="gallery">
            {shown.map((e) => {
              const d = e.draft;
              const w = winners.get(d.id) ?? null;
              const name = nameOf(d);
              const href = hrefs.admin('studio', `${d.kind}:${d.id}`);
              const rar = w?.rarity ?? (d.rarity === 'auto' ? 1 : d.rarity);
              return (
                <li key={`${d.kind}:${d.id}`} class={cx('rule', e.pending && 'is-pending')}>
                  <a class="rule-main" href={href} aria-label={t('adm.studio.editRule', { name })}>
                    <Mark d={{ ...d, rarity: rar } as RuleDraft} images={images} />
                    <span class="rule-text">
                      <b title={name}>{name}</b>
                      <small class="muted" title={lineOf(d)}>
                        {lineOf(d)}
                      </small>
                    </span>
                  </a>
                  <div class="rule-foot">
                    <span class="cell-badges">
                      <Badge
                        tone={e.origin === 'custom' ? 'primary' : e.origin === 'override' ? 'warning' : 'secondary'}
                      >
                        {t(`adm.studio.o.${e.origin}`)}
                      </Badge>
                      {d.kind === 'badge' && d.secret && <Badge>{t('adm.studio.secret')}</Badge>}
                      {e.pending && <Badge tone="warning">{t('adm.people.changed')}</Badge>}
                    </span>
                    <span class="muted small rule-count" title={t('adm.studio.winsTitle')}>
                      {w === null
                        ? ''
                        : t('adm.studio.wins', { n: nf.format(w.n), total: nf.format(people?.length ?? 0) })}
                    </span>
                    <span class="rule-acts">
                      <a
                        class="btn btn-link btn-round btn-sm"
                        href={hrefs.admin('studio', `copy:${d.kind}:${d.id}`)}
                        aria-label={t('adm.studio.duplicate', { name })}
                        title={t('adm.studio.duplicate', { name })}
                      >
                        <Icon name="copy" size={16} />
                      </a>
                      <a
                        class="btn btn-link btn-round btn-sm"
                        href={href}
                        aria-label={t('adm.studio.editRule', { name })}
                        title={t('adm.studio.editRule', { name })}
                      >
                        <Icon name="edit" size={16} />
                      </a>
                      {e.origin !== 'builtin' && (
                        <Button
                          round
                          size="sm"
                          variant="link"
                          icon={e.origin === 'override' ? 'refresh' : 'trash'}
                          label={t(e.origin === 'override' ? 'adm.studio.restore' : 'adm.studio.delete', { name })}
                          onClick={() => setDel(e)}
                        />
                      )}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p class="muted small">{t('adm.studio.note', { path: a.paths.rules })}</p>
      </div>
      {editing && Editor && (
        <Editor
          key={sub!}
          initial={editing.draft}
          isNew={editing.isNew}
          gallery={!!editing.gallery}
          builtin={!!editing.builtin}
          people={people}
          taken={taken(editing)}
          images={images}
          others={others}
          years={
            a.data.years?.length ? a.data.years.map((y) => y.year).sort((x, y) => x - y) : [new Date().getFullYear()]
          }
          designs={{ ...a.data.designs, ...cfg.designs }}
          onClose={close}
          onSave={save}
        />
      )}
      {sub && !editing && !sub.startsWith('new') && (
        <Alert
          tone="warning"
          title={t('adm.studio.gone')}
          actions={
            <Button size="sm" variant="outline" onClick={close}>
              {t('ui.close')}
            </Button>
          }
        >
          {t('adm.studio.goneText')}
        </Alert>
      )}
      {del && (
        <Confirm
          danger={del.origin !== 'override'}
          title={t(del.origin === 'override' ? 'adm.studio.restoreTitle' : 'adm.studio.deleteTitle')}
          confirm={t(del.origin === 'override' ? 'adm.studio.restore2' : 'adm.studio.delete2')}
          cancel={t('adm.cancel')}
          onCancel={() => setDel(null)}
          onConfirm={() => remove(del)}
        >
          <p>
            {t(del.origin === 'override' ? 'adm.studio.restoreText' : 'adm.studio.deleteText', {
              name: nameOf(del.draft),
            })}
          </p>
        </Confirm>
      )}
      {imp && (
        <ImportDialog
          existing={existing}
          onClose={() => setImp(false)}
          onDone={(items) => {
            ensureRules();
            a.putMany(
              items.flatMap((i) => [...(i.image ? [imageOps(i.image.id, i.image.data)] : []), ruleOps(i.draft)]),
            );
            a.notify(t('adm.studio.imported', { n: items.length }), a.undo);
            setImp(false);
          }}
        />
      )}
    </div>
  );
}

function ImportDialog({
  existing,
  onClose,
  onDone,
}: {
  existing: Set<string>;
  onClose: () => void;
  onDone: (items: ImportItem[]) => void;
}) {
  const { t } = useApp();
  const [text, setText] = useState('');
  const [fileErr, setFileErr] = useState(false);
  const res = useMemo(() => (text.trim() ? importRules(text, existing) : null), [text, existing]);
  const items = res?.ok ? res.items : [];
  const good = items.filter((i) => Object.keys(i.problems).length === 0);
  const read = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_RULES_BYTES) {
      setFileErr(true);
      return;
    }
    setFileErr(false);
    setText(await f.text());
  };
  return (
    <Modal
      size="lg"
      title={t('adm.studio.import')}
      lede={t('adm.studio.importLede')}
      icon="upload"
      closeLabel={t('ui.close')}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('adm.cancel')}
          </Button>
          <Button variant="primary" icon="check" disabled={!good.length} onClick={() => onDone(good)}>
            {t('adm.studio.importConfirm', { n: good.length })}
          </Button>
        </>
      }
    >
      <div class="adm-stack">
        <label class="btn btn-outline file-btn">
          <Icon name="upload" />
          {t('adm.studio.chooseFile')}
          <input
            type="file"
            accept=".yml,.yaml,.json,text/yaml,application/json"
            class="sr"
            onChange={(e) => void read((e.target as HTMLInputElement).files?.[0])}
          />
        </label>
        {fileErr && (
          <p class="form-error">
            <Icon name="alert" size={14} />
            {t('adm.studio.fileBig')}
          </p>
        )}
        <div class="field">
          <label class="form-label" for="imp-text">
            {t('adm.studio.pasteYaml')}
          </label>
          <textarea
            id="imp-text"
            class="form-control mono-area"
            rows={8}
            value={text}
            spellcheck={false}
            onInput={(e) => setText((e.target as HTMLTextAreaElement).value)}
            placeholder={
              'badges:\n  - id: night-shift\n    icon: moon\n    rarity: 1\n    when: { metric: nightPct, gte: 40 }'
            }
          />
        </div>
        {res && !res.ok && (
          <Alert tone="danger" title={t('adm.studio.importBad')}>
            {t('adm.studio.importBadText')}
          </Alert>
        )}
        {res?.ok && !items.length && <Alert tone="info">{t('adm.studio.importNone')}</Alert>}
        {items.length > 0 && (
          <ul class="listing compact">
            {items.map((i) => {
              const bad = Object.keys(i.problems).length > 0;
              return (
                <li key={`${i.kind}:${i.draft.id}`}>
                  <Icon name={bad ? 'alert' : 'check'} size={16} />
                  <span class="grow">
                    <b>{i.draft.id || '–'}</b>{' '}
                    <span class="muted">{t(i.kind === 'badge' ? 'adm.studio.kindBadge' : 'adm.studio.kindArch')}</span>
                  </span>
                  {bad ? (
                    <Badge tone="danger">
                      {t('adm.studio.importProblem', {
                        what: Object.keys(i.problems)
                          .map((k) => t(`adm.rule.err.${k}`))
                          .join(' · '),
                      })}
                    </Badge>
                  ) : (
                    <Badge tone={i.exists ? 'warning' : 'success'}>
                      {t(i.exists ? 'adm.studio.willReplace' : 'adm.studio.willAdd')}
                    </Badge>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
}
