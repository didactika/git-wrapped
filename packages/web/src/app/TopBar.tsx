import { useApp } from './ctx';
import { hrefs, type Route } from './route';
import { landing, recalledMode, rememberMode } from './mode';
import type { Mode } from './mode.types';
import { BrandMark } from '../ui/Brand';
import { LangMenu, ThemeToggle } from '../ui/Pickers';
import { Button, Segmented } from '../ui/kit';
import { InstallEntry } from '../features/pwa/Layer';

export function TopBar({ route }: { route: Route }) {
  const { cfg, t, locale, setLocale, session, roles, signOut, person } = useApp();
  const active: Mode = route.name === 'admin' ? 'admin' : 'person';
  const initials =
    session.name
      .replace(/\(.*?\)/g, '')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] ?? '')
      .join('')
      .toUpperCase() || '?';
  // An administrator who also has a Wrapped switches sides from here; one without a Wrapped has nothing to switch to.
  const both = roles.length > 1 && person.status !== 'none' && person.status !== 'error' && person.status !== 'denied';
  return (
    <header class="topbar">
      <div class={`container topbar-in${route.name === 'admin' ? ' is-wide' : ''}`}>
        <a class="brand" href={landing(roles, recalledMode())} title={cfg.title}>
          <span class="brand-mark">
            <BrandMark size={32} />
          </span>
          <span class="brand-name">{cfg.title}</span>
        </a>
        <span class="topbar-gap" />
        {both && (
          <Segmented
            label={t('nav.roles')}
            value={active}
            onChange={(r: Mode) => {
              rememberMode(r);
              location.hash = r === 'admin' ? hrefs.admin() : hrefs.home;
            }}
            options={[
              { value: 'admin', label: t('nav.admin'), icon: 'shield' },
              { value: 'person', label: t('nav.person'), icon: 'user' },
            ]}
          />
        )}
        <ThemeToggle t={t} />
        <LangMenu langs={cfg.languages} locale={locale} onChange={setLocale} t={t} />
        <span class="avatar" aria-hidden="true">
          {initials}
        </span>
        <span class="user-meta">
          <b>{session.name}</b>
          <small>
            {session.provider === 'demo'
              ? t('nav.demoRole')
              : session.provider === 'link'
                ? t('nav.link')
                : `@${session.login}`}
          </small>
        </span>
        <InstallEntry t={t} />
        <Button round variant="link" icon="logout" label={t('nav.signOut')} onClick={signOut} />
      </div>
    </header>
  );
}
