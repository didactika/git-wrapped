import { useApp } from '../../app/ctx';
import { hrefs } from '../../app/route';
import { LinkButton } from '../../ui/kit';
import { firstName } from '../../ui/labels';

/** The cover of a site that has not published any year yet: a greeting and when the first Wrapped opens. An administrator also gets the way to the years and to their own preview. */
export function Welcome() {
  const { t, locale, person, session, roles } = useApp();
  const file = person.status === 'ready' ? person.file : null;
  const next = file?.light?.next ?? null;
  const preview = [...(file?.light?.preview ?? [])].sort((a, b) => b.year - a.year)[0];
  const date = next
    ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
        new Date(`${next.date}T00:00:00Z`),
      )
    : '';
  return (
    <section class={`hero-cover welcome${next ? ' has-year' : ''}`} aria-labelledby="home-h">
      <div class="hero-copy">
        <p class="eyebrow">{t('home.eyebrow')}</p>
        <h1 id="home-h">{t('home.hello', { name: firstName(file?.name ?? session.name) })}</h1>
        <p class="lede">{next ? t('home.welcome.lede', { year: next.year, date }) : t('home.welcome.ledeSoon')}</p>
        {roles.includes('admin') && (
          <div class="welcome-actions">
            <LinkButton variant="primary" icon="calendar" href={hrefs.admin('years')}>
              {t('home.welcome.years')}
            </LinkButton>
            {preview && (
              <LinkButton variant="outline" icon="eye" href={hrefs.wrapped(preview.key)}>
                {t('home.welcome.preview', { year: preview.year })}
              </LinkButton>
            )}
          </div>
        )}
      </div>
      <div class="welcome-art" aria-hidden="true">
        {next && <b class="welcome-year">{next.year}</b>}
        <svg viewBox="0 0 320 90" focusable="false">
          <path class="wa-main" d="M8 62H244" />
          <path class="wa-branch" d="M62 62C84 62 84 24 108 24H166C190 24 190 62 212 62" />
          <path class="wa-next" d="M244 62H296" />
          {[
            [20, 62],
            [62, 62],
            [138, 62],
            [212, 62],
            [244, 62],
          ].map(([x, y]) => (
            <circle key={x} class="wa-node" cx={x} cy={y} r="7" />
          ))}
          {[
            [116, 24],
            [160, 24],
          ].map(([x, y]) => (
            <circle key={x} class="wa-node is-branch" cx={x} cy={y} r="7" />
          ))}
          <circle class="wa-open" cx="302" cy="62" r="9" />
        </svg>
      </div>
    </section>
  );
}
