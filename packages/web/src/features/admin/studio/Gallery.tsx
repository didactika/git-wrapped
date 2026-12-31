import { ARCHETYPE_TEMPLATES, BADGE_TEMPLATES, templateDraft } from './templates';
import { blankArchetype, blankBadge, draftToCond, type RuleDraft } from './rules';
import { byHandText, metricWords } from '@git-wrapped/core';
import { condLang } from './rule-help';
import { useApp } from '../../../app/ctx';
import { dicts } from '../../../app/i18n';
import { Icon } from '../../../ui/icons';
import { Mark } from './Mark';
import { useT } from './kit';

/** The first screen of a new rule: ready-made ones to start from, or a blank one. */
export function Gallery({
  kind,
  images,
  onPick,
}: {
  kind: RuleDraft['kind'];
  images: Record<string, string>;
  onPick: (d: RuleDraft) => void;
}) {
  const t = useT();
  const { locale, cfg } = useApp();
  const list = (kind === 'badge' ? BADGE_TEMPLATES : ARCHETYPE_TEMPLATES).map((x) => ({
    id: x.id,
    d: templateDraft(kind, x.id, cfg.languages, dicts)!,
  }));
  const line = (d: RuleDraft) =>
    d.kind === 'archetype'
      ? d.score.map((s) => metricWords(s.metric, condLang(locale)).name).join(' · ')
      : byHandText(draftToCond(d.when) ?? undefined, Array.isArray(d.extra?.people))[condLang(locale)];
  return (
    <div class="tpl-pane ed-scroll">
      <p class="muted">{t('adm.ed.galleryLede')}</p>
      <button
        type="button"
        class="tpl is-blank"
        data-autofocus
        onClick={() => onPick(kind === 'badge' ? blankBadge() : blankArchetype())}
      >
        <span class="rule-mark tpl-plus" aria-hidden="true">
          <Icon name="plus" size={28} />
        </span>
        <b>{t('adm.ed.blank')}</b>
        <small class="muted">{t('adm.ed.blankHint')}</small>
      </button>
      <h3 class="tpl-title">{t('adm.ed.templates')}</h3>
      <ul class="tpl-grid">
        {list.map(({ id, d }) => (
          <li key={id}>
            <button type="button" class="tpl" data-template={id} onClick={() => onPick(d)}>
              <Mark d={{ ...d, id } as RuleDraft} images={images} />
              <b>{t(`adm.tpl.${id}.name`)}</b>
              <small class="muted" title={line(d)}>
                {line(d)}
              </small>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
