import { useEffect, useRef, useState } from 'preact/hooks';
import { useApp } from '../../app/ctx';
import { ADMIN_PAGES, hrefs, type AdminPage } from '../../app/route';
import { Button } from '../../ui/kit';
import { Drawer } from '../../ui/overlay';
import { Icon, type IconName } from '../../ui/icons';
import { Changes } from './changes/Changes';
import { History } from './changes/History';
import { SaveNotice, SavePill } from './shared/SaveStatus';
import { Dashboard } from './dashboard/Dashboard';
import { DataPage } from './sources/DataPage';
import { SettingsPage } from './settings/SettingsPage';
import { cx } from '../../utils/cx';
import { People } from './people/PeoplePage';
import { SignInPage } from './sign-in/SignInPage';
import { AdminProvider, useAdmin } from './shared/state';
import { Studio } from './studio/Studio';
import { SyncPage } from './sync/SyncPage';
import { YearsPage } from './years/YearsPage';

const GROUPS: { id: string; items: { id: AdminPage; icon: IconName }[] }[] = [
  { id: 'overview', items: [{ id: 'dashboard', icon: 'dashboard' }] },
  { id: 'team', items: [{ id: 'people', icon: 'users' }] },
  {
    id: 'wrapped',
    items: [
      { id: 'data', icon: 'sliders' },
      { id: 'years', icon: 'calendar' },
      { id: 'settings', icon: 'sparkle' },
      { id: 'studio', icon: 'award' },
    ],
  },
  { id: 'access', items: [{ id: 'signin', icon: 'lock' }] },
  {
    id: 'operations',
    items: [
      { id: 'sync', icon: 'refresh' },
      { id: 'changes', icon: 'pr' },
    ],
  },
];
const ICON: Record<AdminPage, IconName> = Object.fromEntries(
  GROUPS.flatMap((g) => g.items.map((i) => [i.id, i.icon])),
) as Record<AdminPage, IconName>;
const GROUP_OF: Record<AdminPage, string> = Object.fromEntries(
  GROUPS.flatMap((g) => g.items.map((i) => [i.id, g.id])),
) as Record<AdminPage, string>;
/** The five destinations of the bottom bar on narrow screens; the rest are under «More». */
const BOTTOM: AdminPage[] = ['dashboard', 'people', 'data', 'sync'];

const NAV = 'gw:admin-nav';
const readCollapsed = (): boolean => {
  try {
    return localStorage.getItem(NAV) === 'collapsed';
  } catch {
    return false;
  }
};

export function AdminHome({ page, sub }: { page: AdminPage; sub: string | null }) {
  return (
    <AdminProvider>
      <Shell page={page} sub={sub} />
    </AdminProvider>
  );
}

