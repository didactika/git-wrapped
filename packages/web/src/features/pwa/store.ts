import { useEffect, useState } from 'preact/hooks';

/** The smallest store that lets code outside the components (browser events) and the components share state. */
export interface Store<T> {
  get(): T;
  set(patch: Partial<T>): void;
  subscribe(f: () => void): () => void;
}

export function createStore<T extends object>(initial: T): Store<T> {
  let value = initial;
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set(patch) {
      const next = { ...value, ...patch };
      if ((Object.keys(patch) as (keyof T)[]).every((k) => Object.is(value[k], next[k]))) return;
      value = next;
      subs.forEach((f) => f());
    },
    subscribe(f) {
      subs.add(f);
      return () => {
        subs.delete(f);
      };
    },
  };
}

export function useStore<T extends object>(s: Store<T>): T {
  const [v, setV] = useState(s.get());
  useEffect(() => {
    setV(s.get());
    return s.subscribe(() => setV(s.get()));
  }, [s]);
  return v;
}
