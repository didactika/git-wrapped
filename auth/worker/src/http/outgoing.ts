export const UA = 'git-wrapped-auth';
export const TIMEOUT_MS = 8000;
export const signal = (): AbortSignal => AbortSignal.timeout(TIMEOUT_MS);
