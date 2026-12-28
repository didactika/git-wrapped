import { available } from '../i18n';
import { useApp } from '../ctx';
import { hrefs, type Route } from '../route';
import { Button, Segmented } from '../ui/kit';
import { Icon } from '../ui/icons';

export function TopBar({ route }: { route: Route }) {
  const { cfg, t, locale, setLocale, session, roles, signOut } = useApp();
  const langs = cfg.languages.filter((l) => available.includes(l));
  const active = route.name === 'admin' ? 'admin' : 'person';
  const initials = session.name.replace(/\(.*?\)/g, '').trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? '').join('').toUpperCase() || '?';
  return (
    <header class="topbar">
      <div class="container topbar-in">
        <a class="brand" href={roles.includes('person') ? hrefs.home : hrefs.admin()}><span class="brand-mark" aria-hidden="true"><Icon name="sparkle" size={16} /></span><span class="brand-name">{cfg.title}</span></a>
        <span class="topbar-gap" />
        {roles.length > 1 && (
          <Segmented label={t('nav.roles')} value={active} onChange={(r) => { location.hash = r === 'admin' ? hrefs.admin() : hrefs.home; }}
            options={[{ value: 'person', label: t('nav.person'), icon: 'user' }, { value: 'admin', label: t('nav.admin'), icon: 'shield' }]} />
        )}
        {langs.length > 1 && (
          <select class="form-select form-select-sm lang" aria-label={t('app.language')} value={locale} onChange={(e) => setLocale((e.target as HTMLSelectElement).value)}>
            {langs.map((l) => <option key={l} value={l}>{l.toUpperCase()}</option>)}
          </select>
        )}
        <span class="avatar" aria-hidden="true">{initials}</span>
        <span class="user-meta"><b>{session.name}</b><small>{session.provider === 'demo' ? t('nav.demoRole') : session.provider === 'link' ? t('nav.link') : `@${session.login}`}</small></span>
        <Button round variant="link" icon="logout" label={t('nav.signOut')} onClick={signOut} />
      </div>
    </header>
  );
}
