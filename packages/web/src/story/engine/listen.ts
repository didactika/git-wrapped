/** Listens on an element until the story is destroyed. */
export type Listen = (el: HTMLElement | Window | Document | MediaQueryList, ev: string, fn: (e: never) => void) => void;

export function listener(cleanups: (() => void)[]): Listen {
  return (el, ev, fn) => {
    el.addEventListener(ev, fn as EventListener);
    cleanups.push(() => el.removeEventListener(ev, fn as EventListener));
  };
}
