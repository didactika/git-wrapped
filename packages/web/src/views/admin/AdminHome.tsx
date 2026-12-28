import { useApp } from '../../ctx';
import { ADMIN_TABS, hrefs, type AdminTab } from '../../route';
import { Tabs, tabPanelProps, type TabItem } from '../../ui/kit';
import { DataTab } from './DataTab';
import { Overview } from './Overview';
import { SignInTab } from './SignInTab';
import { StudioTab } from './StudioTab';
import { SyncTab } from './SyncTab';

export function AdminHome({ tab }: { tab: AdminTab }) {
  const { t, cfg } = useApp();
  const icons = { overview: 'dashboard', data: 'sliders', studio: 'award', signin: 'lock', sync: 'refresh' } as const;
  const items: TabItem<AdminTab>[] = ADMIN_TABS.map((id) => ({ id, label: t(`admin.tab.${id}`), icon: icons[id] }));
  return (
    <div class="container page admin">
      <header class="page-head">
        <p class="eyebrow">{cfg.title}</p>
        <h1>{t('admin.title')}</h1>
        <p class="lede">{t('admin.lede')}</p>
      </header>
      <Tabs label={t('admin.title')} idPrefix="adm" items={items} value={tab} onSelect={(id) => { location.hash = hrefs.admin(id); }} />
      <div {...tabPanelProps('adm', tab)} class="tab-panel" key={tab}>
        {tab === 'overview' && <Overview />}
        {tab === 'data' && <DataTab />}
        {tab === 'studio' && <StudioTab />}
        {tab === 'signin' && <SignInTab />}
        {tab === 'sync' && <SyncTab />}
      </div>
    </div>
  );
}
