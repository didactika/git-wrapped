import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Target } from '../features/auth/oauth.types';
import type { Role, Session } from '../features/auth/session.types';
import type { AppCtx } from './ctx.types';



export const Ctx = createContext<AppCtx | null>(null);
export function useApp(): AppCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('no app context');
  return c;
}
