export type PrResult =
  | { ok: true; url: string }
  | {
      ok: false;
      reason: 'unauthorized' | 'forbidden' | 'notfound' | 'exists' | 'invalid' | 'nochange' | 'network' | 'other';
    };
