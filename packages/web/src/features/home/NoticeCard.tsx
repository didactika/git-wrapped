import { useApp } from '../../app/ctx';
import { Card, LinkButton } from '../../ui/kit';

/** Where to subscribe to be told that a year is open, and who can reach it. Nothing while the notices are off. */
export function NoticeCard() {
  const { cfg, t } = useApp();
  if (!cfg.notices?.length) return null;
  return (
    <Card title={t('notice.title')}>
      {cfg.notices.map((n) => (
        <div key={n.url}>
          <p class="muted">{t('notice.text', { name: n.name })}</p>
          <LinkButton
            variant="outline"
            size="sm"
            icon={n.platform}
            href={n.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t('notice.open', { name: n.platform === 'github' ? 'GitHub' : 'GitLab' })}
          </LinkButton>
        </div>
      ))}
    </Card>
  );
}
