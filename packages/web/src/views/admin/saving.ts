/**
 * The administration saving by itself. What is edited waits a moment, travels as operations over the version in view and, once
 * written, becomes part of the saved settings. Whatever the service refuses stays on the page until the person decides.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { applyOps, type Op } from '@git-wrapped/core';
import type { Refusal, Saved, SettingsApi } from '../../admin/live';

/** How long the page waits after the last change before saving it. */
export const SAVE_AFTER_MS = 900;

export type SaveState = 'idle' | 'saving' | 'saved' | Refusal['kind'];

export interface Saving {
  /** Where it is saved; null for a session that cannot. */
  api: SettingsApi | null;
  /** null while it is read and when it cannot be. */
  saved: Saved | null;
  loadError: Refusal['kind'] | null;
  state: SaveState;
  /** The step at which the store failed the last time, if the service said it. */
  step: string | undefined;
  /** The changes on their way. */
  inflight: Op[];
  retry: () => void;
  /** Sends again what needed a confirmation, with it. */
  confirm: () => void;
  /** After a change made elsewhere: keep what was written here over it, or leave it. */
  keepMine: () => void;
  takeTheirs: () => void;
  reload: () => void;
  /** A new change after a refusal is worth another attempt. */
  touched: () => void;
}

export const afterSave = (s: Saved, ops: readonly Op[], version: string): Saved => ({
  version,
  settings: applyOps(s.settings, ops, 'config'),
  rules: ops.some((o) => o.file === 'rules') ? applyOps(s.rules, ops, 'rules') : s.rules,
});

/**
 * `take` empties the pending changes into the ones being sent; `giveBack` puts them in front again; `drop` forgets the pending ones.
 */
export function useSaving(o: { api: SettingsApi | null; pending: Op[]; valid: { readonly current: boolean }; prepare: (ops: Op[], saved: Saved) => Op[]; take: () => Op[]; giveBack: (ops: Op[]) => void; drop: () => void }): Saving {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [loadError, setLoadError] = useState<Refusal['kind'] | null>(null);
  const [state, setState] = useState<SaveState>('idle');
  const [step, setStep] = useState<string>();
  const [inflight, setInflight] = useState<Op[]>([]);
  const [nonce, setNonce] = useState(0);
  const latest = useRef<Saved | null>(null);
  const { api } = o;

  useEffect(() => {
    if (!api) return;
    let live = true;
    setSaved(null); setLoadError(null); setState('idle'); setStep(undefined);
    void api.read().then((r) => {
      if (!live) return;
      if (r.ok) { setSaved(r.data); return; }
      setLoadError(r.refusal.kind); setStep(r.refusal.kind === 'failed' ? r.refusal.step : undefined);
    });
    return () => { live = false; };
  }, [api, nonce]);

  const send = useCallback(async (confirmed: boolean) => {
    if (!api || !saved) return;
    const ops = o.take();
    if (!ops.length) return;
    setInflight(ops); setState('saving');
    const sent = o.prepare(ops, saved);
    const r = await api.save(saved.version, sent, confirmed);
    setInflight([]);
    if (r.ok) { setSaved(afterSave(saved, sent, r.data.version)); setState('saved'); return; }
    o.giveBack(ops);
    if (r.refusal.kind === 'conflict') latest.current = r.refusal.latest;
    setStep(r.refusal.kind === 'failed' ? r.refusal.step : undefined);
    setState(r.refusal.kind);
  }, [api, saved, o.take, o.giveBack, o.prepare]);

  useEffect(() => {
    if (!saved || !o.pending.length || (state !== 'idle' && state !== 'saved')) return;
    // What does not pass the checks waits; it is asked at the moment of saving, once the page has read the change.
    const id = window.setTimeout(() => { if (o.valid.current) void send(false); }, SAVE_AFTER_MS);
    return () => clearTimeout(id);
  }, [saved, o.pending, state, send]);

  // Leaving with something unsaved asks first, from the moment the change is on the page.
  const unsaved = !!api && (o.pending.length > 0 || inflight.length > 0);
  useLayoutEffect(() => {
    if (!unsaved) return;
    const ask = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [unsaved]);

  const theirs = () => { if (latest.current) { setSaved(latest.current); latest.current = null; } };
  return {
    api, saved, loadError, state, step, inflight,
    retry: () => setState('idle'),
    confirm: () => { setState('saving'); void send(true); },
    keepMine: () => { theirs(); setState('idle'); },
    takeTheirs: () => { o.drop(); theirs(); setState('idle'); },
    reload: () => setNonce((n) => n + 1),
    touched: () => setState((s) => (s === 'lastAdmin' || s === 'invalid' || s === 'failed' ? 'idle' : s)),
  };
}
