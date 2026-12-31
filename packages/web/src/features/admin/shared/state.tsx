import { createContext, type ComponentChildren } from 'preact';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { stringify } from 'yaml';
import type { ArchivedYear, LightPerson, YearRef } from '@git-wrapped/core';
import { effectiveText, EDITABLE_KEYS, type DesignChoice } from '@git-wrapped/core';
import { canSave, completeOps, demoApi, settingsApi, type CredentialsApi } from './live';
import type { Saved } from './live.types';
import { keyProxyOf } from '../sign-in/auth';
import { useDraft } from './draft';
import { useSaving } from './saving';
import type { Saving } from './saving.types';
import {
  addOp,
  applyOps,
  canRedo,
  canUndo,
  commit,
  discard,
  emptyHistory,
  lineDiff,
  loadDraft,
  redo,
  removeOp,
  result,
  target,
  undo,
  validateConfig,
  type FileId,
  type Op,
} from './ops';
import type { DiffLine, History, Issue } from './ops.types';
import { demoConfigText, parseObject, publicObject, readRepoFile, rulesPath, same } from './source';
import type { FileState } from './source.types';
import { parseRulesFile, toRule, validateRule, badgeFromRule, archetypeFromRule } from '../studio/rules';
import { useApp } from '../../../app/ctx';
import { load, loadAdminStats, loadSite, loadYear } from '../../../data/data';
import type { PersonStats } from '../../../data/data.types';
import type { IndexRow, SummaryRow } from '../../../data/site.types';
import type { Output } from './state.types';

export interface SiteData {
  status: 'loading' | 'ready';
  index: IndexRow[] | null;
  summary: SummaryRow[] | null;
  years: { year: number; people: number }[] | null;
  archive?: ArchivedYear[];
  designs?: Record<string, DesignChoice>;
}
export type { PersonStats };
export interface RuleIssue {
  kind: 'badge' | 'archetype';
  id: string;
}
export interface Toast {
  id: number;
  text: string;
  undo?: () => void;
}

export interface AdminCtx {
  data: SiteData;
  /** The state of the files of the configuration repository. `null` while they are being read. */
  files: Record<FileId, FileState | null>;
  paths: Record<FileId, string>;
  reloadFiles: () => void;
  /** The configuration before the draft and with it. When the file cannot be read, what the site publishes stands in. */
  baseConfig: Record<string, unknown>;
  config: Record<string, unknown>;
  configKnown: boolean;
  rulesFile: {
    badges: Record<string, unknown>[];
    archetypes: Record<string, unknown>[];
    replaceDefaults: boolean;
    images?: Record<string, string>;
  };
  baseRules: { badges: Record<string, unknown>[]; archetypes: Record<string, unknown>[] };
  ops: Op[];
  outputs: Output[];
  issues: Issue[];
  ruleIssues: RuleIssue[];
  valid: boolean;
  put: (op: Op, coalesce?: string) => void;
  putMany: (ops: Op[], coalesce?: string) => void;
  /** Sets a top-level key of the configuration; setting what the file already has takes the change back. */
  setKey: (key: string, value: unknown, coalesce?: string) => void;
  /** Several of them in one change, undone together. */
  setKeys: (values: Record<string, unknown>, coalesce?: string) => void;
  withdraw: (t: string) => void;
  removeAt: (i: number) => void;
  dropItem: (file: FileId, key: string, id: string) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  discard: () => void;
  /** The whole draft in one step: used after it is applied somewhere else. */
  clear: () => void;
  toasts: Toast[];
  notify: (text: string, undo?: () => void) => void;
  dismiss: (id: number) => void;
  people: () => Promise<PersonStats[]>;
  /** Set where the instance saves from the administration; null where changes are copied to the repository. */
  saving: Saving | null;
  /** Saving credentials of the sources, where this session saves. The demonstration keeps none. */
  credentials: CredentialsApi | null;
  /** Some settings are only changed in the repository: the controls of the others are shown and cannot be used. */
  fixed: boolean;
  /** Why this session cannot save where the instance does: it came in with a link, the demo or another platform. */
  readOnly: boolean;
}

