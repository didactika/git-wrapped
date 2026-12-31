import { useState } from 'preact/hooks';
import type { TFn } from '@git-wrapped/core';
import type { LoginNotice } from '../../app/App.types';
import { demoRoles, visibleProviders } from './providers';
import type { Provider } from './providers.types';
import { targetOf } from './oauth';
import type { Target } from './oauth.types';
import type { PublicConfig } from '../../data/site.types';
import { BrandMark } from '../../ui/Brand';
import { LangMenu, ThemeToggle } from '../../ui/Pickers';
import { Alert, Button } from '../../ui/kit';
import { Icon } from '../../ui/icons';
import { LinkDialog } from './LinkDialog';
import { LoginHero } from './LoginHero';
import { LoginScene } from './LoginScene';

interface Props {
  cfg: PublicConfig;
  t: TFn;
  locale: string;
  setLocale: (l: string) => void;
  busy: boolean;
  notice: LoginNotice;
  dismiss: () => void;
  signIn: (t: Target) => Promise<void>;
  onLink: (hash: string) => void;
}

/** The only screen before signing in. What it offers comes from the configuration: the providers that are switched on and, in a demo, the roles to enter as. */
export function Login({ cfg, t, locale, setLocale, busy, notice, dismiss, signIn, onLink }: Props) {
  const providers = visibleProviders(cfg.auth);
  const roles = demoRoles(cfg);
  // «demo» says the whole site is invented; «demoId» alone, that one example person sits beside real people.
  const mixed = !cfg.demo && !!cfg.demoId;
  const [pending, setPending] = useState<string | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const start = (p: Provider) => {
    setPending(p.id);
    void signIn(targetOf(p)).finally(() => setPending(null));
  };
  const enter = (role: 'person' | 'admin') => {
    location.hash = `#/demo/${role}`;
  };
  const none = !providers.length && !roles.length;
  // A demonstration has nobody to send a link to: its visitors enter with a role.
  const links = cfg.personalLinks !== false && !cfg.demo;
  // Without providers, an encrypted site is entered with the personal link; otherwise it cannot be entered at all.
  const linkOnly = none && cfg.encrypted && links;
  const closed = none && !linkOnly;
  const words = t('login.headline').split(' ');
  return (
    <div class="login">
      <LoginScene />
      {cfg.demo && (
        <div class="banner" role="note">
          <Icon name="info" size={16} />
          {t('app.demoBanner')}
        </div>
      )}
      <header class="container login-top">
        <span class="brand">
          <span class="brand-mark">
            <BrandMark size={34} />
          </span>
          <span class="brand-name">{cfg.title}</span>
        </span>
        <div class="login-tools">
          <ThemeToggle t={t} />
          <LangMenu langs={cfg.languages} locale={locale} onChange={setLocale} t={t} />
        </div>
      </header>
      <main id="main" class="container login-grid" tabIndex={-1}>
        <section class="login-intro">
          <p class="login-eyebrow">
            <Icon name="sparkle" size={14} />
            {cfg.period}
          </p>
          <h1 aria-label={t('login.headline')}>
            {words.map((w, i) => (
              <span
                key={i}
                class={`word${i === words.length - 1 ? ' accent' : ''}`}
                style={{ '--w': i }}
                aria-hidden="true"
              >
                {w}
              </span>
            ))}
          </h1>
          <p class="lede">{t('login.lead')}</p>
          <ul class="feature-list">
            <li style={{ '--i': 0 }} data-tone="1">
              <Icon name="play" size={15} />
              <span>{t('login.f1')}</span>
            </li>
            <li style={{ '--i': 1 }} data-tone="3">
              <Icon name="chart" size={15} />
              <span>{t('login.f2')}</span>
            </li>
            <li style={{ '--i': 2 }} data-tone="4">
              <Icon name="lock" size={15} />
              <span>{t('login.f3')}</span>
            </li>
          </ul>
        </section>
        <LoginHero t={t} year={cfg.period.slice(0, 4)} locale={locale} />
        <section class="card login-card" aria-labelledby="login-h">
          <div class="card-body">
            <div class="login-head">
              <h2 id="login-h" class="card-title">
                {t('login.title')}
              </h2>
              {!closed && (
                <p class="muted">
                  {t(
                    linkOnly
                      ? 'login.linkOnly.sub'
                      : roles.length && providers.length
                        ? mixed
                          ? 'login.subMixed'
                          : 'login.subDemo'
                        : 'login.sub',
                  )}
                </p>
              )}
            </div>
            {busy && (
              <div class="login-busy" role="status">
                <span class="spinner" aria-hidden="true" />
                <span>{t('login.working')}</span>
              </div>
            )}
            {notice && (
              <Alert
                tone={notice.kind === 'denied' || notice.kind === 'linkOff' ? 'info' : 'danger'}
                title={t(`login.err.${notice.kind}.title`)}
                actions={
                  <span class="login-alert-actions">
                    {notice.kind === 'badLink' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          dismiss();
                          setLinkOpen(true);
                        }}
                      >
                        {t('login.link.retry')}
                      </Button>
                    )}
                    <Button size="sm" variant="link" onClick={dismiss}>
                      {t('login.dismiss')}
                    </Button>
                  </span>
                }
              >
                {t(`login.err.${notice.kind}.text`)}
              </Alert>
            )}
            {!busy && (
              <div class="login-actions">
                {providers.map((p, i) => (
                  <button
                    type="button"
                    key={p.id}
                    class={`btn btn-lg login-provider ${i === 0 ? 'is-first' : ''}`}
                    data-type={p.type}
                    aria-busy={pending === p.id || undefined}
                    disabled={pending !== null}
                    onClick={() => start(p)}
                  >
                    <span class="lp-icon">
                      {pending === p.id ? (
                        <span class="spinner" aria-hidden="true" />
                      ) : (
                        <Icon name={p.type} size={20} />
                      )}
                    </span>
                    <span class="lp-label">{p.label || providerLabel(p, t)}</span>
                    <Icon name="arrow" size={18} class="lp-go" />
                  </button>
                ))}
                {providers.length > 0 && (
                  <p class="form-hint login-scope">
                    <Icon name="lock" size={14} />
                    {t('login.scope')}
                  </p>
                )}
                {roles.length > 0 && (
                  <div class="login-demo">
                    {providers.length > 0 && (
                      <p class="login-or">
                        <span>{t('login.or')}</span>
                      </p>
                    )}
                    <p class="eyebrow">{t('login.demo.title')}</p>
                    <div class="login-tiles">
                      {roles.map((r) => (
                        <button
                          type="button"
                          key={r}
                          class="login-tile"
                          data-tone={r === 'person' ? 1 : 2}
                          onClick={() => enter(r)}
                        >
                          <span class="lt-icon">
                            <Icon name={r === 'person' ? 'user' : 'shield'} size={18} />
                          </span>
                          <span class="lt-title">{t(`login.demo.${r}`)}</span>
                          <span class="lt-hint">{t(`login.demo.${r}Hint`)}</span>
                        </button>
                      ))}
                    </div>
                    <p class="form-hint">
                      {t(
                        !mixed ? 'login.demo.note' : cfg.publicData ? 'login.demo.notePublic' : 'login.demo.noteMixed',
                      )}
                    </p>
                  </div>
                )}
                {linkOnly && (
                  <>
                    <button
                      type="button"
                      class="btn btn-lg login-provider is-first"
                      onClick={() => setLinkOpen(true)}
                      aria-haspopup="dialog"
                    >
                      <span class="lp-icon">
                        <Icon name="link" size={20} />
                      </span>
                      <span class="lp-label">{t('login.link.open')}</span>
                      <Icon name="arrow" size={18} class="lp-go" />
                    </button>
                    <p class="form-hint login-scope">
                      <Icon name="lock" size={14} />
                      {t('login.linkOnly.hint')}
                    </p>
                  </>
                )}
                {closed && (
                  <Alert tone="info" title={t('login.closed.title')}>
                    {t('login.closed.text')}
                  </Alert>
                )}
              </div>
            )}
            {!busy && !none && links && (
              <button type="button" class="login-link" onClick={() => setLinkOpen(true)} aria-haspopup="dialog">
                <Icon name="link" size={16} />
                {t('login.link.open')}
              </button>
            )}
          </div>
        </section>
      </main>
      {linkOpen && (
        <LinkDialog
          t={t}
          onClose={() => setLinkOpen(false)}
          onLink={(h) => {
            setLinkOpen(false);
            onLink(h);
          }}
        />
      )}
    </div>
  );
}

const NAMES: Record<string, string> = {
  gitea: 'Gitea',
  forgejo: 'Forgejo',
  codeberg: 'Codeberg',
  bitbucket: 'Bitbucket',
  'azure-devops': 'Azure DevOps',
};
/** The button text when the administrator wrote none. */
export function providerLabel(p: Pick<Provider, 'type' | 'host'>, t: TFn): string {
  if (p.type === 'github') return t('login.github');
  if (p.type === 'gitlab') return t('login.gitlab', { host: p.host as string });
  return p.host
    ? t('login.genericHost', { name: NAMES[p.type] ?? p.type, host: p.host })
    : t('login.generic', { name: NAMES[p.type] ?? p.type });
}
