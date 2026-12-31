import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { stringify } from 'yaml';
import { DEFAULT_PACK, getMetric, mergeRulePack, type ArchetypeRule, type RulePack } from '@git-wrapped/core';
import { BADGE_ICONS, CMP_OPS, CMP_SIGN, COLORS, EMBLEMS, builtinArchetypes, builtinBadges, metricIds, TRIVIA, archetypeFromRule, badgeFromRule, blankArchetype, blankBadge, draftToCond, importRules, previewArchetype, previewBadge, imageOps, ruleDropOps, ruleOps, sameRule, toRule, validateRule, withBuiltinNames, type ArchetypeDraft, type BadgeDraft, type CmpOp, type CondDraft, type ImportItem, type Leaf, type RuleDraft } from '../../admin/rules';
import { useApp } from '../../ctx';
import { dicts } from '../../i18n';
import { hrefs } from '../../route';
import { IC } from '../../story/util';
import { MAX_RULES_BYTES } from '@git-wrapped/core';
import { Alert, Badge, Button, Card, EmptyState, LinkButton, Segmented, Skeleton, Switch, Tabs } from '../../ui/kit';
import { BadgeIcon, Icon } from '../../ui/icons';
import { SearchBox, SelectField, TextField } from '../../ui/inputs';
import { Confirm, Menu, Modal } from '../../ui/overlay';
import { PageHead, cx } from './parts';
import { useAdmin, type PersonStats } from './state';
import { numberFmt } from './format';

type Origin = 'builtin' | 'custom' | 'override';
interface Entry { draft: RuleDraft; origin: Origin; pending: boolean }
/** The shapes of an icon of the rules; a name that is not an icon of the story (even an inherited one) draws nothing. */
const shapesOf = (icon: string): string => (Object.hasOwn(IC, icon) ? (IC[icon] as string) : '');
const colorVar = (c: string): string => `var(--${(COLORS as readonly string[]).includes(c) ? c : 'blue'})`;
const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