function Shell({ page, sub }: { page: AdminPage; sub: string | null }) {
  const { t, cfg } = useApp();
  const a = useAdmin();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [more, setMore] = useState(false);
  const main = useRef<HTMLDivElement>(null);
  // Where the administration saves by itself nothing waits to be applied: that destination is the history.
  const stored = !!a.saving;
  const pending = stored ? 0 : a.ops.length;
  const navName = (id: AdminPage) => (id === 'changes' && stored ? t('adm.live.history') : t(`adm.nav.${id}`));
  const navIcon = (id: AdminPage): IconName => (id === 'changes' && stored ? 'clock' : ICON[id]);

  // A page change moves the reading position and the focus to the new title, so a keyboard or a screen reader starts there.
  useEffect(() => {
    window.scrollTo({ top: 0 });
    const h = main.current?.querySelector<HTMLElement>('[data-page-title]');
    h?.focus({ preventScroll: true });
    setMore(false);
  }, [page]);
  useEffect(() => {
    document.title = `${navName(page)} · ${t('adm.title')} · ${cfg.title}`;
  }, [page, t, cfg.title, stored]);

  // Undo and redo with the usual keys, except while a text is being written (where they edit the text).
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(input|textarea|select)$/i.test(el.tagName))) return;
      if (document.documentElement.classList.contains('has-overlay')) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        a.undo();
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        a.redo();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [a.undo, a.redo]);

  const toggle = () => {
    const n = !collapsed;
    setCollapsed(n);
    try {
      localStorage.setItem(NAV, n ? 'collapsed' : 'open');
    } catch {
      /* not remembered */
    }
  };
  const fold = t(collapsed ? 'adm.nav.expand' : 'adm.nav.collapse');
  const link = (id: AdminPage, o: { bottom?: boolean; label?: boolean } = {}) => (
    <a
      key={id}
      href={hrefs.admin(id)}
      class={cx(o.bottom ? 'bnav-link' : 'snav-link', id === page && 'is-current')}
      aria-current={id === page ? 'page' : undefined}
      title={collapsed && !o.bottom ? navName(id) : undefined}
    >
      <Icon name={navIcon(id)} size={o.bottom ? 22 : 18} />
      <span class="snav-label">{o.bottom && id === 'data' ? t('adm.nav.dataShort') : navName(id)}</span>
      {id === 'changes' && pending > 0 && (
        <span class="snav-count" aria-label={t('adm.changes.count', { n: pending })}>
          {pending}
        </span>
      )}
    </a>
  );
  return (
    <div class={cx('adm', collapsed && 'is-collapsed')}>
      <nav class="snav" id="adm-nav" aria-label={t('adm.title')}>
        <button
          type="button"
          class="snav-fold"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-controls="adm-nav"
          aria-label={fold}
          title={fold}
        >
          <Icon name="panel" size={18} />
        </button>
        {GROUPS.map((g) => (
          <div key={g.id} class="snav-group">
            <p class="snav-title">{t(`adm.group.${g.id}`)}</p>
            {g.items.map((i) => link(i.id))}
          </div>
        ))}
      </nav>
      <div class="adm-main" ref={main}>
        <div class="adm-bar">
          <nav class="crumbs" aria-label={t('adm.breadcrumb')}>
            <ol>
              <li>
                <a href={hrefs.admin()}>{t('adm.title')}</a>
              </li>
              {page !== 'dashboard' && (
                <li class="crumb-group">
                  <span>{t(`adm.group.${GROUP_OF[page]}`)}</span>
                </li>
              )}
              {page !== 'dashboard' && (
                <li aria-current={sub ? undefined : 'page'}>
                  {sub ? <a href={hrefs.admin(page)}>{navName(page)}</a> : navName(page)}
                </li>
              )}
              {sub && (
                <li aria-current="page" class="crumb-sub">
                  {sub === 'new' ? t('adm.crumb.new') : sub}
                </li>
              )}
            </ol>
          </nav>
          <div class="adm-tools">
            {stored ? (
              <SavePill />
            ) : (
              <>
                <Button
                  round
                  variant="link"
                  icon="undo"
                  label={t('adm.undo')}
                  title={t('adm.undo')}
                  disabled={!a.canUndo}
                  onClick={a.undo}
                />
                <Button
                  round
                  variant="link"
                  icon="redo"
                  label={t('adm.redo')}
                  title={t('adm.redo')}
                  disabled={!a.canRedo}
                  onClick={a.redo}
                />
                <a
                  class={cx('pending-pill', pending > 0 && 'has-changes')}
                  href={hrefs.admin('changes')}
                  aria-label={pending ? t('adm.changes.pill', { n: pending }) : t('adm.changes.none')}
                >
                  <Icon name="pr" size={16} />
                  <span>{pending > 0 ? t('adm.changes.pill', { n: pending }) : t('adm.changes.none')}</span>
                </a>
              </>
            )}
          </div>
        </div>
        {stored && (
          <div class="adm-stack save-notice">
            <SaveNotice />
          </div>
        )}
        <div class="adm-page" key={page}>
          {page === 'dashboard' && <Dashboard />}
          {page === 'people' && <People sub={sub} />}
          {page === 'data' && <DataPage />}
          {page === 'years' && <YearsPage />}
          {page === 'settings' && <SettingsPage />}
          {page === 'studio' && <Studio sub={sub} />}
          {page === 'signin' && <SignInPage sub={sub} />}
          {page === 'sync' && <SyncPage />}
          {page === 'changes' && (stored ? <History /> : <Changes />)}
        </div>
      </div>
      <nav class="bnav" aria-label={t('adm.title')}>
        {BOTTOM.map((id) => link(id, { bottom: true }))}
        <button
          type="button"
          class={cx('bnav-link', !BOTTOM.includes(page) && 'is-current')}
          aria-haspopup="dialog"
          onClick={() => setMore(true)}
        >
          <Icon name="menu" size={22} />
          <span class="snav-label">{t('adm.nav.more')}</span>
          {pending > 0 && <span class="snav-count">{pending}</span>}
        </button>
      </nav>
      {more && (
        <Drawer title={t('adm.title')} closeLabel={t('ui.close')} onClose={() => setMore(false)}>
          <div class="more-list">
            {GROUPS.map((g) => (
              <div key={g.id}>
                <p class="snav-title">{t(`adm.group.${g.id}`)}</p>
                {g.items.map((i) => (
                  <a
                    key={i.id}
                    href={hrefs.admin(i.id)}
                    class={cx('more-link', i.id === page && 'is-current')}
                    onClick={() => setMore(false)}
                  >
                    <Icon name={navIcon(i.id)} size={20} />
                    {navName(i.id)}
                    {i.id === 'changes' && pending > 0 && <span class="snav-count">{pending}</span>}
                  </a>
                ))}
              </div>
            ))}
          </div>
        </Drawer>
      )}
      <div class="toasts" role="region" aria-label={t('adm.toasts')} aria-live="polite">
        {a.toasts.map((x) => (
          <div key={x.id} class="adm-toast">
            <Icon name="check" size={16} />
            <span>{x.text}</span>
            {x.undo && (
              <button
                type="button"
                class="btn btn-link btn-sm"
                onClick={() => {
                  x.undo?.();
                  a.dismiss(x.id);
                }}
              >
                {t('adm.undo')}
              </button>
            )}
            <Button round size="sm" variant="link" icon="close" label={t('ui.close')} onClick={() => a.dismiss(x.id)} />
          </div>
        ))}
      </div>
    </div>
  );
}

export { ADMIN_PAGES };