const Admin = createContext<AdminCtx | null>(null);
export function useAdmin(): AdminCtx {
  const c = useContext(Admin);
  if (!c) throw new Error('no admin context');
  return c;
}

const DRAFT = 'gw:draft';
const store = (): Storage | null => {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
};

export function AdminProvider({ children }: { children: ComponentChildren }) {
  const { cfg, session } = useApp();
  const [data, setData] = useState<SiteData>({ status: 'loading', index: null, summary: null, years: null });
  const [files, setFiles] = useState<Record<FileId, FileState | null>>({ config: null, rules: null });
  const [nonce, setNonce] = useState(0);
  const [hist, setHist] = useState<History>(() => emptyHistory(loadDraft(store(), DRAFT)));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);
  const configPath = cfg.configPath ?? 'config/wrapped.yml';
  // The instance saves from here: the files of the repository are not read, only what the site carries and the store.
  // A demonstration behaves as if it saved, in the tab of the visitor and with nothing locked.
  const demo = session.provider === 'demo';
  const stored = demo || !!cfg.settingsStore;
  const fixed = stored && !demo;
  const [siteFiles, setSiteFiles] = useState<{ config: string; rules: string | null } | null>(null);

  useEffect(() => {
    let live = true;
    void loadSite(cfg, session).then((site) => {
      if (live)
        setData({
          status: 'ready',
          index: site?.index ?? null,
          summary: site?.summary ?? null,
          years: site?.years ?? null,
          archive: site?.archive ?? cfg.archive,
          designs: site?.designs,
        });
    });
    return () => {
      live = false;
    };
  }, [cfg.encrypted, session.access?.file]);

  useEffect(() => {
    let live = true;
    setFiles({ config: null, rules: null });
    if (demo) {
      setSiteFiles({ config: demoConfigText(cfg), rules: null });
      return;
    }
    if (stored) {
      void loadSite(cfg, session).then((site) => {
        if (live && typeof site?.config === 'string') setSiteFiles({ config: site.config, rules: site.rules ?? null });
      });
      return () => {
        live = false;
      };
    }
    (async () => {
      const token = session.provider === 'github' ? session.token : '';
      // An encrypted instance carries its configuration for its administrators: without a GitHub session the repository,
      // which is private as a rule, is not even asked.
      const site = cfg.encrypted ? await loadSite(cfg, session) : null;
      let c: FileState =
        token || !cfg.encrypted
          ? await readRepoFile(cfg.repository, configPath, token)
          : { state: 'unavailable', reason: 'unauthorized' };
      let r: FileState;
      if (c.state !== 'ready' && typeof site?.config === 'string') {
        c = { state: 'ready', text: site.config, origin: 'site' };
        r =
          typeof site.rules === 'string' ? { state: 'ready', text: site.rules, origin: 'site' } : { state: 'missing' };
      } else if (c.state === 'ready') {
        const rr = await readRepoFile(cfg.repository, rulesPath(configPath, parseObject(c.text).rules), token);
        r = rr.state === 'unavailable' && rr.reason === 'notfound' ? { state: 'missing' } : rr;
      } else r = c.state === 'missing' ? { state: 'missing' } : c;
      if (live) setFiles({ config: c, rules: r });
    })();
    return () => {
      live = false;
    };
  }, [cfg.repository, configPath, session.provider, session.token, nonce]);

  const ops = hist.present;
  const present = useRef<Op[]>(ops);
  present.current = ops;
  const take = useCallback(() => {
    const list = present.current;
    present.current = [];
    setHist(emptyHistory());
    return list;
  }, []);
  const giveBack = useCallback(
    (list: Op[]) => setHist((h) => emptyHistory(h.present.reduce<Op[]>((a, o) => addOp(a, o), list))),
    [],
  );
  const drop = useCallback(() => setHist(emptyHistory()), []);
  const validRef = useRef(false);
  const published = useMemo(() => ({ config: siteFiles?.config ?? '', rules: siteFiles?.rules ?? null }), [siteFiles]);
  const prepare = useCallback(
    (list: Op[], saved: Saved) => (demo ? list : completeOps(list, saved, published)),
    [published, demo],
  );
  const api = useMemo(() => {
    if (demo) return siteFiles ? demoApi(siteFiles.config, session.login, store()) : null;
    const proxy = stored && canSave(session) ? keyProxyOf({ key_proxy: cfg.auth?.keyProxy }) : null;
    return proxy ? settingsApi(proxy, session) : null;
  }, [demo, stored, siteFiles, session.token, session.signinProof, cfg.auth?.keyProxy]);
  const credentials = useMemo(() => {
    const proxy = !demo && stored && canSave(session) ? keyProxyOf({ key_proxy: cfg.auth?.keyProxy }) : null;
    return proxy ? settingsApi(proxy, session) : null;
  }, [demo, stored, session.token, session.signinProof, cfg.auth?.keyProxy]);
  const saving = useSaving({ api, pending: ops, valid: validRef, prepare, take, giveBack, drop });
  const sending = useRef(saving.inflight);
  sending.current = saving.inflight;
  useDraft(store(), DRAFT, saving.inflight, ops);

  // In a stored instance the files in view are what the site carries with the saved settings in their place.
  const view = useMemo(() => {
    if (!stored) return null;
    if (!siteFiles || (!saving.saved && (demo || canSave(session)))) return { config: null, rules: null };
    if (demo) return { config: saving.saved!.settings, rules: saving.saved!.rules ?? '' };
    const config = saving.saved
      ? effectiveText(siteFiles.config, parseObject(saving.saved.settings)).text
      : siteFiles.config;
    return { config, rules: saving.saved?.rules ?? siteFiles.rules ?? '' };
  }, [stored, siteFiles, saving.saved]);
  const configText = view ? view.config : files.config?.state === 'ready' ? files.config.text : null;
  const rulesText = view
    ? view.rules
    : files.rules?.state === 'ready'
      ? files.rules.text
      : files.rules?.state === 'missing'
        ? ''
        : null;
  const baseConfig = useMemo(
    () => (configText !== null ? parseObject(configText) : publicObject(cfg)),
    [configText, cfg],
  );
  const configKnown = configText !== null;
  const paths = useMemo(
    () => ({
      config: configPath,
      rules: rulesPath(
        configPath,
        (
          ops.findLast((o) => o.k === 'set' && o.file === 'config' && o.key === 'rules') as
            { value?: unknown } | undefined
        )?.value ?? baseConfig.rules,
      ),
    }),
    [configPath, baseConfig, ops],
  );

  const unsaved = useMemo(() => [...saving.inflight, ...ops], [saving.inflight, ops]);
  const built = useMemo(() => {
    try {
      const done = saving.saved && !demo ? completeOps(unsaved, saving.saved, published) : unsaved;
      const out = result({ config: configText, rules: rulesText }, unsaved);
      let config = parseObject(
        configKnown ? (out.config?.after ?? configText) : applyOps(stringify(publicObject(cfg)), unsaved, 'config'),
      );
      // Saved settings lie over the configuration as a whole, filters of the sources included.
      if (!demo && siteFiles && saving.saved) {
        const settings = applyOps(saving.saved.settings, done, 'config');
        config = {
          ...parseObject(effectiveText(siteFiles.config, parseObject(settings)).text),
          source_filters: parseObject(settings).source_filters,
        };
        if (out.config)
          out.config = {
            before: out.config.before,
            after: applyOps(
              siteFiles.config,
              [
                ...Object.keys(config)
                  .filter((k) => k !== 'source_filters' && config[k] !== undefined)
                  .map((key): Op => ({ k: 'set', file: 'config', key, value: config[key] })),
              ],
              'config',
            ),
          };
      }
      const outputs: Output[] = (['config', 'rules'] as const).flatMap((f) => {
        const o = out[f];
        return o
          ? [
              {
                file: f,
                path: paths[f],
                before: o.before,
                after: o.after,
                diff: lineDiff(o.before ?? '', o.after),
                snippet: o.before === null,
              },
            ]
          : [];
      });
      return { outputs, config, error: false };
    } catch {
      return { outputs: [] as Output[], config: baseConfig, error: true };
    }
  }, [configText, rulesText, unsaved, cfg, configKnown, paths, baseConfig, saving.saved, siteFiles]);

  const issues = useMemo<Issue[]>(() => {
    if (built.error) return [{ path: '', code: 'config.unreadable', params: {} }];
    const c = built.outputs.find((o) => o.file === 'config');
    return c ? validateConfig(c.after) : [];
  }, [built]);

  const rulesFile = useMemo(() => {
    const r = parseRulesFile(built.outputs.find((o) => o.file === 'rules')?.after ?? rulesText ?? '');
    return r.ok ? r.file : { badges: [], archetypes: [], modifiers: [], replaceDefaults: false };
  }, [built, rulesText]);
  const baseRules = useMemo(() => {
    const r = parseRulesFile(rulesText ?? '');
    return r.ok ? r.file : { badges: [], archetypes: [], modifiers: [], replaceDefaults: false };
  }, [rulesText]);
  const ruleIssues = useMemo<RuleIssue[]>(() => {
    const touched = new Set(
      ops.filter((o) => o.file === 'rules' && o.k === 'upsert').map((o) => `${o.key}:${(o as { id: string }).id}`),
    );
    const out: RuleIssue[] = [];
    for (const b of rulesFile.badges) {
      const d = badgeFromRule(b);
      if (touched.has(`badges:${d.id}`) && Object.keys(validateRule(d)).length) out.push({ kind: 'badge', id: d.id });
    }
    for (const a of rulesFile.archetypes) {
      const d = archetypeFromRule(a);
      if (touched.has(`archetypes:${d.id}`) && Object.keys(validateRule(d)).length)
        out.push({ kind: 'archetype', id: d.id });
    }
    return out;
  }, [ops, rulesFile]);

  const valid = issues.length === 0 && ruleIssues.length === 0 && !built.error;
  validRef.current = valid;

  const set = useCallback((next: Op[], coalesce?: string) => setHist((h) => commit(h, next, { coalesce })), []);
  // Where settings are stored, only the editable ones can be changed here.
  const readOnly = stored && !demo && !canSave(session);
  const allowed = useCallback(
    (list: Op[]) =>
      readOnly
        ? []
        : fixed
          ? list.filter((o) => o.file === 'rules' || (EDITABLE_KEYS as readonly string[]).includes(o.key))
          : list,
    [fixed, readOnly],
  );
  const putMany = useCallback(
    (list: Op[], coalesce?: string) => {
      saving.touched();
      setHist((h) =>
        commit(
          h,
          allowed(list).reduce<Op[]>((a, o) => addOp(a, o), h.present),
          { coalesce },
        ),
      );
    },
    [allowed],
  );
  const put = useCallback((op: Op, coalesce?: string) => putMany([op], coalesce), [putMany]);
  const setKeys = useCallback(
    (values: Record<string, unknown>, coalesce?: string) => {
      const list = Object.entries(values).filter(
        ([key]) => !(readOnly || (fixed && !(EDITABLE_KEYS as readonly string[]).includes(key))),
      );
      if (!list.length) return;
      saving.touched();
      setHist((h) =>
        commit(
          h,
          list.reduce<Op[]>((present, [key, value]) => {
            const own = `config:${key}`;
            if (same(value, baseConfig[key]) && !sending.current.some((o) => o.file === 'config' && o.key === key))
              return present.filter((o) => !((o.k === 'set' || o.k === 'unset') && `${o.file}:${o.key}` === own));
            return addOp(
              present,
              value === undefined ? { k: 'unset', file: 'config', key } : { k: 'set', file: 'config', key, value },
            );
          }, h.present),
          { coalesce },
        ),
      );
    },
    [baseConfig, fixed, readOnly],
  );
  const setKey = useCallback(
    (key: string, value: unknown, coalesce?: string) => setKeys({ [key]: value }, coalesce),
    [setKeys],
  );
  const withdraw = useCallback(
    (t: string) =>
      setHist((h) =>
        commit(
          h,
          h.present.filter((o) => target(o) !== t),
        ),
      ),
    [],
  );
  const removeAt = useCallback((i: number) => setHist((h) => commit(h, removeOp(h.present, i))), []);
  const dropItem = useCallback(
    (file: FileId, key: string, id: string) => {
      const inBase =
        file === 'config'
          ? Array.isArray(baseConfig[key]) && (baseConfig[key] as Record<string, unknown>[]).some((x) => x?.id === id)
          : (baseRules[key as 'badges' | 'archetypes'] ?? []).some((x) => x.id === id);
      setHist((h) =>
        commit(
          h,
          inBase
            ? addOp(h.present, { k: 'drop', file, key, id })
            : h.present.filter((o) => target(o) !== `${file}:${key}#${id}`),
        ),
      );
    },
    [baseConfig, baseRules],
  );

  const notify = useCallback((text: string, undoFn?: () => void) => {
    // Where the administration saves, the mark of the bar says how a change goes: a notice of “added to the changes” would not be true.
    if (stored && undoFn) return;
    const id = ++seq.current;
    setToasts((t) => [...t.slice(-2), { id, text, undo: undoFn }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000);
  }, []);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const statsCache = useRef<Promise<PersonStats[]> | null>(null);
  const people = useCallback((): Promise<PersonStats[]> => {
    statsCache.current ??= (async () => {
      if (cfg.encrypted) return loadAdminStats(session);
      if (!data.index) return [];
      const rows = data.index.slice(0, 60);
      const out: PersonStats[] = [];
      let next = 0;
      const worker = async () => {
        for (let i = next++; i < rows.length; i = next++) {
          try {
            const pf = await load<LightPerson>(`data/people/${encodeURIComponent((rows[i] as IndexRow).id)}.json`);
            const b = await loadYear(pf.years.find((y) => y.key === pf.current) as YearRef);
            out.push({
              id: pf.id,
              name: pf.name,
              stats: b.stats,
              slides: b.slides,
              commits: b.stats['volume.commits'],
            });
          } catch {
            /* the person is left out of the preview */
          }
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
      return out;
    })();
    return statsCache.current;
  }, [cfg.encrypted, data.index]);
  useEffect(() => {
    statsCache.current = null;
  }, [data.index]);

  const value: AdminCtx = {
    data,
    files: view
      ? {
          config: view.config === null ? null : { state: 'ready', text: view.config, origin: 'site' },
          rules: view.rules === null ? null : { state: 'ready', text: view.rules, origin: 'site' },
        }
      : files,
    paths,
    reloadFiles: () => setNonce((n) => n + 1),
    baseConfig,
    config: built.config,
    configKnown,
    rulesFile,
    baseRules,
    ops: unsaved,
    outputs: built.outputs,
    issues,
    ruleIssues,
    valid,
    saving: stored ? saving : null,
    credentials,
    fixed,
    readOnly,
    put,
    putMany,
    setKey,
    setKeys,
    withdraw,
    removeAt,
    dropItem,
    undo: () => setHist(undo),
    redo: () => setHist(redo),
    canUndo: !stored && canUndo(hist),
    canRedo: !stored && canRedo(hist),
    discard: () => setHist(discard),
    clear: () => set([]),
    toasts,
    notify,
    dismiss,
    people,
  };
  return <Admin.Provider value={value}>{children}</Admin.Provider>;
}
