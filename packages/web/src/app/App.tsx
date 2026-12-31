import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { available, makeT, pickLocale, remember } from './i18n';
import { completeSignIn, parseCallback, prepareSignIn, redirectUriOf } from '../features/auth/oauth';
import type { SignInFailure, Target } from '../features/auth/oauth.types';
import { fetchAccess } from '../features/auth/access';
import { demoSession, linkAdministers, linkRoleUnknown, resolveRoles } from '../features/auth/roles';
import type { LinkRead } from '../features/auth/roles.types';
import { sealAccess, vault } from '../features/auth/keystore';
import { releaseToken, revokeToken } from '../features/auth/tokens';
import {
  SESSION_MS,
  expiredSession,
  loadSession,
  rememberNext,
  saveSession,
  signOut as clearStored,
  takeNext,
} from '../features/auth/session';
import type { Role, Session } from '../features/auth/session.types';
import { Ctx } from './ctx';
import type { AppCtx, PersonState } from './ctx.types';
import { load, loadPerson, loadSite } from '../data/data';
import { canSave, settingsApi } from '../features/admin/shared/live';
import { parseRoute, hrefs, needsSession, routeAccess, type Route } from './route';
import { landing, recalledMode, rememberMode } from './mode';
import type { PublicConfig } from '../data/site.types';
import { decryptJSON, type LightPerson } from '@git-wrapped/core';
import type { AuthConfig } from '../data/site.types';
import { TopBar } from './TopBar';
import { Login } from '../features/auth/Login';
import { PersonHome } from '../features/home/PersonHome';
import { WrappedView } from '../features/wrapped/WrappedView';
import { Journey } from '../features/journey/Journey';
import { AdminHome } from '../features/admin/AdminHome';
import { AdminSkeleton, HomeSkeleton, TopSkeleton } from './PageSkeleton';
import { JourneySkeleton } from '../features/journey/Journey';
import { Button, EmptyState, Skeleton } from '../ui/kit';
import { Icon } from '../ui/icons';
import { PwaLayer } from '../features/pwa/Layer';
import { purgePrivateCaches } from '../features/pwa/purge';
import type { LoginNotice } from './App.types';

/** Ends the session: the token is revoked, what the page kept is forgotten and nothing personal is left in Cache Storage. */
const clearAll = (s: Session | null, auth: AuthConfig | undefined): void => {
  if (s) void revokeToken(s, auth);
  clearStored();
  void vault.clear();
  void purgePrivateCaches();
};
/** A session that takes the place of another ends the token of the first. */
const replaceSession = (next: Session, auth: AuthConfig | undefined): void => {
  const old = loadSession();
  if (old?.token && old.token !== next.token) void revokeToken(old, auth);
  saveSession(next);
};

type Boot = { cfg: PublicConfig } | { error: true };

