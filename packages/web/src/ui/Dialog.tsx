import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef } from 'preact/hooks';

/** A modal over the page, built on the native <dialog>: the browser traps the focus, makes the rest inert and closes it with Escape.
 *  It opens when it is mounted and gives the focus back to what opened it when it is unmounted. A centred box on wide screens, a sheet from the bottom on narrow ones. */
export function Dialog({
  title,
  onClose,
  closeLabel,
  children,
  tone = 1,
}: {
  title: string;
  onClose: () => void;
  closeLabel: string;
  children: ComponentChildren;
  tone?: number;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!el.open) {
      try {
        el.showModal();
      } catch {
        el.setAttribute('open', '');
      }
    }
    return () => {
      try {
        el.close();
      } catch {
        /* already closed */
      }
      opener?.focus?.();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      class="dlg"
      aria-labelledby={id}
      data-tone={tone}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div class="dlg-in">
        <button type="button" class="btn btn-link btn-icon dlg-x" aria-label={closeLabel} onClick={onClose}>
          <svg
            class="icon"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <h2 id={id} class="dlg-title">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}
