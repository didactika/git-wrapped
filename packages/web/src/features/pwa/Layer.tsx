import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { TFn } from '@git-wrapped/core';
import { canNotifyUpdate, isCover, offersEntry, shouldShowCard } from './install';
import type { Mode } from './install.types';
import { applyUpdate, closeSheet, currentMode, dismiss, dismissForever, openSheet, promptInstall, pwa } from './state';
import { useStore } from './store';
import { ArtAdd, ArtConfirm, ArtShare, InstallGlyph, PlusSquare, ShareGlyph } from './art';
import { Icon } from '../../ui/icons';

interface Props {
  t: TFn;
  /** Name of the instance (its title). */ name: string;
  routeName: string;
  signedIn: boolean;
}

/** Everything about being an app that floats over the page: the invitation, the notice of a new version and the offline notice. */
export function PwaLayer({ t, name, routeName, signedIn }: Props) {
  const s = useStore(pwa);
  const mode = currentMode(s);
  return (
    <>
      <div class="pwa-dock" data-region="pwa-dock">
        {!s.online && (
          <div class="pwa-offline" role="status">
            <Icon name="alert" size={16} />
            {t('pwa.offline')}
          </div>
        )}
        {s.updateReady && canNotifyUpdate(routeName) && <UpdateToast t={t} />}
        <InstallCard t={t} name={name} mode={mode} routeName={routeName} signedIn={signedIn} />
      </div>
      {s.sheet && <InstallSheet t={t} name={name} mode={mode} />}
    </>
  );
}

function UpdateToast({ t }: { t: TFn }) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  return (
    <section class="pwa-toast" role="status" aria-label={t('pwa.update.title')}>
      <div class="pwa-toast-text">
        <b>{t('pwa.update.title')}</b>
        <span class="muted small">{t('pwa.update.text')}</span>
      </div>
      <div class="pwa-actions">
        <button type="button" class="btn btn-primary btn-sm" data-action="update" onClick={applyUpdate}>
          {t('pwa.update.apply')}
        </button>
        <button type="button" class="btn btn-link btn-sm" onClick={() => setHidden(true)}>
          {t('pwa.update.later')}
        </button>
      </div>
    </section>
  );
}

const startInstall = async () => {
  if ((await promptInstall()) === 'unavailable') openSheet();
};

function InstallCard({
  t,
  name,
  mode,
  routeName,
  signedIn,
}: {
  t: TFn;
  name: string;
  mode: Mode;
  routeName: string;
  signedIn: boolean;
}) {
  const s = useStore(pwa);
  const want =
    shouldShowCard({
      mode,
      onCover: isCover(routeName, signedIn),
      interacted: s.interacted,
      nag: s.nag,
      now: Date.now(),
      hiddenNow: s.hiddenNow,
    }) && !s.sheet;
  // A short pause after the first touch, so the card arrives when the visitor has settled, not in their face.
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!want) {
      setShown(false);
      return;
    }
    const id = window.setTimeout(() => setShown(true), 1200);
    return () => window.clearTimeout(id);
  }, [want]);
  useEffect(() => {
    if (!shown) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [shown]);
  if (!shown) return null;
  return (
    <section class="pwa-card" role="region" aria-labelledby="pwa-card-title" data-region="install-card">
      <img class="pwa-card-icon" src="./icon-192.png" alt="" width="48" height="48" />
      <div class="pwa-card-body">
        <h2 id="pwa-card-title">{t('pwa.card.title', { name })}</h2>
        <p class="muted">{t('pwa.card.text')}</p>
        <div class="pwa-actions">
          {mode === 'prompt' ? (
            <button type="button" class="btn btn-primary" data-action="install" onClick={startInstall}>
              <InstallGlyph />
              {t('pwa.card.install')}
            </button>
          ) : (
            <button type="button" class="btn btn-primary" data-action="how" onClick={openSheet}>
              <InstallGlyph />
              {t('pwa.card.how')}
            </button>
          )}
          <button type="button" class="btn btn-link" data-action="later" onClick={dismiss}>
            {t('pwa.card.later')}
          </button>
        </div>
        <button type="button" class="pwa-never" data-action="never" onClick={dismissForever}>
          {t('pwa.card.never')}
        </button>
      </div>
      <button
        type="button"
        class="btn btn-link btn-icon btn-sm pwa-card-x"
        aria-label={t('pwa.card.later')}
        onClick={dismiss}
      >
        <Icon name="close" size={16} />
      </button>
    </section>
  );
}