export function Studio({ sub }: { sub: string | null }) {
  const { t, locale, cfg } = useApp(); const a = useAdmin(); const nf = numberFmt(locale);
  const [tab, setTab] = useState<'badge' | 'archetype'>(sub === 'new-archetype' || sub?.startsWith('archetype:') ? 'archetype' : 'badge');
  const [q, setQ] = useState(''); const [origin, setOrigin] = useState<'all' | Origin>('all');
  const [people, setPeople] = useState<PersonStats[] | null>(null);
  const [del, setDel] = useState<Entry | null>(null); const [imp, setImp] = useState(false);
  useEffect(() => { let live = true; if (a.data.status === 'ready') void a.people().then((p) => live && setPeople(p)); return () => { live = false; }; }, [a.data.status, a.data.index]);

  const touched = useMemo(() => new Set(a.ops.filter((o) => o.file === 'rules').map((o) => `${o.key}:${(o as { id?: string }).id}`)), [a.ops]);
  const customBadges = useMemo(() => new Map(a.rulesFile.badges.map((r) => [String(r.id), r])), [a.rulesFile]);
  const customArch = useMemo(() => new Map(a.rulesFile.archetypes.map((r) => [String(r.id), r])), [a.rulesFile]);
  const badgeEntries: Entry[] = useMemo(() => {
    const built = new Set(builtinBadges().map((b) => b.id));
    return [
      ...builtinBadges().map((b): Entry => { const c = customBadges.get(b.id); return { draft: c ? badgeFromRule(c) : b, origin: c ? 'override' : 'builtin', pending: touched.has(`badges:${b.id}`) }; }),
      ...[...customBadges.values()].filter((r) => !built.has(String(r.id))).map((r): Entry => ({ draft: badgeFromRule(r), origin: 'custom', pending: touched.has(`badges:${r.id}`) })),
    ];
  }, [customBadges, touched]);
  const archEntries: Entry[] = useMemo(() => {
    const built = new Set(builtinArchetypes().map((b) => b.id));
    return [
      ...builtinArchetypes().map((b): Entry => { const c = customArch.get(b.id); return { draft: c ? archetypeFromRule(c) : b, origin: c ? 'override' : 'builtin', pending: touched.has(`archetypes:${b.id}`) }; }),
      ...[...customArch.values()].filter((r) => !built.has(String(r.id))).map((r): Entry => ({ draft: archetypeFromRule(r), origin: 'custom', pending: touched.has(`archetypes:${r.id}`) })),
    ];
  }, [customArch, touched]);
  const entries = tab === 'badge' ? badgeEntries : archEntries;

  const nameOf = (d: RuleDraft, builtin: boolean): string => {
    const own = d.name[locale] ?? d.name[locale.split('-')[0] as string] ?? d.name.en ?? Object.values(d.name)[0];
    if (own) return own;
    const key = `${d.kind === 'badge' ? 'badge' : 'archetype'}.${d.id}`; const tr = t(key);
    return tr !== key ? tr : builtin ? d.id : d.id;
  };
  const shown = entries.filter((e) => (origin === 'all' || e.origin === origin) && `${nameOf(e.draft, e.origin === 'builtin')} ${e.draft.id}`.toLowerCase().includes(q.trim().toLowerCase()));
  const packFor = (extra?: ArchetypeDraft): RulePack => ({ ...mergeRulePack(DEFAULT_PACK, { archetypes: a.rulesFile.archetypes as never }), badges: [] , modifiers: [], ...(extra ? {} : {}) });
  const winners = (d: RuleDraft) => (people && d.kind === 'badge' ? previewBadge(d, people).won.length : people && d.kind === 'archetype' ? previewArchetype(d, packFor().archetypes as ArchetypeRule[], people).won.length : null);

  const editing = useMemo<{ draft: RuleDraft; isNew: boolean; builtin?: boolean } | null>(() => {
    if (!sub) return null;
    if (sub === 'new') return { draft: blankBadge(), isNew: true };
    if (sub === 'new-archetype') return { draft: blankArchetype(), isNew: true };
    const [k, ...rest] = sub.split(':'); const id = rest.join(':');
    const e = (k === 'archetype' ? archEntries : badgeEntries).find((x) => x.draft.id === id);
    return e ? { draft: e.origin === 'builtin' ? withBuiltinNames(e.draft, cfg.languages, dicts) : e.draft, isNew: false, builtin: e.origin === 'builtin' } : null;
  }, [sub, badgeEntries, archEntries, cfg.languages]);
  const close = () => { location.hash = hrefs.admin('studio'); };

  const ensureRules = () => { if (!a.config.rules) a.put({ k: 'set', file: 'config', key: 'rules', value: a.paths.rules.split('/').pop() ?? 'rules.yml' }); };
  const save = (d: RuleDraft) => {
    // Saved as it was opened: nothing to write, and a rule of the product stays one.
    if (editing && !editing.isNew && sameRule(d, editing.draft)) return close();
    ensureRules(); a.put(ruleOps(d)); a.notify(t('adm.studio.saved', { name: nameOf(d, false) }), a.undo); close(); };
  const remove = (e: Entry) => { a.dropItem('rules', e.draft.kind === 'badge' ? 'badges' : 'archetypes', e.draft.id); setDel(null); a.notify(t(e.origin === 'override' ? 'adm.studio.restored' : 'adm.studio.deleted', { name: nameOf(e.draft, false) }), a.undo); };
  const exportText = a.outputs.find((o) => o.file === 'rules')?.after ?? (a.files.rules?.state === 'ready' ? a.files.rules.text : null);
  const download = () => { const url = URL.createObjectURL(new Blob([exportText ?? ''], { type: 'text/yaml' })); const l = document.createElement('a'); l.href = url; l.download = 'rules.yml'; l.click(); setTimeout(() => URL.revokeObjectURL(url), 4000); };
  const existing = useMemo(() => new Set([...customBadges.keys()].map((k) => `badges:${k}`).concat([...customArch.keys()].map((k) => `archetypes:${k}`))), [customBadges, customArch]);

  return (
    <div class="adm-stack">
      <PageHead title={t('adm.nav.studio')} lede={t('adm.studio.lede')}
        actions={<>
          <Menu label={t('adm.studio.more')} icon="more" variant="outline" items={[{ id: 'imp', label: t('adm.studio.import'), icon: 'upload', onSelect: () => setImp(true) }, { id: 'exp', label: t('adm.studio.export'), icon: 'download', onSelect: download, disabled: !exportText }]} />
          <LinkButton variant="primary" icon="plus" href={hrefs.admin('studio', tab === 'badge' ? 'new' : 'new-archetype')}>{tab === 'badge' ? t('adm.studio.newBadge') : t('adm.studio.newArch')}</LinkButton>
        </>} />
      {a.files.rules?.state === 'unavailable' && <Alert tone="info" title={t('adm.studio.unreadTitle')}>{t('adm.studio.unread')}</Alert>}
      <Tabs label={t('adm.nav.studio')} idPrefix="stu" value={tab} onSelect={setTab} items={[{ id: 'badge', label: t('adm.studio.badges', { n: badgeEntries.length }), icon: 'award' }, { id: 'archetype', label: t('adm.studio.archetypes', { n: archEntries.length }), icon: 'sparkle' }]} />
      <div role="tabpanel" id="stu-panel" aria-labelledby={`stu-tab-${tab}`} class="adm-stack">
        <div class="toolbar adm-toolbar">
          <SearchBox label={t('adm.studio.search')} value={q} onInput={setQ} clearLabel={t('ui.clear')} />
          <Segmented label={t('adm.studio.origin')} value={origin} onChange={setOrigin} options={[{ value: 'all', label: t('adm.filter.all') }, { value: 'builtin', label: t('adm.studio.builtin') }, { value: 'custom', label: t('adm.studio.custom') }]} />
        </div>
        {people === null && a.data.status === 'loading' ? <Skeleton lines={6} /> : shown.length === 0 ? (
          <EmptyState icon="award" title={t('dash.none.title')} actions={<Button variant="outline" onClick={() => { setQ(''); setOrigin('all'); }}>{t('ui.reset')}</Button>}>{t('dash.none.text')}</EmptyState>
        ) : (
          <ul class="gallery">
            {shown.map((e) => {
              const d = e.draft; const n = winners(d); const rar = d.kind === 'badge' && d.rarity !== 'auto' ? d.rarity : d.kind === 'archetype' ? d.rarity : (people && d.kind === 'badge' ? previewBadge(d, people).rarity : 1);
              return (
                <li key={`${d.kind}:${d.id}`} class={cx('rule', e.pending && 'is-pending')}>
                  <a class="rule-main" href={hrefs.admin('studio', `${d.kind}:${d.id}`)} aria-label={t('adm.studio.editRule', { name: nameOf(d, e.origin === 'builtin') })}>
                    <span class={`hex rarity-${rar}`} aria-hidden="true">{d.kind === 'badge' ? <BadgeIcon shapes={shapesOf(d.icon)} /> : <span class="emblem-dot" style={{ background: colorVar(d.color) }} />}</span>
                    <span class="rule-text"><b>{nameOf(d, e.origin === 'builtin')}</b><small class="muted">{d.kind === 'badge' ? describe(t, d.when) : d.score.map((s) => metricName(t, s.metric)).join(' · ')}</small></span>
                  </a>
                  <div class="rule-foot">
                    <span class="cell-badges">
                      <Badge tone={e.origin === 'custom' ? 'primary' : e.origin === 'override' ? 'warning' : 'secondary'}>{t(`adm.studio.o.${e.origin}`)}</Badge>
                      {d.kind === 'badge' && d.secret && <Badge>{t('adm.studio.secret')}</Badge>}
                      {e.pending && <Badge tone="warning">{t('adm.people.changed')}</Badge>}
                    </span>
                    <span class="muted small rule-count" title={t('adm.studio.winsTitle')}>{n === null ? '' : t('adm.studio.wins', { n: nf.format(n), total: nf.format(people?.length ?? 0) })}</span>
                    {e.origin !== 'builtin' && <Button round size="sm" variant="link" icon={e.origin === 'override' ? 'refresh' : 'trash'} label={t(e.origin === 'override' ? 'adm.studio.restore' : 'adm.studio.delete', { name: nameOf(d, false) })} onClick={() => setDel(e)} />}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p class="muted small">{t('adm.studio.note', { path: a.paths.rules })}</p>
      </div>
      {editing && <RuleEditor key={`${editing.draft.kind}:${editing.draft.id}:${editing.isNew}`} initial={editing.draft} isNew={editing.isNew} builtin={!!editing.builtin} people={people} taken={new Set([...(editing.draft.kind === 'badge' ? badgeEntries : archEntries).map((x) => x.draft.id)].filter((id) => editing.isNew || id !== editing.draft.id))} langs={cfg.languages} onClose={close} onSave={save} others={packFor().archetypes as ArchetypeRule[]} />}
      {sub && !editing && sub !== 'new' && !sub.startsWith('new') && <Alert tone="warning" title={t('adm.studio.gone')} actions={<Button size="sm" variant="outline" onClick={close}>{t('ui.close')}</Button>}>{t('adm.studio.goneText')}</Alert>}
      {del && <Confirm danger={del.origin !== 'override'} title={t(del.origin === 'override' ? 'adm.studio.restoreTitle' : 'adm.studio.deleteTitle')} confirm={t(del.origin === 'override' ? 'adm.studio.restore2' : 'adm.studio.delete2')} cancel={t('adm.cancel')} onCancel={() => setDel(null)} onConfirm={() => remove(del)}><p>{t(del.origin === 'override' ? 'adm.studio.restoreText' : 'adm.studio.deleteText', { name: nameOf(del.draft, false) })}</p></Confirm>}
      {imp && <ImportDialog existing={existing} onClose={() => setImp(false)} onDone={(items) => { ensureRules(); a.putMany(items.flatMap((i) => [...(i.image ? [imageOps(i.image.id, i.image.data)] : []), ruleOps(i.draft)])); a.notify(t('adm.studio.imported', { n: items.length }), a.undo); setImp(false); }} />}
    </div>
  );
}

/** Name of a metric: its text if there is one, otherwise the label it was declared with. */
const metricName = (t: (k: string) => string, id: string): string => { const k = `adm.metric.${id}`; const v = t(k); return v === k ? getMetric(id)?.label ?? id : v; };

function describe(t: (k: string, v?: Record<string, string | number>) => string, c: CondDraft): string {
  if (c.raw) return t('adm.cond.complex');
  const part = (l: Leaf) => (l.type === 'trivia' ? t(`adm.trivia.${l.trivia}`) : `${metricName(t, l.metric)} ${CMP_SIGN[l.op]} ${l.value}`);
  return c.items.map(part).join(c.mode === 'all' ? ' + ' : ` ${t('adm.cond.or')} `);
}

function RuleEditor({ initial, isNew, builtin, people, taken, langs, onClose, onSave, others }: { initial: RuleDraft; isNew: boolean; builtin: boolean; people: PersonStats[] | null; taken: Set<string>; langs: string[]; onClose: () => void; onSave: (d: RuleDraft) => void; others: ArchetypeRule[] }) {
  const { t, locale } = useApp(); const nf = numberFmt(locale);
  const [d, setD] = useState<RuleDraft>(initial); const [idTouched, setIdTouched] = useState(!isNew);
  const [dirty, setDirty] = useState(!isNew && !builtin);   // a new rule, or one of the product, does not complain before it has been touched
  const set = (p: Record<string, unknown>) => { setDirty(true); setD({ ...d, ...p } as RuleDraft); };
  const lang = (field: 'name' | 'description', l: string, v: string) => set({ [field]: { ...d[field], [l]: v } });
  const first = d.name[locale]?.trim() || d.name[locale.split('-')[0] as string]?.trim() || langs.map((l) => d.name[l]).find((x) => x?.trim()) || '';
  const id = idTouched ? d.id : slug(first);
  const draft = { ...d, id } as RuleDraft;
  const problems = validateRule(draft, taken);
  const badge = draft.kind === 'badge' ? draft : null; const arch = draft.kind === 'archetype' ? draft : null;
  const prev = useMemo(() => (badge && people ? previewBadge(badge, people) : null), [badge && JSON.stringify(badge), people]);
  const prevA = useMemo(() => (arch && people ? previewArchetype(arch, others, people) : null), [arch && JSON.stringify(arch), people]);
  const metricOptions = metricIds().map((m) => ({ value: m, label: metricName(t, m) }));
  const setLeaf = (i: number, l: Leaf) => badge && set({ when: { ...badge.when, items: badge.when.items.map((x, k) => (k === i ? l : x)) } } as never);
  const rar = badge ? (badge.rarity === 'auto' ? prev?.rarity ?? 1 : badge.rarity) : arch?.rarity ?? 0;
  const ok = Object.keys(problems).length === 0;
  const label = (k: keyof typeof problems) => (dirty && problems[k] ? t(`adm.rule.err.${k}`) : null);
  const names = (prev?.won ?? prevA?.won ?? []).map((p) => p.name);
  const idRef = useRef<HTMLInputElement>(null);
  void idRef;
  return (
    <Modal size="lg" title={isNew ? (badge ? t('adm.studio.newBadge') : t('adm.studio.newArch')) : t('adm.studio.editTitle')} icon={badge ? 'award' : 'sparkle'} closeLabel={t('ui.close')} onClose={onClose}
      footer={<><Button variant="outline" onClick={onClose}>{t('adm.cancel')}</Button><Button variant="primary" icon="check" disabled={!ok} onClick={() => onSave(draft)}>{t('adm.studio.toDraft')}</Button></>}>
      <div class="editor">
        <div class="adm-stack editor-form">
          {langs.map((l) => <TextField key={l} label={t('adm.rule.name', { lang: l.toUpperCase() })} value={d.name[l] ?? ''} onInput={(v) => lang('name', l, v)} error={l === langs[0] ? label('name') : null} ok={!!d.name[l]?.trim()} />)}
          {langs.map((l) => <TextField key={`d${l}`} label={t('adm.rule.desc', { lang: l.toUpperCase() })} value={d.description[l] ?? ''} onInput={(v) => lang('description', l, v)} />)}
          <TextField label={t('adm.rule.id')} value={id} onInput={(v) => { setIdTouched(true); set({ id: v }); }} mono disabled={!isNew} error={label('id') ?? label('idTaken')} ok={ok} hint={t('adm.rule.idHint')} />

          {badge && (
            <>
              <fieldset class="field"><legend class="form-label">{t('adm.rule.icon')}</legend>
                <div class="icon-grid" role="radiogroup" aria-label={t('adm.rule.icon')}>
                  {BADGE_ICONS.filter((k) => IC[k]).map((k) => <button type="button" key={k} role="radio" aria-checked={badge.icon === k} aria-label={k} class={cx('icon-pick', badge.icon === k && 'is-on')} onClick={() => set({ icon: k })}><BadgeIcon shapes={IC[k] as string} size={22} /></button>)}
                </div>
              </fieldset>
              <div class="field"><span class="form-label">{t('admin.studio.rarity')}</span>
                <Segmented label={t('admin.studio.rarity')} value={String(badge.rarity)} onChange={(v) => set({ rarity: v === 'auto' ? 'auto' : (Number(v) as 0 | 1 | 2 | 3) })} options={[{ value: 'auto', label: t('adm.rule.rarityAuto') }, ...[0, 1, 2, 3].map((n) => ({ value: String(n), label: t(`rarity.${n}`) }))]} />
                {badge.rarity === 'auto' && <span class="form-hint">{t('adm.rule.rarityAutoHint')}</span>}
              </div>
              <div class="switches"><Switch label={t('adm.rule.secret')} checked={badge.secret} onChange={(v) => set({ secret: v })} /></div>
              <fieldset class="field"><legend class="form-label">{t('adm.rule.when')}</legend>
                {badge.when.raw ? (
                  <><Alert tone="info">{t('adm.cond.rawText')}</Alert><pre class="code" tabIndex={0}>{stringify(badge.when.raw)}</pre></>
                ) : (
                  <div class="conds">
                    {badge.when.items.length > 1 && <Segmented label={t('adm.cond.mode')} value={badge.when.mode} onChange={(m) => set({ when: { ...badge.when, mode: m } } as never)} options={[{ value: 'all', label: t('adm.cond.all') }, { value: 'any', label: t('adm.cond.any') }]} />}
                    {badge.when.items.map((l, i) => (
                      <div class="cond-row" key={i}>
                        {l.type === 'metric' ? (
                          <>
                            <SelectField label={t('admin.studio.metric')} value={l.metric} onChange={(m) => setLeaf(i, { ...l, metric: m })} options={metricOptions} />
                            <SelectField label={t('admin.studio.cond')} value={l.op} onChange={(o) => setLeaf(i, { ...l, op: o as CmpOp })} options={CMP_OPS.map((o) => ({ value: o, label: `${CMP_SIGN[o]}  ${t(`adm.op.${o}`)}` }))} />
                            <TextField label={t('admin.studio.value')} type="number" value={l.value} onInput={(v) => setLeaf(i, { ...l, value: v })} error={l.value.trim() === '' || !Number.isFinite(Number(l.value)) ? t('data.err.number') : null} />
                          </>
                        ) : <SelectField label={t('adm.cond.calendar')} value={l.trivia} onChange={(v) => setLeaf(i, { type: 'trivia', trivia: v })} options={TRIVIA.map((x) => ({ value: x, label: t(`adm.trivia.${x}`) }))} />}
                        <Button round variant="link" icon="trash" label={t('adm.cond.remove')} disabled={badge.when.items.length < 2} onClick={() => set({ when: { ...badge.when, items: badge.when.items.filter((_, k) => k !== i) } } as never)} />
                      </div>
                    ))}
                    <div class="cond-add">
                      <Button size="sm" variant="outline" icon="plus" onClick={() => set({ when: { ...badge.when, items: [...badge.when.items, { type: 'metric', metric: 'commits', op: 'gte', value: '10' }] } } as never)}>{t('adm.cond.addMetric')}</Button>
                      <Button size="sm" variant="outline" icon="calendar" onClick={() => set({ when: { ...badge.when, items: [...badge.when.items, { type: 'trivia', trivia: 'sunday' }] } } as never)}>{t('adm.cond.addCalendar')}</Button>
                    </div>
                    {label('condition') && <span class="form-error">{label('condition')}</span>}
                  </div>
                )}
              </fieldset>
            </>
          )}

          {arch && (
            <>
              <div class="form-grid">
                <SelectField label={t('adm.rule.emblem')} value={arch.emblem} onChange={(v) => set({ emblem: v })} options={EMBLEMS.map((x) => ({ value: x, label: t(`adm.emblem.${x}`) }))} />
                <div class="field"><span class="form-label">{t('adm.rule.color')}</span>
                  <div class="icon-grid" role="radiogroup" aria-label={t('adm.rule.color')}>{COLORS.map((c) => <button type="button" role="radio" key={c} aria-checked={arch.color === c} aria-label={c} class={cx('icon-pick', arch.color === c && 'is-on')} onClick={() => set({ color: c })}><span class="emblem-dot" style={{ background: `var(--${c})` }} /></button>)}</div>
                </div>
              </div>
              <div class="field"><span class="form-label">{t('admin.studio.rarity')}</span><Segmented label={t('admin.studio.rarity')} value={String(arch.rarity)} onChange={(v) => set({ rarity: Number(v) as 0 | 1 | 2 | 3 })} options={[0, 1, 2, 3].map((n) => ({ value: String(n), label: t(`rarity.${n}`) }))} /></div>
              <fieldset class="field"><legend class="form-label">{t('adm.rule.score')}</legend>
                <p class="form-hint">{t('adm.rule.scoreHint')}</p>
                <div class="conds">
                  {arch.score.map((s, i) => (
                    <div class="cond-row" key={i}>
                      <SelectField label={t('admin.studio.metric')} value={s.metric} onChange={(m) => set({ score: arch.score.map((x, k) => (k === i ? { ...x, metric: m } : x)) })} options={metricOptions} />
                      <TextField label={t('adm.rule.weight')} type="number" value={s.weight} onInput={(v) => set({ score: arch.score.map((x, k) => (k === i ? { ...x, weight: v } : x)) })} error={Number(s.weight) > 0 ? null : t('adm.rule.err.weight')} />
                      <Switch label={t('adm.rule.invert')} checked={s.invert} onChange={(v) => set({ score: arch.score.map((x, k) => (k === i ? { ...x, invert: v } : x)) })} />
                      <Button round variant="link" icon="trash" label={t('adm.cond.remove')} disabled={arch.score.length < 2} onClick={() => set({ score: arch.score.filter((_, k) => k !== i) })} />
                    </div>
                  ))}
                  <div class="cond-add"><Button size="sm" variant="outline" icon="plus" onClick={() => set({ score: [...arch.score, { metric: 'commits', weight: '1', invert: false }] })}>{t('adm.cond.addMetric')}</Button></div>
                </div>
              </fieldset>
            </>
          )}
        </div>

        <aside class="editor-preview" aria-label={t('admin.studio.preview')} aria-live="polite">
          <div class="badge-preview">
            <span class={`hex rarity-${rar}`} aria-hidden="true">{badge ? <BadgeIcon shapes={shapesOf(badge.icon)} /> : <span class="emblem-dot" style={{ background: colorVar(arch?.color ?? "blue") }} />}</span>
            <div><b class="badge-name">{first || t(arch ? 'admin.studio.sampleArchetype' : 'admin.studio.sample')}</b><br /><span class="muted">{t('admin.studio.rarity')}: {t(`rarity.${rar}`)}</span></div>
          </div>
          {people === null ? <Skeleton lines={3} /> : !people.length ? <p class="muted">{t('admin.studio.noData')}</p> : (
            <>
              <p class="preview-count"><b>{nf.format(names.length)}</b> {t('adm.rule.previewOf', { total: nf.format(prevA?.scored ?? people.length) })}</p>
              {prev && prev.unknown > 0 && <p class="muted small">{t('adm.rule.unknown', { n: prev.unknown })}</p>}
              {names.length > 0 ? <ul class="chips-list">{names.slice(0, 10).map((n) => <li key={n}>{n}</li>)}{names.length > 10 && <li class="muted">+{names.length - 10}</li>}</ul> : <p class="muted">{t('admin.studio.none')}</p>}
              {arch && <p class="muted small">{t('adm.rule.archNote')}</p>}
            </>
          )}
          <details class="yaml"><summary>{t('adm.rule.yaml')}</summary><pre class="code" tabIndex={0}>{stringify([toRule({ ...draft })]).replace(/\n$/, '')}</pre></details>
        </aside>
      </div>
    </Modal>
  );
}

function ImportDialog({ existing, onClose, onDone }: { existing: Set<string>; onClose: () => void; onDone: (items: ImportItem[]) => void }) {
  const { t } = useApp();
  const [text, setText] = useState(''); const [fileErr, setFileErr] = useState(false);
  const res = useMemo(() => (text.trim() ? importRules(text, existing) : null), [text, existing]);
  const items = res?.ok ? res.items : [];
  const good = items.filter((i) => Object.keys(i.problems).length === 0);
  const read = async (f: File | undefined) => { if (!f) return; if (f.size > MAX_RULES_BYTES) { setFileErr(true); return; } setFileErr(false); setText(await f.text()); };
  return (
    <Modal size="lg" title={t('adm.studio.import')} lede={t('adm.studio.importLede')} icon="upload" closeLabel={t('ui.close')} onClose={onClose}
      footer={<><Button variant="outline" onClick={onClose}>{t('adm.cancel')}</Button><Button variant="primary" icon="check" disabled={!good.length} onClick={() => onDone(good)}>{t('adm.studio.importConfirm', { n: good.length })}</Button></>}>
      <div class="adm-stack">
        <label class="btn btn-outline file-btn"><Icon name="upload" />{t('adm.studio.chooseFile')}<input type="file" accept=".yml,.yaml,.json,text/yaml,application/json" class="sr" onChange={(e) => void read((e.target as HTMLInputElement).files?.[0])} /></label>
        {fileErr && <p class="form-error"><Icon name="alert" size={14} />{t('adm.studio.fileBig')}</p>}
        <div class="field"><label class="form-label" for="imp-text">{t('adm.studio.pasteYaml')}</label><textarea id="imp-text" class="form-control mono-area" rows={8} value={text} spellcheck={false} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} placeholder={'badges:\n  - id: night-shift\n    icon: moon\n    rarity: 1\n    when: { metric: nightPct, gte: 40 }'} /></div>
        {res && !res.ok && <Alert tone="danger" title={t('adm.studio.importBad')}>{t('adm.studio.importBadText')}</Alert>}
        {res?.ok && !items.length && <Alert tone="info">{t('adm.studio.importNone')}</Alert>}
        {items.length > 0 && (
          <ul class="listing compact">
            {items.map((i) => {
              const bad = Object.keys(i.problems).length > 0;
              return <li key={`${i.kind}:${i.draft.id}`}><Icon name={bad ? 'alert' : 'check'} size={16} /><span class="grow"><b>{i.draft.id || '–'}</b> <span class="muted">{t(i.kind === 'badge' ? 'adm.studio.kindBadge' : 'adm.studio.kindArch')}</span></span>{bad ? <Badge tone="danger">{t('adm.studio.importProblem', { what: Object.keys(i.problems).map((k) => t(`adm.rule.err.${k}`)).join(' · ') })}</Badge> : <Badge tone={i.exists ? 'warning' : 'success'}>{t(i.exists ? 'adm.studio.willReplace' : 'adm.studio.willAdd')}</Badge>}</li>;
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
}
