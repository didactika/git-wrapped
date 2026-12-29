import { useEffect, useMemo, useState } from 'preact/hooks';
import { HOSTNAME, SLIDES } from '@git-wrapped/core';
import { available } from '../../i18n';
import { useApp } from '../../ctx';
import { Alert, Badge, Card, ChipToggles, Skeleton, Switch } from '../../ui/kit';
import { SelectField, TextField } from '../../ui/inputs';
import { PageHead, RadioCards } from './parts';
import { useAdmin, type PersonStats } from './state';
import { numberFmt } from './format';

const IMPACT = new Set(['people', 'globe', 'plugin', 'pulse']);
const zones = (): string[] => { try { return (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf('timeZone'); } catch { return ['UTC']; } };

export function EditionPage() {
  const { t, locale } = useApp(); const a = useAdmin(); const nf = numberFmt(locale);
  const c = a.config;
  const edition = ((c.edition as string | undefined) ?? 'community') as 'community' | 'team';
  const languages = ((c.languages as string[] | undefined) ?? ['es', 'en']);
  const tz = (c.timezone as string | undefined) ?? 'UTC';
  const domain = (c.domain as string | undefined) ?? '';
  const title = (c.title as string | undefined) ?? '';
  const impact = (c.impact as string | undefined) ?? '';
  const zoneList = useMemo(() => { const z = zones(); return z.includes(tz) ? z : [tz, ...z]; }, [tz]);
  const langOptions = useMemo(() => [...new Set([...available, ...languages])].sort(), [languages.join()]);
  const [people, setPeople] = useState<PersonStats[] | null>(null);
  useEffect(() => { let live = true; if (a.data.status === 'ready') void a.people().then((p) => live && setPeople(p)); return () => { live = false; }; }, [a.data.status, a.data.index]);
  const domainErr = domain && !HOSTNAME.test(domain) ? t('adm.ed.err.domain') : null;
  const acts = [0, 1, 2, 3, 4, 5].map((n) => ({ act: n, items: SLIDES.filter((s) => s.act === n) }));

  return (
    <div class="adm-stack">
      <PageHead title={t('adm.nav.edition')} lede={t('adm.ed.lede')} />
      <div class="split-layout is-even">
        <div class="adm-stack">
          <Card title={t('adm.ed.general')}>
            <div class="form-grid">
              <TextField label={t('adm.ed.title')} value={title} onInput={(v) => a.setKey('title', v, 'title')} ok={!!title.trim()} error={title.trim() ? null : t('data.err.required')} hint={t('adm.ed.titleHint')} />
              <SelectField label={t('adm.ed.timezone')} value={tz} onChange={(v) => a.setKey('timezone', v)} options={zoneList.map((z) => ({ value: z, label: z }))} />
              <TextField label={t('adm.ed.domain')} value={domain} onInput={(v) => a.setKey('domain', v.trim() || undefined, 'domain')} mono error={domainErr} ok={!!domain && !domainErr} hint={t('adm.ed.domainHint')} placeholder="wrapped.example.org" />
            </div>
            <ChipToggles label={t('adm.ed.languages')} values={new Set(languages)} options={langOptions.map((l) => ({ value: l, label: l.toUpperCase() }))}
              onToggle={(l) => { const s = new Set(languages); if (s.has(l)) { if (s.size > 1) s.delete(l); } else s.add(l); a.setKey('languages', [...s]); }} />
            <p class="form-hint">{t('adm.ed.languagesHint')}</p>
          </Card>
          <Card title={t('adm.ed.editionTitle')}>
            <RadioCards label={t('adm.ed.editionTitle')} value={edition} onChange={(v) => a.setKey('edition', v)}
              options={[{ value: 'community', label: t('adm.ed.community'), hint: t('adm.ed.communityHint'), icon: 'users' }, { value: 'team', label: t('adm.ed.team'), hint: t('adm.ed.teamHint'), icon: 'globe' }]} />
            {edition === 'team' && (
              <div class="adm-stack">
                <Alert tone="info" title={t('adm.ed.impactTitle')}>{t('adm.ed.impactText')}</Alert>
                <TextField label={t('adm.ed.impactFile')} value={impact} onInput={(v) => a.setKey('impact', v.trim() || undefined, 'impact')} mono placeholder="config/impact.json" hint={t('adm.ed.impactHint')} ok={!!impact.trim()} />
              </div>
            )}
          </Card>
          <Card title={t('adm.ed.privacy')}>
            <Switch label={t('adm.ed.encrypt')} checked={c.encrypt === true} onChange={(v) => a.setKey('encrypt', v ? true : undefined)} />
            <p class="muted">{t('adm.ed.encryptHint')}</p>
            {c.encrypt === true && !(c.auth as { key_proxy?: string } | undefined)?.key_proxy && <Alert tone="warning">{t('adm.ed.encryptWarn')}</Alert>}
          </Card>
        </div>
        <Card title={t('adm.ed.screens')} class="screens-card">
          <p class="muted">{t('adm.ed.screensLede')}</p>
          {people === null ? <Skeleton lines={6} /> : (
            <div class="screens">
              {acts.map((g) => (
                <section key={g.act} aria-label={t(`act.${g.act}`)}>
                  <h3 class="eyebrow">{t(`act.${g.act}`)}</h3>
                  <ul class="screen-list">
                    {g.items.map((s) => {
                      const n = people.filter((p) => p.slides.includes(s.id)).length;
                      const needsTeam = IMPACT.has(s.id);
                      return (
                        <li key={s.id}>
                          <span class="grow">{t(`slide.${s.id}`)}{needsTeam && <> <Badge tone="info">{t('adm.ed.teamOnly')}</Badge></>}</span>
                          <span class="muted small">{people.length ? t('adm.ed.screenCount', { n: nf.format(n), total: nf.format(people.length) }) : '–'}</span>
                          <span class="meter small-meter" aria-hidden="true"><span style={{ width: `${people.length ? (n / people.length) * 100 : 0}%` }} /></span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
              {!people.length && <p class="muted">{t('adm.ed.noPeople')}</p>}
            </div>
          )}
          <p class="muted small">{t('adm.ed.screensNote')}</p>
        </Card>
      </div>
    </div>
  );
}
