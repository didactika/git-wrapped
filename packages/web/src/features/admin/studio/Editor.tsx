/** The editor of a badge or an archetype: what it will look like on one side, the form in four short sections on the other. */
import { useMemo, useRef, useState } from 'preact/hooks';
import {
  DEFAULT_PACK,
  autoRarity,
  type ArchetypeRule,
  type DesignChoice,
  type Rarity,
  type WrappedBundle,
} from '@git-wrapped/core';
import { previewArchetype, previewBadge, sameRule, saveOps, setExtra, validateRule, type RuleDraft } from './rules';
import type { RuleProblem } from './rules.types';
import { closest, condLang, freeId, initials, slug } from './rule-help';
import type { Person } from './rule-help.types';
import type { Op } from '../shared/ops';
import { useApp } from '../../../app/ctx';
import { lookOf } from '../../../story/designs';
import { Button, Segmented, Skeleton, Tabs } from '../../../ui/kit';
import { Confirm, Modal } from '../../../ui/overlay';
import { Icon } from '../../../ui/icons';
import { numberFmt } from '../shared/format';
import { CondEditor } from './Condition';
import { Gallery } from './Gallery';
import { Block, useT } from './kit';
import { Look } from './Look';
import { Mark } from './Mark';
import { Options } from './Options';
import { ByHand } from './People';
import { Stage } from './Stage';
import type { Shown } from './Stage.types';
import { Texts } from './Texts';
import { Weights } from './Weights';
import '../../../styles/pages/admin/editor/index.css';

export type Section = 'look' | 'condition' | 'texts' | 'options';
const SECTIONS: readonly Section[] = ['look', 'condition', 'texts', 'options'];
const SECTION_OF: Record<RuleProblem, Section> = {
  icon: 'look',
  emblem: 'look',
  color: 'look',
  condition: 'condition',
  number: 'condition',
  range: 'condition',
  date: 'condition',
  hours: 'condition',
  people: 'condition',
  score: 'condition',
  weight: 'condition',
  name: 'texts',
  id: 'options',
  idTaken: 'options',
  years: 'options',
};

export interface EditorProps {
  initial: RuleDraft;
  isNew: boolean;
  /** Offer the templates first. */ gallery: boolean;
  builtin: boolean;
  people: Person[] | null;
  /** Identifiers of the other rules of the same kind. */ taken: ReadonlySet<string>;
  images: Record<string, string>;
  others: ArchetypeRule[];
  years: number[];
  designs: Record<string, DesignChoice> | undefined;
  onClose: () => void;
  onSave: (d: RuleDraft, ops: Op[]) => void;
}

