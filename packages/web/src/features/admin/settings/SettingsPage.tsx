import { useEffect, useMemo, useState } from 'preact/hooks';
import { HOSTNAME, SLIDES, SLIDE_SECONDS, placeSlides } from '@git-wrapped/core';
import { moduleSlides } from '../../../app/modules';
import { available } from '../../../app/i18n';
import { useApp } from '../../../app/ctx';
import { Alert, Button, Card, ChipToggles, Skeleton, Switch } from '../../../ui/kit';
import { SelectField, TextField } from '../../../ui/inputs';
import { Fixed, FixedNote, PageHead } from '../shared/parts';
import { NoticesCard } from './NoticesCard';
import { useAdmin, type PersonStats } from '../shared/state';
import { numberFmt } from '../shared/format';

const zones = (): string[] => {
  try {
    return (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf('timeZone');
  } catch {
    return ['UTC'];
  }
};

/** Every screen of the site in the order of the story, grouped by act: those of the engine and those of the modules. */
function actsOfSite(): { act: number | string; items: string[] }[] {
  const all = [...SLIDES, ...moduleSlides()];
  const out: { act: number | string; items: string[] }[] = [];
  for (const id of placeSlides(
    SLIDES,
    moduleSlides(),
    SLIDES.map((s) => s.id),
  )) {
    const act = all.find((s) => s.id === id)!.act;
    const last = out[out.length - 1];
    if (last && last.act === act) last.items.push(id);
    else out.push({ act, items: [id] });
  }
  return out;
}

/** The languages with one turned on, back in the place the site has it: the first one is the default, so the order matters. */
function withLanguage(current: string[], added: string, order: string[]): string[] {
  const at = order.indexOf(added);
  const next = at < 0 ? -1 : current.findIndex((l) => order.indexOf(l) > at);
  return next < 0 ? [...current, added] : [...current.slice(0, next), added, ...current.slice(next)];
}

/** The time of a normal screen: a slider and its number, and a bar that fills in that time to show how long it is. */
function Pace({ seconds, onChange }: { seconds: number; onChange: (n: number) => void }) {
  const { t } = useApp();
  const [run, setRun] = useState(0);
  // What is being typed is kept apart, so a redraw of the page does not write over it before it is finished.
  const [typed, setTyped] = useState<string | null>(null);
  const set = (v: string) => {
    const n = Math.round(Number(v));
    if (n >= SLIDE_SECONDS.min && n <= SLIDE_SECONDS.max) onChange(n);
    setTyped(null);
  };
  const range = { min: SLIDE_SECONDS.min, max: SLIDE_SECONDS.max, step: 1 };
  return (
    <Card title={t('adm.ed.pace')}>
      <p class="muted" id="pace-hint">
        {t('adm.ed.paceHint', { n: SLIDE_SECONDS.default, min: SLIDE_SECONDS.min, max: SLIDE_SECONDS.max })}
      </p>
      <div class="pace">
        <input
          type="range"
          class="form-range"
          aria-label={t('adm.ed.paceLabel')}
          aria-describedby="pace-hint"
          {...range}
          value={seconds}
          onInput={(e) => set(e.currentTarget.value)}
        />
        <input
          type="number"
          class="form-control pace-number"
          aria-label={t('adm.ed.paceLabel')}
          {...range}
          value={typed ?? String(seconds)}
          onInput={(e) => setTyped(e.currentTarget.value)}
          onChange={(e) => set(e.currentTarget.value)}
        />
        <span class="muted small">
          {t('adm.ed.paceUnit')}
          {seconds === SLIDE_SECONDS.default ? ` · ${t('adm.ed.paceDefault')}` : ''}
        </span>
      </div>
      <div>
        <Button variant="outline" size="sm" icon="play" onClick={() => setRun(run + 1)}>
          {t('adm.ed.paceTry')}
        </Button>
      </div>
      {run > 0 && (
        <span key={`${run}-${seconds}`} class="meter pace-preview" aria-hidden="true">
          <span style={{ animationDuration: `${seconds}s` }} />
        </span>
      )}
    </Card>
  );
}

export function SettingsPage() {
  const { t, cfg, locale } = useApp();
  const a = useAdmin();
  const nf = numberFmt(locale);
  const fixed = a.fixed;
  const c = a.config;
  const languages = (c.languages as string[] | undefined) ?? ['es', 'en'];
  const tz = (c.timezone as string | undefined) ?? 'UTC';
  const domain = (c.domain as string | undefined) ?? '';
  const title = (c.title as string | undefined) ?? '';
  const zoneList = useMemo(() => {
    const z = zones();
    return z.includes(tz) ? z : [tz, ...z];
  }, [tz]);
  const langOptions = useMemo(() => [...new Set([...available, ...languages])].sort(), [languages.join()]);
  const [people, setPeople] = useState<PersonStats[] | null>(null);
  useEffect(() => {
    let live = true;
    if (a.data.status === 'ready') void a.people().then((p) => live && setPeople(p));
    return () => {
      live = false;
    };
  }, [a.data.status, a.data.index]);
  const seconds = (c.story as { slide_seconds?: number } | undefined)?.slide_seconds ?? SLIDE_SECONDS.default;
  const domainErr = domain && !HOSTNAME.test(domain) ? t('adm.ed.err.domain') : null;
  const acts = actsOfSite();
  // The story addresses the person; the administration talks about them, so that act has a name of its own here.
  const actName = (act: number | string) => t(act === 5 ? 'adm.ed.actTeam' : `act.${act}`);

  return (
    <div class="adm-stack">
      <PageHead title={t('adm.nav.settings')} lede={t('adm.ed.lede')} />
      <div class="split-layout is-even">
        <div class="adm-stack">
          <Card title={t('adm.ed.general')}>
            <div class="form-grid">
              <TextField
                label={t('adm.ed.title')}
                value={title}
                onInput={(v) => a.setKey('title', v, 'title')}
                ok={!!title.trim()}
                error={title.trim() ? null : t('data.err.required')}
                hint={t('adm.ed.titleHint')}
              />
              <SelectField
                label={t('adm.ed.timezone')}
                value={tz}
                onChange={(v) => a.setKey('timezone', v)}
                options={zoneList.map((z) => ({ value: z, label: z }))}
              />
              <Fixed when={fixed}>
                <TextField
                  label={t('adm.ed.domain')}
                  value={domain}
                  onInput={(v) => a.setKey('domain', v.trim() || undefined, 'domain')}
                  mono
                  error={domainErr}
                  ok={!!domain && !domainErr}
                  hint={fixed ? t('adm.live.fixed', { path: a.paths.config }) : t('adm.ed.domainHint')}
                  placeholder="wrapped.example.org"
                />
              </Fixed>
            </div>
            <div class="field">
              <span class="form-label">{t('adm.ed.languages')}</span>
              <ChipToggles
                label={t('adm.ed.languages')}
                values={new Set(languages)}
                options={langOptions.map((l) => ({ value: l, label: l.toUpperCase() }))}
                onToggle={(l) => {
                  if (!languages.includes(l))
                    a.setKey(
                      'languages',
                      withLanguage(languages, l, [
                        ...new Set([...cfg.languages, ...((a.baseConfig.languages as string[] | undefined) ?? [])]),
                      ]),
                    );
                  else if (languages.length > 1)
                    a.setKey(
                      'languages',
                      languages.filter((x) => x !== l),
                    );
                }}
              />
            </div>
            <p class="form-hint">{t('adm.ed.languagesHint')}</p>
          </Card>
          <NoticesCard />
          <Pace
            seconds={seconds}
            onChange={(n) =>
              a.setKey('story', n === SLIDE_SECONDS.default && !a.saving ? undefined : { slide_seconds: n }, 'story')
            }
          />
          <Card title={t('adm.ed.privacy')}>
            <Fixed when={fixed}>
              <Switch
                label={t('adm.ed.encrypt')}
                checked={c.encrypt === true}
                onChange={(v) => a.setKey('encrypt', v ? true : undefined)}
              />
            </Fixed>
            {fixed && <FixedNote text={t('adm.live.fixed', { path: a.paths.config })} />}
            <p class="muted">{t('adm.ed.encryptHint')}</p>
            {c.encrypt === true &&
              c.personal_links !== false &&
              !(c.auth as { key_proxy?: string } | undefined)?.key_proxy && (
                <Alert tone="warning">{t('adm.ed.encryptWarn')}</Alert>
              )}
          </Card>
        </div>
        <Card title={t('adm.ed.screens')} class="screens-card">
          <p class="muted">{t('adm.ed.screensLede')}</p>
          {people === null ? (
            <Skeleton lines={6} />
          ) : (
            <div class="screens">
              {acts.map((g) => (
                <section key={g.act} aria-label={actName(g.act)}>
                  <h3 class="eyebrow">{actName(g.act)}</h3>
                  <ul class="screen-list">
                    {g.items.map((id) => {
                      const n = people.filter((p) => p.slides.includes(id)).length;
                      return (
                        <li key={id}>
                          <span class="grow">{t(`slide.${id}`)}</span>
                          <span class="muted small">
                            {people.length
                              ? t('adm.ed.screenCount', { n: nf.format(n), total: nf.format(people.length) })
                              : '–'}
                          </span>
                          <span class="meter small-meter" aria-hidden="true">
                            <span style={{ width: `${people.length ? (n / people.length) * 100 : 0}%` }} />
                          </span>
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
