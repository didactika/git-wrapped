import { useState } from 'preact/hooks';
import type { RuleDraft } from './rules';
import { Mark } from './Mark';
import { Tabs } from '../../../ui/kit';
import { Icon } from '../../../ui/icons';
import { useT } from './kit';
import { useApp } from '../../../app/ctx';

/** Lengths that still read well under a badge and on its sheet; the text may be longer. */
export const NAME_FITS = 24;
export const DESC_FITS = 90;

export function Texts({
  d,
  drawn,
  images,
  langs,
  set,
  error,
}: {
  d: RuleDraft;
  /** The rule as it is drawn, with the rarity it would have. */ drawn: RuleDraft;
  images: Record<string, string>;
  langs: readonly string[];
  set: (next: RuleDraft) => void;
  error: boolean;
}) {
  const t = useT();
  const { locale } = useApp();
  const [lang, setLang] = useState(
    () => langs.find((l) => l === locale) ?? langs.find((l) => l === locale.split('-')[0]) ?? langs[0]!,
  );
  const name = d.name[lang] ?? '';
  const desc = d.description[lang] ?? '';
  const count = (v: string, fits: number) => (
    <span class={`count${v.length > fits ? ' is-long' : ''}`}>
      {v.length}/{fits}
    </span>
  );
  return (
    <>
      <Tabs
        label={t('adm.ed.langTabs')}
        idPrefix="ed-lang"
        value={lang}
        onSelect={setLang}
        items={langs.map((l) => ({
          id: l,
          label: `${l.toUpperCase()}${d.name[l]?.trim() ? '' : ` · ${t('adm.ed.missing')}`}`,
        }))}
      />
      <div class="ed-block" role="tabpanel" id="ed-lang-panel" aria-labelledby={`ed-lang-tab-${lang}`}>
        <div class="field">
          <span class="field-head">
            <label class="form-label" for="ed-name">
              {t('adm.ed.name')}
            </label>
            {count(name, NAME_FITS)}
          </span>
          <input
            id="ed-name"
            class="form-control"
            type="text"
            value={name}
            autocomplete="off"
            lang={lang}
            aria-invalid={error ? true : undefined}
            onInput={(e) => set({ ...d, name: { ...d.name, [lang]: (e.target as HTMLInputElement).value } })}
          />
          {error && (
            <span class="form-error" role="alert">
              <Icon name="alert" size={14} />
              {t('adm.rule.err.name')}
            </span>
          )}
        </div>
        <div class="field">
          <span class="field-head">
            <label class="form-label" for="ed-desc">
              {t('adm.ed.description')}
            </label>
            {count(desc, DESC_FITS)}
          </span>
          <textarea
            id="ed-desc"
            class="form-control"
            rows={3}
            value={desc}
            lang={lang}
            onInput={(e) =>
              set({ ...d, description: { ...d.description, [lang]: (e.target as HTMLTextAreaElement).value } })
            }
          />
        </div>
        <div class="ed-cut">
          <span class="form-label">{t('adm.ed.cut')}</span>
          <div class="cut-samples">
            <div class="cut-cell" lang={lang}>
              <Mark d={drawn} images={images} />
              <span class="cut-name">{name.trim() || t('admin.studio.sample')}</span>
            </div>
            <div class="cut-card" lang={lang}>
              <b>{name.trim() || t('admin.studio.sample')}</b>
              <p>{desc.trim() || t('adm.ed.noDesc')}</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
