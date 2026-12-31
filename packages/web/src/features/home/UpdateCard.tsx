import { useRef, useState } from 'preact/hooks';
import { GITHUB_PRIVATE_SCOPE } from '../auth/oauth';
import { hasScope, isAppToken } from '../auth/session';
import { addTokens } from '../../utils/tokens';
import { useApp } from '../../app/ctx';
import { buildLive } from '../../data/live';
import { hrefs } from '../../app/route';
import { Alert, Badge, Button, Card, LinkButton } from '../../ui/kit';
import { TokenInput } from '../../ui/tokens';

/** What GitHub accepts as the name of an organisation. */
const ORG = /^[a-z\d][a-z\d-]{0,38}$/i;

type State =
  { s: 'idle' } | { s: 'running' } | { s: 'done'; years: number; key: string } | { s: 'error'; auth: boolean };

/** Recomputes the Wrapped in the browser from the sign-in token. GitHub only; nothing is stored. */
export function UpdateCard() {
  const { cfg, session, t, setLive, signIn } = useApp();
  const [st, setSt] = useState<State>({ s: 'idle' });
  const [log, setLog] = useState<string[]>([]);
  const [orgs, setOrgs] = useState<string[]>([]);
  const typed = useRef('');
  const aborted = useRef(false);
  const github = session.provider === 'github';
  const priv = hasScope(session, 'repo');
  const app = isAppToken(session);

  const check = (name: string) => (ORG.test(name) ? null : t('home.update.orgsBad'));

  const run = async () => {
    aborted.current = false;
    setLog([]);
    setSt({ s: 'running' });
    try {
      // What is written and not yet added counts too.
      const list = addTokens(typed.current, orgs, true, check).values;
      const file = await buildLive(session.token, {
        timezone: cfg.timezone,
        rollover: cfg.rollover,
        years: cfg.years,
        publishOn: cfg.publishOn,
        orgs: list,
        onProgress: (m) => setLog((l) => [...l.slice(-5), m]),
      });
      setLive(file);
      setSt({ s: 'done', years: Object.keys(file.bundles).length, key: file.current });
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      setSt({ s: 'error', auth: /\b401\b|\b403\b|Bad credentials/i.test(msg) });
    }
  };

  // Only somebody signed in with GitHub can update here; a demonstration has nothing to update.
  if (!github || cfg.demo) return null;

  return (
    <Card title={t('home.update.title')} id="update">
      <p class="muted">{t('home.update.text')}</p>
      <div class="update-actions">
        <Button variant="outline" icon="refresh" busy={st.s === 'running'} onClick={run}>
          {t('home.update.run')}
        </Button>
        {app ? null : priv ? (
          <Badge tone="success">{t('home.update.privateOn')}</Badge>
        ) : (
          <Button
            variant="link"
            icon="lock"
            onClick={() => void signIn({ provider: 'github' }, { scope: GITHUB_PRIVATE_SCOPE, next: hrefs.home })}
          >
            {t('home.update.private')}
          </Button>
        )}
      </div>
      {app ? (
        <p class="form-hint">{t('home.update.appHint')}</p>
      ) : (
        !priv && <p class="form-hint">{t('home.update.privateHint')}</p>
      )}
      <details class="advanced">
        <summary>{t('home.update.orgs')}</summary>
        <TokenInput
          label={t('home.update.orgsLabel')}
          hint={t('home.update.orgsHint')}
          values={orgs}
          onChange={setOrgs}
          validate={check}
          removeLabel={(name) => t('home.update.orgsRemove', { name })}
          onText={(v) => {
            typed.current = v;
          }}
        />
      </details>
      {st.s === 'running' && (
        <div class="progress-log" role="status" aria-live="polite">
          <p>
            <span class="spinner" aria-hidden="true" /> {t('home.update.working')}
          </p>
          <ul>
            {log.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </div>
      )}
      {st.s === 'done' && (
        <Alert
          tone="success"
          title={t('home.update.done')}
          actions={
            st.years > 0 ? (
              <LinkButton size="sm" variant="outline" href={hrefs.wrapped(st.key)}>
                {t('home.update.open')}
              </LinkButton>
            ) : undefined
          }
        >
          {t('home.update.doneText', { n: st.years })}
        </Alert>
      )}
      {st.s === 'error' && (
        <Alert
          tone="danger"
          title={t('home.update.failed')}
          actions={
            st.auth ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void signIn({ provider: 'github' }, { next: hrefs.home })}
              >
                {t('home.update.reauth')}
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={run}>
                {t('home.update.retry')}
              </Button>
            )
          }
        >
          {t(st.auth ? 'home.update.failedAuth' : 'home.update.failedText')}
        </Alert>
      )}
    </Card>
  );
}