/** The fixed entry of the top bar: shown while the site can be installed, hidden once it is an app. */
export function InstallEntry({ t }: { t: TFn }) {
  const s = useStore(pwa);
  const mode = currentMode(s);
  if (!offersEntry(mode)) return null;
  return (
    <button
      type="button"
      class="btn btn-outline btn-sm pwa-entry"
      data-action="install-entry"
      title={t('pwa.entry')}
      onClick={mode === 'prompt' ? startInstall : openSheet}
    >
      <InstallGlyph size={16} />
      <span class="pwa-entry-label">{t('pwa.entry')}</span>
    </button>
  );
}

const FOCUSABLE = 'a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])';

function Step({
  n,
  title,
  hint,
  art,
}: {
  n: number;
  title: ComponentChildren;
  hint?: string;
  art?: ComponentChildren;
}) {
  return (
    <li class="pwa-step">
      {art && <div class="pwa-step-art">{art}</div>}
      <div class="pwa-step-text">
        <span class="pwa-step-n" aria-hidden="true">
          {n}
        </span>
        <div>
          <b>{title}</b>
          {hint && <p class="muted small">{hint}</p>}
        </div>
      </div>
    </li>
  );
}

function InstallSheet({ t, name, mode }: { t: TFn; name: string; mode: Mode }) {
  const box = useRef<HTMLDivElement>(null);
  // Before the sheet is painted: an effect run afterwards leaves it on screen with neither the focus nor the Tab trap.
  useLayoutEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    document.documentElement.classList.add('pwa-lock');
    box.current?.querySelector<HTMLElement>('[data-action="close"]')?.focus();
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeSheet();
        return;
      }
      if (e.key !== 'Tab' || !box.current) return;
      const f = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (!f.length) return;
      const first = f[0] as HTMLElement;
      const last = f[f.length - 1] as HTMLElement;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', k);
    return () => {
      window.removeEventListener('keydown', k);
      document.documentElement.classList.remove('pwa-lock');
      before?.focus?.();
    };
  }, []);
  const ios = mode === 'ios';
  const steps = ios ? (
    <ol class="pwa-steps">
      <Step n={1} title={t('pwa.ios.step1')} hint={t('pwa.ios.step1.hint')} art={<ArtShare />} />
      <Step n={2} title={t('pwa.ios.step2')} hint={t('pwa.ios.step2.hint')} art={<ArtAdd />} />
      <Step n={3} title={t('pwa.ios.step3')} hint={t('pwa.ios.step3.hint', { name })} art={<ArtConfirm />} />
    </ol>
  ) : mode === 'mac-safari' ? (
    <ol class="pwa-steps">
      <Step
        n={1}
        title={
          <>
            {t('pwa.mac.step1')} <ShareGlyph size={18} />
          </>
        }
      />
      <Step
        n={2}
        title={
          <>
            {t('pwa.mac.step2')} <PlusSquare size={18} />
          </>
        }
      />
      <Step n={3} title={t('pwa.mac.step3')} hint={t('pwa.mac.step3.hint', { name })} />
    </ol>
  ) : mode === 'firefox-android' ? (
    <ol class="pwa-steps">
      <Step n={1} title={t('pwa.fxa.step1')} />
      <Step n={2} title={t('pwa.fxa.step2')} />
      <Step n={3} title={t('pwa.fxa.step3')} hint={t('pwa.fxa.step3.hint', { name })} />
    </ol>
  ) : (
    <p class="pwa-note">
      <Icon name="info" size={18} />
      {t('pwa.firefox.text', { name })}
    </p>
  );
  return (
    <div
      class="pwa-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeSheet();
      }}
    >
      <div
        class="pwa-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pwa-sheet-title"
        ref={box}
        data-region="install-sheet"
      >
        <header class="pwa-sheet-head">
          <h2 id="pwa-sheet-title">
            {mode === 'firefox-desktop' ? t('pwa.firefox.title') : t('pwa.sheet.title', { name })}
          </h2>
          <button
            type="button"
            class="btn btn-link btn-icon btn-sm"
            data-action="close"
            aria-label={t('pwa.sheet.close')}
            onClick={closeSheet}
          >
            <Icon name="close" size={18} />
          </button>
        </header>
        {mode !== 'firefox-desktop' && (
          <p class="muted">
            {t(ios ? 'pwa.ios.lead' : mode === 'mac-safari' ? 'pwa.mac.lead' : 'pwa.fxa.lead', { name })}
          </p>
        )}
        {steps}
        {ios && <p class="muted small">{t('pwa.ios.other')}</p>}
        <footer class="pwa-sheet-foot">
          <button type="button" class="btn btn-primary" onClick={closeSheet}>
            {t('pwa.sheet.close')}
          </button>
        </footer>
      </div>
    </div>
  );
}