export function Editor(p: EditorProps) {
  const t = useT();
  const { locale, cfg } = useApp();
  const nf = numberFmt(locale);
  const [picking, setPicking] = useState(p.gallery);
  const [start, setStart] = useState(p.initial);
  const [d, setD] = useState<RuleDraft>(p.initial);
  const [idTouched, setIdTouched] = useState(!p.isNew);
  const [added, setAdded] = useState<Record<string, string>>({});
  const [section, setSection] = useState<Section>('look');
  const [visited, setVisited] = useState<ReadonlySet<Section>>(() => new Set(p.isNew || p.builtin ? [] : SECTIONS));
  const [earned, setEarned] = useState(true);
  const [view, setView] = useState<'badge' | 'screen'>('badge');
  /** On a phone the preview is a strip: whether it is open in full. */
  const [full, setFull] = useState(false);
  const [year, setYear] = useState(p.years[p.years.length - 1]!);
  const [ask, setAsk] = useState(false);
  const form = useRef<HTMLDivElement>(null);
  const kind = d.kind;

  const first =
    d.name[locale]?.trim() ||
    d.name[locale.split('-')[0]!]?.trim() ||
    cfg.languages.map((l) => d.name[l]?.trim()).find(Boolean) ||
    '';
  const id = idTouched ? d.id : freeId(slug(first), p.taken);
  const draft = { ...d, id } as RuleDraft;
  const images = useMemo(() => ({ ...p.images, ...added }), [p.images, added]);
  const problems = validateRule(draft, p.taken);
  const list = (Object.keys(problems) as RuleProblem[]).sort(
    (a, b) => SECTIONS.indexOf(SECTION_OF[a]) - SECTIONS.indexOf(SECTION_OF[b]),
  );
  const shows = (s: Section) => visited.has(s) && list.some((k) => SECTION_OF[k] === s);
  const dirty = !sameRule(draft, { ...start, id: idTouched ? start.id : id } as RuleDraft);

  const go = (s: Section) => {
    setVisited((v) => new Set([...v, section]));
    setSection(s);
    form.current?.scrollTo({ top: 0 });
  };
  const fix = () => {
    setFull(false);
    setVisited(new Set(SECTIONS));
    const k = list[0];
    if (!k) return;
    setSection(SECTION_OF[k]);
    requestAnimationFrame(() => {
      const el = form.current?.querySelector<HTMLElement>('[aria-invalid="true"], .form-error') ?? form.current;
      el?.scrollIntoView({ block: 'center' });
      (el?.matches('input,textarea,select')
        ? el
        : el?.closest('.field, .cond-row')?.querySelector<HTMLElement>('input,textarea,select')
      )?.focus({ preventScroll: true });
    });
  };
  const save = () => {
    if (list.length) return fix();
    p.onSave(draft, saveOps(draft, added));
  };
  const close = () => (!picking && dirty ? setAsk(true) : p.onClose());

  const badge = draft.kind === 'badge' ? draft : null;
  const prev = useMemo(
    () => (badge && p.people ? previewBadge(badge, p.people) : null),
    [badge && JSON.stringify(badge), p.people],
  );
  const prevA = useMemo(
    () => (draft.kind === 'archetype' && p.people ? previewArchetype(draft, p.others, p.people) : null),
    [draft.kind === 'archetype' && JSON.stringify(draft), p.people],
  );
  const won = prev?.won ?? prevA?.won ?? [];
  const total = prevA?.scored ?? p.people?.length ?? 0;
  const auto: Rarity = autoRarity(prev?.won.length ?? 0, p.people?.length || 1);
  const rarity: Rarity = d.rarity === 'auto' ? auto : d.rarity;
  const nearly = badge && p.people ? closest(badge, p.people, new Set(won.map((w) => w.id)), condLang(locale)) : [];

  const look = useMemo(() => lookOf(year, p.designs), [year, p.designs]);
  const someone = (won[0] ? p.people?.find((x) => x.id === won[0]!.id) : p.people?.[0]) ?? null;
  const shown: Shown = useMemo(() => {
    const pid = id || 'preview';
    const name = { ...d.name };
    if (!first) name.en = t(kind === 'badge' ? 'admin.studio.sample' : 'admin.studio.sampleArchetype');
    const custom = { [pid]: { name, description: d.description } };
    const image = String(d.extra?.image ?? '');
    const mine = images[image] ? { image } : {};
    const base = { modifier: null, near: [], nearProgress: {}, custom, images };
    if (draft.kind === 'archetype')
      return {
        screen: 'archetype',
        person: someone,
        profile: {
          ...base,
          badges: [],
          archetype: { id: pid, score: 1, second: null, emblem: draft.emblem, color: draft.color, ...mine },
        } as unknown as WrappedBundle['profile'],
      };
    const dr = draft;
    const me = {
      id: pid,
      icon: dr.icon,
      rarity,
      ...(dr.extra?.shape ? { shape: dr.extra.shape } : {}),
      ...(dr.extra?.color && dr.extra.color !== 'auto' ? { color: dr.extra.color } : {}),
      ...mine,
    };
    // A few badges of the product around it, so that it is seen among others as on the screen.
    const around = DEFAULT_PACK.badges
      .filter((b) => !b.secret && b.id !== pid)
      .slice(0, 5)
      .map((b) => ({ id: b.id, icon: b.icon, rarity: b.rarity === 'auto' ? 1 : b.rarity }));
    return {
      screen: 'badges',
      person: someone,
      focus: pid,
      profile: {
        ...base,
        archetype: null,
        badges: earned ? [me] : [],
        locked: earned ? around : [me, ...around],
      } as unknown as WrappedBundle['profile'],
    };
  }, [JSON.stringify(draft), first, earned, rarity, images, someone?.id, locale]);

  const count = (
    <>
      <b>{nf.format(won.length)}</b> {t('adm.rule.previewOf', { total: nf.format(total) })}
    </>
  );
  const drawn = { ...draft, id: id || 'preview', rarity } as RuleDraft;
  const title = p.isNew
    ? t(kind === 'badge' ? 'adm.studio.newBadge' : 'adm.studio.newArch')
    : t('adm.studio.editTitle');
  const who = (
    <div class="ed-who" aria-live="polite">
      {p.people === null ? (
        <Skeleton lines={2} />
      ) : !p.people.length ? (
        <p class="muted">{t('admin.studio.noData')}</p>
      ) : (
        <>
          <p class="preview-count">{count}</p>
          {won.length > 0 ? (
            <ul class="faces">
              {won.slice(0, 8).map((w) => (
                <li key={w.id} title={w.name}>
                  <span class="person-ini" aria-hidden="true">
                    {initials(w.name)}
                  </span>
                  <span class="sr">{w.name}</span>
                </li>
              ))}
              {won.length > 8 && <li class="more muted">+{won.length - 8}</li>}
            </ul>
          ) : (
            <p class="muted small">{t('admin.studio.none')}</p>
          )}
          {prev && prev.unknown > 0 && <p class="muted small">{t('adm.rule.unknown', { n: prev.unknown })}</p>}
          {nearly.length > 0 && (
            <ul class="nearly">
              {nearly.map((n) => (
                <li key={n.person.id}>
                  <b>{n.person.name}</b>{' '}
                  <span class="muted">
                    {t('adm.ed.lacks', {
                      what: n.missing
                        .slice(0, 2)
                        .map((m) =>
                          m.has === null ? m.needs : t('adm.ed.has', { needs: m.needs, has: nf.format(m.has) }),
                        )
                        .join(' · '),
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {draft.kind === 'archetype' && <p class="muted small">{t('adm.rule.archNote')}</p>}
        </>
      )}
    </div>
  );

  return (
    <>
      <Modal
        size="xl"
        title={title}
        closeLabel={t('ui.close')}
        onClose={close}
        footer={
          picking ? undefined : (
            <>
              {list.length > 0 && (
                <button type="button" class="btn btn-link ed-missing" onClick={fix}>
                  <Icon name="alert" size={16} />
                  <span>{t(`adm.rule.err.${list[0]}`)}</span>
                </button>
              )}
              <Button variant="outline" onClick={close}>
                {t('adm.cancel')}
              </Button>
              <Button variant="primary" icon="check" onClick={save}>
                {p.isNew ? t(kind === 'badge' ? 'adm.ed.createBadge' : 'adm.ed.createArch') : t('adm.ed.save')}
              </Button>
            </>
          )
        }
      >
        {picking ? (
          <Gallery
            kind={kind}
            images={p.images}
            onPick={(next) => {
              setD(next);
              setStart(next);
              setPicking(false);
            }}
          />
        ) : (
          <div class={`ed ed-scroll${full ? ' is-full' : ''}`}>
            <aside class="ed-preview ed-scroll" aria-label={t('admin.studio.preview')}>
              <button
                type="button"
                class="ed-strip"
                aria-expanded={full}
                aria-controls="ed-full"
                onClick={() => setFull(!full)}
              >
                <span class="sr">{t('admin.studio.preview')}</span>
                <span class="ed-strip-mark">
                  <Mark d={drawn} images={images} locked={kind === 'badge' && !earned} />
                </span>
                <span class="ed-strip-text">
                  <span class="ed-strip-head">
                    <b class="ed-strip-name">
                      {first || t(kind === 'badge' ? 'admin.studio.sample' : 'admin.studio.sampleArchetype')}
                    </b>
                    <span class="badge">{t(`rarity.${rarity}`)}</span>
                  </span>
                  {!!p.people?.length && <span class="ed-strip-count">{count}</span>}
                </span>
                <Icon name="chevron" size={20} />
              </button>
              <div class="ed-full ed-scroll" id="ed-full">
                <div class="ed-bar">
                  <select
                    class="form-select ed-year"
                    aria-label={t('adm.ed.yearDesign')}
                    value={year}
                    onChange={(e) => setYear(Number((e.target as HTMLSelectElement).value))}
                  >
                    {p.years.map((y) => {
                      const l = lookOf(y, p.designs);
                      return (
                        <option key={y} value={y}>
                          {y} · {l.meta.name[condLang(locale)]}
                        </option>
                      );
                    })}
                  </select>
                  {kind === 'badge' && (
                    <Segmented
                      label={t('adm.ed.view')}
                      value={view}
                      onChange={setView}
                      options={[
                        { value: 'badge', label: t('adm.ed.viewBadge') },
                        { value: 'screen', label: t('adm.ed.viewScreen') },
                      ]}
                    />
                  )}
                  {kind === 'badge' && (
                    <Segmented
                      label={t('adm.ed.state')}
                      value={earned ? 'yes' : 'no'}
                      onChange={(v) => setEarned(v === 'yes')}
                      options={[
                        { value: 'yes', label: t('adm.ed.earned') },
                        { value: 'no', label: t('adm.ed.notEarned') },
                      ]}
                    />
                  )}
                </div>
                <Stage look={look} shown={shown} zoom={kind === 'badge' && view === 'badge'} />
                {kind === 'badge' && (
                  <p class="ed-caption">
                    <b class="badge-name">{first || t('admin.studio.sample')}</b>
                    <span class="badge">{t('adm.ed.rarityOf', { rarity: t(`rarity.${rarity}`) })}</span>
                  </p>
                )}
                {who}
              </div>
            </aside>
            <div class="ed-form ed-scroll" ref={form}>
              <div class="ed-tabs">
                <Tabs
                  label={title}
                  idPrefix="ed"
                  value={section}
                  onSelect={go}
                  items={SECTIONS.map((s) => ({ id: s, label: `${t(`adm.ed.s.${s}`)}${shows(s) ? ' ●' : ''}` }))}
                />
              </div>
              <div
                class="ed-panel"
                role="tabpanel"
                id="ed-panel"
                aria-labelledby={`ed-tab-${section}`}
                data-section={section}
              >
                {section === 'look' && (
                  <Look
                    d={draft}
                    images={images}
                    set={(n) => setD({ ...n, id: d.id } as RuleDraft)}
                    setImage={(image, data) => {
                      if (image && data) setAdded((a) => ({ ...a, [image]: data }));
                      setD(setExtra(d, 'image', image));
                    }}
                  />
                )}
                {section === 'condition' &&
                  (draft.kind === 'badge' ? (
                    <>
                      <Block title={t('adm.rule.when')}>
                        <CondEditor
                          value={draft.when}
                          people={p.people}
                          error={visited.has('condition')}
                          onChange={(when) => setD({ ...d, when } as RuleDraft)}
                        />
                        {visited.has('condition') && problems.condition && (
                          <p class="form-error" role="alert">
                            {t('adm.rule.err.condition')}
                          </p>
                        )}
                      </Block>
                      <ByHand
                        value={draft.extra?.people}
                        people={p.people}
                        error={visited.has('condition') && !!problems.people}
                        onChange={(v) => setD(setExtra(d, 'people', v))}
                      />
                    </>
                  ) : (
                    <>
                      <Weights d={draft} people={p.people} set={(n) => setD({ ...n, id: d.id })} />
                      <Block title={t('adm.ed.minimum')} hint={t('adm.ed.minimumHint')}>
                        <CondEditor
                          value={draft.when}
                          people={p.people}
                          error={visited.has('condition')}
                          onChange={(when) => setD({ ...d, when } as RuleDraft)}
                        />
                      </Block>
                    </>
                  ))}
                {section === 'texts' && (
                  <Texts
                    d={draft}
                    drawn={drawn}
                    images={images}
                    langs={cfg.languages}
                    error={visited.has('texts') && !!problems.name}
                    set={(n) => setD({ ...n, id: d.id } as RuleDraft)}
                  />
                )}
                {section === 'options' && (
                  <Options
                    d={draft}
                    isNew={p.isNew}
                    id={id}
                    auto={auto}
                    years={p.years}
                    set={(n) => setD({ ...n, id: d.id } as RuleDraft)}
                    onId={(v) => {
                      setIdTouched(true);
                      setD({ ...d, id: v });
                    }}
                    idError={
                      problems.id && (visited.has('options') || idTouched || first)
                        ? t('adm.rule.err.id')
                        : problems.idTaken
                          ? t('adm.rule.err.idTaken')
                          : null
                    }
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
      {ask && (
        <Confirm
          danger
          title={t('adm.ed.discardTitle')}
          confirm={t('adm.ed.discard')}
          cancel={t('adm.ed.keep')}
          onCancel={() => setAsk(false)}
          onConfirm={p.onClose}
        >
          <p>{t('adm.ed.discardText')}</p>
        </Confirm>
      )}
    </>
  );
}
