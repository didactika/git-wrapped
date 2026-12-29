/** Un token que caduca y se vuelve a pedir: el de instalación de una GitHub App vale una hora. */

export interface AccessToken {
  token: string;
  /** Momento en que deja de valer, en milisegundos. */
  expiresAt: number;
}
/** Pide un token nuevo. Quien lo implementa guarda las credenciales; aquí solo se ve el token. */
export type TokenProvider = () => Promise<AccessToken>;

/** Se renueva cuando le queda menos que esto. */
export const RENEW_BEFORE_MS = 5 * 60_000;

/** El token vigente de un proveedor. Varias lecturas a la vez comparten una sola renovación. */
export function renewableToken(provider: TokenProvider, now: () => number = Date.now): (rejected?: string) => Promise<string> {
  let current: AccessToken | undefined;
  let pending: Promise<AccessToken> | undefined;
  return async (rejected) => {
    // Si el rechazado ya no es el vigente, otra lectura lo ha renovado antes.
    if (rejected && current?.token === rejected) current = undefined;
    if (current && current.expiresAt - now() >= RENEW_BEFORE_MS) return current.token;
    pending ??= provider().then((t) => (current = t)).finally(() => { pending = undefined; });
    return (await pending).token;
  };
}
