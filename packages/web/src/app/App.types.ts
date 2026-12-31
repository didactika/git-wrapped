import type { SignInFailure } from '../features/auth/oauth.types';

export type LoginNotice = { kind: SignInFailure | 'badLink' | 'linkOff' | 'keys' | 'expired' } | null;
