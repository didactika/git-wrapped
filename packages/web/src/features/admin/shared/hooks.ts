import { useEffect, useState } from 'preact/hooks';
import { nextRun, schedulesOf } from './runs';
import { readRepoFile } from './source';
import { useApp } from '../../../app/ctx';

export type ScheduleState =
  | { state: 'loading' }
  | { state: 'unavailable' }
  | { state: 'none' }
  | { state: 'ready'; crons: string[]; next: Date | null };

/** The schedule of the publishing workflow, read from the workflow file of the repository. */
export function useSchedule(): ScheduleState {
  const { cfg, session } = useApp();
  const [s, setS] = useState<ScheduleState>({ state: 'loading' });
  useEffect(() => {
    let live = true;
    // The repository of an encrypted instance is private as a rule: it is not asked without a GitHub session.
    if (session.provider === 'demo' || !cfg.repository || (cfg.encrypted && session.provider !== 'github')) {
      setS({ state: 'unavailable' });
      return;
    }
    setS({ state: 'loading' });
    void readRepoFile(
      cfg.repository,
      `.github/workflows/${cfg.workflow ?? 'wrapped.yml'}`,
      session.provider === 'github' ? session.token : '',
    ).then((f) => {
      if (!live) return;
      if (f.state !== 'ready') {
        setS({ state: 'unavailable' });
        return;
      }
      const crons = schedulesOf(f.text);
      const now = new Date();
      const nexts = crons
        .map((c) => nextRun(c, now))
        .filter((d): d is Date => !!d)
        .sort((a, b) => a.getTime() - b.getTime());
      setS(crons.length ? { state: 'ready', crons, next: nexts[0] ?? null } : { state: 'none' });
    });
    return () => {
      live = false;
    };
  }, [cfg.repository, cfg.workflow, session.provider, session.token]);
  return s;
}
