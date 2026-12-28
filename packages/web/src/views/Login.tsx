import { useState } from 'preact/hooks';
import type { TFn } from '@git-wrapped/core';
import type { LoginNotice } from '../App';
import { visibleProviders } from '../auth/providers';
import { demoRoles } from '../auth/providers';
import type { Target } from '../auth/oauth';
import { soundtrack } from '../audio/soundtrack';
import { available } from '../i18n';
import { extractLinkHash } from '../route';
import type { PublicConfig } from '../types';
import { Alert, Button, Skeleton } from '../ui/kit';
import { Icon } from '../ui/icons';
import { TextField } from '../ui/inputs';
import { LoginHero } from './home/LoginHero';
import { LoginScene } from './home/LoginScene';

interface Props { cfg: PublicConfig; t: TFn; locale: string; setLocale: (l: string) => void; busy: boolean; notice: LoginNotice; dismiss: () => void; signIn: (t: Target) => Promise<void>; onLink: (hash: string) => void }

/** The only screen before signing in. What it offers comes from the configuration: the providers that are switched on and, in a demo, the roles to enter as. */
export function Login({ cfg, t, locale, setLocale, busy, notice, dismiss, signIn, onLink }: Props) {
  const providers = visibleProviders(cfg.auth);
  const roles = demoRoles(cfg);
  const langs = cfg.languages.filter((l) => available.includes(l));
  const [link, setLink] = useState('');
  const [linkErr, setLinkErr] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const open = (e: Event) => {
    e.preventDefault();
    const h = extractLinkHash(link);
    if (h) { setLinkErr(false); soundtrack.start(); onLink(h); } else setLinkErr(true);
  };
  const start = (p: (typeof providers)[number]) => { soundtrack.start(); setPending(p.id); void signIn(p.type === 'github' ? { provider: 'github' } : { provider: 'gitlab', host: p.host as string }).finally(() => setPending(null)); };
  const enter = (role: 'person' | 'admin') => { soundtrack.start(); location.hash = `#/demo/${role}`; };
  const none = !providers.length && !roles.length;
  const words = t('login.headline').split(' ');
  return (
    <div class="login">
      <LoginScene />
      {cfg.demo && <div class="banner" role="note"><Icon name="info" size={16} />{t('app.demoBanner')}</div>}
      <header class="container login-top">
        <span class="brand"><span class="brand-mark" aria-hidden="true"><Icon name="sparkle" size={16} /></span><span class="brand-name">{cfg.title}</span></span>
        {langs.length > 1 && (
          <select class="form-select form-select-sm lang" aria-label={t('app.language')} value={locale} onChange={(e) => setLocale((e.target as HTMLSelectElement).value)}>
            {langs.map((l) => <option key={l} value={l}>{l.toUpperCase()}</option>)}
          </select>
        )}
      </header>
      <main id="main" class="container login-grid" tabIndex={-1}>
        <section class="login-intro">
          <p class="eyebrow">{cfg.period}</p>
          <h1 aria-label={t('login.headline')}>{words.map((w, i) => <span key={i} class={`word${i >= words.length - 2 ? ' accent' : ''}`} style={{ '--w': i }} aria-hidden="true">{w}</span>)}</h1>
          <p class="lede">{t('login.lead')}</p>
          <ul class="feature-list">
            <li style={{ '--i': 0 }}><Icon name="play" size={16} /><span>{t('login.f1')}</span></li>
            <li style={{ '--i': 1 }}><Icon name="chart" size={16} /><span>{t('login.f2')}</span></li>
            <li style={{ '--i': 2 }}><Icon name="lock" size={16} /><span>{t('login.f3')}</span></li>
          </ul>
          <LoginHero t={t} year={cfg.period.slice(0, 4)} locale={locale} />
        </section>
        <section class="card login-card" aria-labelledby="login-h">
          <div class="card-body">
            <h2 id="login-h" class="card-title">{t('login.title')}</h2>
            <p class="muted">{t(roles.length && providers.length ? 'login.subDemo' : 'login.sub')}</p>
            {busy && <div class="login-busy"><Skeleton lines={2} /><span class="sr">{t('login.working')}</span></div>}
            {notice && (
              <Alert tone={notice.kind === 'denied' ? 'info' : 'danger'} title={t(`login.err.${notice.kind}.title`)} actions={<Button size="sm" variant="link" onClick={dismiss}>{t('login.dismiss')}</Button>}>{t(`login.err.${notice.kind}.text`)}</Alert>
            )}
            {!busy && (
              <div class="login-actions">
                {providers.map((p, i) => (
                  <Button key={p.id} size="lg" variant={i === 0 ? 'primary' : 'outline'} icon={p.type} busy={pending === p.id} onClick={() => start(p)}>
                    {p.label || (p.type === 'github' ? t('login.github') : t('login.gitlab', { host: p.host as string }))}
                  </Button>
                ))}
                {providers.length > 0 && <p class="form-hint login-scope"><Icon name="lock" size={14} />{t('login.scope')}</p>}
                {roles.length > 0 && (
                  <div class="login-demo">
                    <p class="eyebrow">{t('login.demo.title')}</p>
                    {roles.map((r, i) => <Button key={r} size="lg" variant={!providers.length && i === 0 ? 'primary' : 'outline'} icon={r === 'person' ? 'user' : 'shield'} onClick={() => enter(r)}>{t(`login.demo.${r}`)}</Button>)}
                    <p class="form-hint">{t('login.demo.note')}</p>
                  </div>
                )}
                {none && <Alert tone="warning" title={t('login.none.title')}>{t('login.none.text')}</Alert>}
              </div>
            )}
            {!busy && (
              <details class="login-link" open={notice?.kind === 'badLink' || undefined}>
                <summary>{t('login.link.open')}</summary>
                <form onSubmit={open} class="login-link-form">
                  <TextField label={t('login.link.label')} value={link} onInput={setLink} error={linkErr ? t('login.link.bad') : null} placeholder="https://…/#u=…&k=…" />
                  <Button variant="outline" type="submit">{t('login.link.go')}</Button>
                </form>
              </details>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
