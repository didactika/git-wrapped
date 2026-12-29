/** Cada dato cuenta por su fecha y en la zona horaria configurada; y las opciones que protegen lo privado. */
import { describe, expect, it } from 'vitest';
import { ConfigSchema, computeStats, emptyEvents, inPeriod, isBotAccount, parseConfig, resolvePeriod, startOfDay } from '../src';

const period = resolvePeriod({ mode: 'calendar-year', year: 2026 });
// 31 de diciembre de 2025 a las 23:30 UTC: en Madrid ya es 2026.
const NEW_YEAR = '2025-12-31T23:30:00Z';

describe('zona horaria', () => {
  it('PR, revisiones, incidencias y pipelines se cuentan en la zona configurada', () => {
    const e = emptyEvents();
    e.pulls.push({ repo: 'a', number: 1, createdAt: NEW_YEAR, state: 'open', additions: 0, deletions: 0, reviewers: [] });
    e.reviews.push({ repo: 'a', pr: 1, date: NEW_YEAR, state: 'APPROVED', author: 'luis' });
    e.issues.push({ repo: 'a', number: 1, createdAt: NEW_YEAR });
    e.pipelines.push({ repo: 'a', date: NEW_YEAR, status: 'success' });
    const s = computeStats(e, period, { tz: 'Europe/Madrid' });
    expect([s['collab.prsOpened'], s['collab.reviewsGiven'], s['collab.issuesOpened'], s['delivery.pipelines']]).toEqual([1, 1, 1, 1]);
    expect(s['delivery.monthly']![0]!.month).toBe('2026-01');
    expect(computeStats(e, period, { tz: 'UTC' })['collab.prsOpened']).toBe(0);
    expect(inPeriod(NEW_YEAR, period.start, period.end, 'Europe/Madrid')).toBe(true);
  });
  it('el periodo empieza a medianoche de la zona', () => {
    expect(startOfDay('2026-01-01', 'Europe/Madrid')).toBe('2025-12-31T23:00:00Z');
    expect(startOfDay('2026-07-01', 'Europe/Madrid')).toBe('2026-06-30T22:00:00Z');
    expect(startOfDay('2026-01-01', 'America/Bogota')).toBe('2026-01-01T05:00:00Z');
    expect(startOfDay('2026-01-01')).toBe('2026-01-01T00:00:00Z');
  });
});

describe('creado, fusionado y revisado', () => {
  it('un PR creado antes y fusionado en el periodo cuenta como fusionado, no como abierto', () => {
    const e = emptyEvents();
    e.pulls.push({ repo: 'a', number: 1, createdAt: '2025-12-01T10:00:00Z', mergedAt: '2026-01-10T10:00:00Z', state: 'merged', additions: 0, deletions: 0, reviewers: [] });
    e.pulls.push({ repo: 'a', number: 2, createdAt: '2026-12-30T10:00:00Z', mergedAt: '2027-01-02T10:00:00Z', state: 'merged', additions: 0, deletions: 0, reviewers: [] });
    const s = computeStats(e, period);
    expect([s['collab.prsOpened'], s['collab.prsMerged'], s['collab.prsOpenedMerged']]).toEqual([1, 1, 1]);
  });
});

describe('bots', () => {
  it('no se lleva a personas reales', () => {
    for (const [platform, login] of [['github', 'julesperez'], ['github', 'jules'], ['gitea', 'robot'], ['gerrit', 'talbot'], ['bitbucket-server', 'abbot'], ['azure-devops', 'azurem'], ['azure-devops', 'azure.smith'], ['github', 'copilotina'], ['gerrit', 'jenkinson'], ['sourcehut', 'cabot'], ['git', 'renovato'], ['bitbucket', 'ana pipelines']] as const) {
      expect(isBotAccount(platform, login), `${platform}/${login}`).toBe(false);
    }
  });
  it('reconoce las automatizaciones', () => {
    for (const [platform, login] of [['github', 'dependabot'], ['github', 'renovate[bot]'], ['github', 'google-labs-jules'], ['github', 'copilot-swe-agent'], ['gitlab', 'group_4_bot_ab'], ['gitea', 'ci-bot'], ['gerrit', 'deploy_bot'], ['gerrit', 'zuul'], ['azure-devops', 'azure pipelines'], ['git', '198982749+copilot']] as const) {
      expect(isBotAccount(platform, login), `${platform}/${login}`).toBe(true);
    }
  });
});

describe('configuración', () => {
  it('«all» sin cifrar exige una confirmación explícita', () => {
    expect(() => parseConfig('visibility: all\n')).toThrow(/publish_private_data_unencrypted/);
    expect(parseConfig('visibility: all\nencrypt: true\n').visibility).toBe('all');
    expect(parseConfig('visibility: all\npublish_private_data_unencrypted: true\n').visibility).toBe('all');
    expect(parseConfig('visibility: public\n').publish_private_data_unencrypted).toBe(false);
  });
  it('period.start tiene que ser un día que exista', () => {
    for (const start of ['02-30', '13-01', '00-10', '02-29']) expect(ConfigSchema.safeParse({ period: { mode: 'custom', start } }).success, start).toBe(false);
    expect(ConfigSchema.safeParse({ period: { mode: 'custom', start: '09-01' } }).success).toBe(true);
  });
});