function useHash(): string {
  const [h, setH] = useState(location.hash);
  // The address is read again once the listener is attached: a change between the first draw and the effect would otherwise be lost.
  useEffect(() => {
    const f = () => setH(location.hash);
    window.addEventListener('hashchange', f);
    f();
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return h;
}
const go = (hash: string, replace = false) => {
  if (replace)
    (history.replaceState(null, '', location.pathname + location.search + hash),
      window.dispatchEvent(new HashChangeEvent('hashchange')));
  else location.hash = hash;
};

export function App() {
  const [boot, setBoot] = useState<Boot | null>(null);
  const [locale, setLocaleState] = useState('en');
  // Read before the session is loaded, which forgets an ended one: its token is revoked once the configuration is here.
  const ended = useRef<Session | null | undefined>(undefined);
  if (ended.current === undefined) ended.current = expiredSession();
  const [session, setSession] = useState<Session | null>(() => loadSession());
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState<LoginNotice>(null);
  const [person, setPerson] = useState<PersonState>({ status: 'loading' });
  const [busy, setBusy] = useState(false);
  /** The file that, once decrypted, said its personal link also administers. Kept in memory only. */
  const [linkRead, setLinkRead] = useState<LinkRead | null>(null);
  /** A personal link that could not be opened while somebody was signed in. */
  const [badLink, setBadLink] = useState(false);
  const hash = useHash();
  const route: Route = useMemo(() => parseRoute(hash), [hash]);
  const started = useRef(false);

  const t = useMemo(() => makeT(locale), [locale]);
  const cfg = 'cfg' in (boot ?? {}) ? (boot as { cfg: PublicConfig }).cfg : null;

  // 1. Configuration, language, and the return from an OAuth provider (if this load is one).
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      let c: PublicConfig;
      try {
        c = await load<PublicConfig>('data/config.json');
      } catch {
        setBoot({ error: true });
        return;
      }
      const l = pickLocale(c.languages);
      setLocaleState(l);
      document.documentElement.lang = l;
      document.title = c.title;
      setBoot({ cfg: c });
      if (ended.current) void revokeToken(ended.current, c.auth);
      // A session entered with a link does not outlive the links.
      const stored = loadSession();
      if (c.personalLinks === false && stored?.provider === 'link') {
        clearAll(stored, c.auth);
        setSession(null);
      }
      await vault.prune();
      const cb = parseCallback(location.search);
      if (cb) {
        // The one-time code never stays in the address bar.
        history.replaceState(null, '', location.pathname + location.hash);
        setBusy(true);
        const res = await completeSignIn(cb, c.auth);
        if (res.ok) {
          // Without a key to ask for, the identity is already confirmed here.
          const s = c.encrypted && c.auth?.keyProxy ? res.session : releaseToken(res.session, c.auth);
          replaceSession(s, c.auth);
          setSession(s);
          const next = takeNext() ?? res.next;
          history.replaceState(null, '', location.pathname + (next || hrefs.home));
        } else {
          setNotice({ kind: res.reason });
          history.replaceState(null, '', location.pathname + hrefs.login);
        }
        setBusy(false);
      }
      setReady(true);
    })();
  }, []);

  const setLocale = useCallback((l: string) => {
    setLocaleState(l);
    remember(l);
    document.documentElement.lang = l;
  }, []);

  // 2. Personal links and demo roles are entries that create a session.
  // Every new address of one of them is read again: the role alone may be named like the page that was open (#/admin).
  useEffect(() => {
    if (!ready || !cfg) return;
    if (route.name === 'demo') {
      if (!cfg.demo && !cfg.demoId) {
        go(hrefs.login, true);
        return;
      }
      const s = demoSession(route.role);
      saveSession(s);
      setSession(s);
      setPerson({ status: 'loading' });
      go(route.to ?? (route.role === 'admin' ? hrefs.admin() : hrefs.home), true);
    } else if (route.name === 'link') {
      // Turned off: nothing is read with what the address brings, and it does not stay in the address bar.
      if (cfg.personalLinks === false) {
        if (loadSession()) go(hrefs.home, true);
        else {
          setNotice({ kind: 'linkOff' });
          go(hrefs.login, true);
        }
        return;
      }
      (async () => {
        try {
          const blob = await load<string>(`data/people/${encodeURIComponent(route.file)}.enc`, true);
          const file = await decryptJSON<LightPerson>(blob, route.key, route.file);
          const expiresAt = Date.now() + SESSION_MS;
          const access = await sealAccess({ file: route.file, key: route.key }, expiresAt);
          const s: Session = { provider: 'link', login: route.file, name: file.name, token: '', expiresAt, access };
          replaceSession(s, cfg.auth);
          setSession(s);
          setPerson({ status: 'loading' });
          setBadLink(false);
          const admin = !!cfg.encrypted && file.admin === true;
          setLinkRead({ file: route.file, admin });
          // Somebody sent to the sign-in from an administration address goes back to it.
          const next = admin ? takeNext() : null;
          // The key does not stay in the address bar.
          go(next?.startsWith('#/admin') ? next : hrefs.home, true);
        } catch {
          // The stored session is neither replaced nor shown as if the link had opened it: the visitor is told and chooses.
          if (loadSession()) {
            setBadLink(true);
            go(hrefs.home, true);
          } else {
            setNotice({ kind: 'badLink' });
            go(hrefs.login, true);
          }
        }
      })();
    }
  }, [ready, cfg, route.name === 'demo' || route.name === 'link' ? hash : route.name]);

  // 3. Encrypted instances: ask the key service who this account is.
  const [accessDone, setAccessDone] = useState(false);
  useEffect(() => {
    if (!ready || !cfg) return;
    setAccessDone(false);
    const s = session;
    if (
      !s ||
      s.provider === 'demo' ||
      s.provider === 'link' ||
      !cfg.encrypted ||
      !cfg.auth?.keyProxy ||
      s.access ||
      s.denied
    ) {
      setAccessDone(true);
      return;
    }
    let live = true;
    fetchAccess(cfg.auth.keyProxy, s)
      .then(async (a) => {
        const access = a ? await sealAccess(a, s.expiresAt) : null;
        if (!live) return;
        const n = releaseToken(
          { ...s, ...(access ? { access } : {}), ...(access?.file ? {} : { denied: true }) },
          cfg.auth,
        );
        saveSession(n);
        setSession(n);
        setAccessDone(true);
      })
      .catch(() => {
        if (!live) return;
        setNotice({ kind: 'keys' });
        clearAll(s, cfg.auth);
        setSession(null);
        setAccessDone(true);
      });
    return () => {
      live = false;
    };
  }, [ready, cfg, session?.login, session?.provider, session?.host]);

  const linkAdmin = linkAdministers(session, linkRead);
  // An encrypted instance draws the administration only once the administrator's entry has been decrypted.
  const wanted =
    cfg?.encrypted &&
    accessDone &&
    session &&
    session.provider !== 'demo' &&
    (session.provider === 'link' ? linkAdmin : !!session.access?.admin)
      ? session.access?.file || null
      : null;
  const [opened, setOpened] = useState<{ file: string; ok: boolean } | null>(null);
  useEffect(() => {
    if (!cfg || !session || !wanted) {
      setOpened(null);
      return;
    }
    let live = true;
    void loadSite(cfg, session).then((site) => {
      if (live) setOpened({ file: wanted, ok: !!site });
    });
    return () => {
      live = false;
    };
  }, [wanted, session?.expiresAt]);
  const adminOpened = !!wanted && opened?.file === wanted && opened.ok;
  const roles: Role[] = useMemo(
    () => (cfg && session ? resolveRoles(cfg, session, { opened: adminOpened, link: linkAdmin }) : []),
    [cfg, session, adminOpened, linkAdmin],
  );
  /** The entry of an administrator, or a personal link that may turn out to administer, is still being read. */
  const roleUnknown =
    (!!wanted && opened?.file !== wanted) || linkRoleUnknown(cfg, session, linkRead, person.status === 'loading');

  // Where the administration saves, what only changes the look (title, languages, pace) applies without waiting for a publication.
  const [look, setLook] = useState<Partial<PublicConfig>>({});
  useEffect(() => {
    if (!cfg?.settingsStore || !cfg.auth?.keyProxy || !session || !canSave(session)) return;
    let live = true;
    void settingsApi(cfg.auth.keyProxy, session)
      .look()
      .then((r) => {
        if (!live || !r.ok) return;
        const { title, languages, story } = r.data;
        setLook({
          ...(title ? { title } : {}),
          ...(languages?.length ? { languages } : {}),
          ...(story?.slide_seconds ? { slideSeconds: story.slide_seconds } : {}),
        });
      });
    return () => {
      live = false;
    };
  }, [cfg, session?.login, session?.provider]);

  const shownCfg = useMemo(() => (cfg && Object.keys(look).length ? { ...cfg, ...look } : cfg), [cfg, look]);

  // 4. The Wrapped of the signed-in person.
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!cfg || !session || !accessDone || !roles.includes('person')) return;
    let live = true;
    setPerson((p) => (p.status === 'ready' && p.live ? p : { status: 'loading' }));
    loadPerson(cfg, session).then((r) => {
      if (!live) return;
      // The key of this session is gone (signed out in another tab, or the browser dropped it): the access is asked for again.
      if (!r.ok && r.reason === 'nokey') {
        clearAll(session, cfg.auth);
        setSession(null);
        setPerson({ status: 'loading' });
        setNotice({ kind: 'expired' });
        go(hrefs.login, true);
        return;
      }
      if (session.provider === 'link')
        setLinkRead(r.ok && session.access?.file ? { file: session.access.file, admin: r.file.admin === true } : null);
      // An administrator without a Wrapped: their file only opens the administration.
      if (r.ok && r.file.noWrapped) {
        const n = { ...session, denied: true };
        saveSession(n);
        setSession(n);
        return;
      }
      if (r.ok) {
        setPerson((p) => (p.status === 'ready' && p.live ? p : { status: 'ready', file: r.file, live: false }));
      } else if (r.reason !== 'nokey') setPerson({ status: r.reason });
    });
    return () => {
      live = false;
    };
    // `expiresAt` changes when the same personal link is opened again, so that the file is read again.
  }, [
    cfg,
    session?.login,
    session?.provider,
    session?.host,
    session?.expiresAt,
    accessDone,
    roles.includes('person'),
    nonce,
  ]);

  // A token that expires ends the session and asks for the access again; nothing is left half working.
  useEffect(() => {
    if (!session) return;
    const ms = session.expiresAt - Date.now();
    const id = window.setTimeout(
      () => {
        clearAll(session, cfg?.auth);
        setSession(null);
        setPerson({ status: 'loading' });
        setNotice({ kind: 'expired' });
        go(hrefs.login, true);
      },
      Math.max(0, Math.min(ms, 2 ** 31 - 1)),
    );
    return () => clearTimeout(id);
  }, [session?.expiresAt, session?.login]);

  // 5. Routing rules.
  useEffect(() => {
    if (!ready || !cfg || busy || !accessDone) return;
    if (route.name === 'demo' || route.name === 'link') return;
    if (!session) {
      if (needsSession(route)) {
        rememberNext(hash);
        go(hrefs.login, true);
      } else if (route.name === 'root') go(hrefs.login, true);
      return;
    }
    if (!roles.length || (roleUnknown && (route.name === 'admin' || route.name === 'root' || route.name === 'login')))
      return;
    if (route.name === 'root' || route.name === 'login') {
      go(takeNext() ?? landing(roles, recalledMode()), true);
      return;
    }
    const access = routeAccess(route, roles);
    if (!access.ok) go(access.to, true);
    else if (route.name === 'admin') rememberMode('admin');
    else if (route.name === 'home' || route.name === 'journey' || route.name === 'wrapped') rememberMode('person');
  }, [
    ready,
    cfg,
    busy,
    accessDone,
    session,
    roles.join(),
    roleUnknown,
    route.name,
    route.name === 'admin' ? route.page : '',
  ]);

  const signOut = useCallback(() => {
    clearAll(session, cfg?.auth);
    setSession(null);
    setLinkRead(null);
    setBadLink(false);
    setPerson({ status: 'loading' });
    setNotice(null);
    go(hrefs.login, true);
  }, [session, cfg]);
  // Going anywhere else also closes the notice.
  useEffect(() => {
    if (route.name !== 'home' && route.name !== 'link') setBadLink(false);
  }, [route.name]);
  const signIn = useCallback(
    async (target: Target, o: { scope?: string; next?: string } = {}) => {
      if (!cfg?.auth) return;
      try {
        const url = await prepareSignIn(cfg.auth, target, {
          scope: o.scope,
          next: o.next ?? hrefs.home,
          redirectUri: redirectUriOf(location),
        });
        location.assign(url);
      } catch {
        setNotice({ kind: 'config' });
      }
    },
    [cfg],
  );

  /** The shape of the page that is coming, so that nothing jumps when it arrives. */
  const skeleton = (name: string, welcome = false) => {
    if (
      route.name === 'admin' ||
      (route.name !== 'home' &&
        route.name !== 'journey' &&
        route.name !== 'wrapped' &&
        session?.access?.admin &&
        recalledMode() === 'admin')
    )
      return (
        <AdminSkeleton
          t={t}
          name={name}
          title={cfg?.title ?? document.title}
          period={cfg?.period ?? '0000'}
          people={cfg?.people ?? 0}
        />
      );
    if (route.name === 'journey')
      return (
        <div class="container page jx-page">
          <JourneySkeleton />
        </div>
      );
    return <HomeSkeleton t={t} name={name} welcome={welcome} />;
  };

  if (!boot) {
    return session && route.name !== 'login' ? (
      <>
        <TopSkeleton wide={route.name === 'admin'} />
        <main>{skeleton(session.name)}</main>
      </>
    ) : (
      <div class="boot">
        <Skeleton lines={4} />
      </div>
    );
  }
  if ('error' in boot) {
    const es = /^es/i.test(navigator.language);
    return (
      <div class="boot">
        <EmptyState icon="alert" title={es ? 'No se encontraron datos' : 'No data found'}>
          {es
            ? 'Ejecuta primero git-wrapped build y publica la carpeta resultante.'
            : 'Run git-wrapped build first and publish the folder it creates.'}
        </EmptyState>
      </div>
    );
  }
  const c = shownCfg ?? boot.cfg;
  const base = { cfg: c, t, locale, setLocale, signOut, signIn };

  // Not signed in: the login is the only screen.
  if (!session || !ready) {
    return (
      <Ctx.Provider value={null}>
        <Login
          cfg={c}
          t={t}
          locale={locale}
          setLocale={setLocale}
          busy={busy || !ready}
          notice={notice}
          dismiss={() => setNotice(null)}
          signIn={signIn}
          onLink={(h) => go(h)}
        />
        <PwaLayer t={t} name={c.title} routeName={route.name} signedIn={false} />
      </Ctx.Provider>
    );
  }
  const value: AppCtx = {
    ...base,
    session,
    roles,
    person,
    setLive: (f) => setPerson({ status: 'ready', file: f, live: true }),
    reloadPerson: () => setNonce((n) => n + 1),
  };
  const body = (() => {
    if (badLink) {
      const name = person.status === 'ready' ? person.file.name : session.name;
      return (
        <div class="container page">
          <div role="alert">
            <EmptyState
              icon="alert"
              title={t('linkbad.title')}
              actions={
                <>
                  <Button variant="primary" onClick={() => setBadLink(false)}>
                    {t('linkbad.keep', { name })}
                  </Button>
                  <Button variant="outline" icon="logout" onClick={signOut}>
                    {t('nav.signOut')}
                  </Button>
                </>
              }
            >
              {t('linkbad.text', { name })}
            </EmptyState>
          </div>
        </div>
      );
    }
    if (!accessDone) return skeleton(session.name);
    if (!roles.length && roleUnknown) return skeleton(session.name);
    // A key service that still holds the accounts of an older build gives an administrator the role and no key to read with.
    if (!roles.length)
      return (
        <div class="container page">
          <EmptyState
            icon="lock"
            title={t('noaccess.title')}
            actions={
              <Button variant="primary" icon="logout" onClick={signOut}>
                {t('nav.signOut')}
              </Button>
            }
          >
            {c.encrypted && session.access?.admin && !session.access.file
              ? t('noaccess.oldAccounts')
              : t('noaccess.text', { login: session.provider === 'bitbucket' ? session.name : session.login })}
          </EmptyState>
        </div>
      );
    if (route.name === 'admin')
      return roles.includes('admin') ? <AdminHome page={route.page} sub={route.sub} /> : skeleton(session.name);
    if (!roles.includes('person')) return skeleton(session.name);
    if (route.name === 'wrapped') return <WrappedView year={route.year} start={route.start} />;
    if (route.name === 'journey') return <Journey />;
    return <PersonHome />;
  })();
  return (
    <Ctx.Provider value={value}>
      <a
        class="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        {t('app.skip')}
      </a>
      {c.demo && (
        <div class="banner" role="note">
          <Icon name="info" size={16} />
          {t('app.demoBanner')}
        </div>
      )}
      <TopBar route={route} />
      <main id="main" tabIndex={-1}>
        {body}
      </main>
      <PwaLayer t={t} name={c.title} routeName={route.name} signedIn />
    </Ctx.Provider>
  );
}
