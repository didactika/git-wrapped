import { readFileSync } from 'node:fs';
import { credentialValue, type AnalyticsConfig, type AnalyticsEngine } from '@git-wrapped/core';

/** Where to connect and with what. It is never logged whole: it carries credentials. */
export interface Connection {
  engine: AnalyticsEngine;
  /** The address without user or password (MongoDB and Neo4j use it as it is). */
  url: string;
  host: string;
  port?: number;
  user?: string;
  password?: string;
  database?: string;
  /** Encryption with certificate verification. */
  tls: boolean;
  /** Values that cannot appear in any message. */
  secrets: string[];
}

type Env = Record<string, string | undefined>;

/** The value of `NAME`; the file named by `NAME_FILE` (mounted secrets) takes precedence. */
export const fromEnv = (env: Env, name: string): string | undefined => credentialValue(env, name, (f) => readFileSync(f, 'utf8'));

const SCHEMES: Record<AnalyticsEngine, string[]> = {
  neo4j: ['neo4j', 'neo4j+s', 'neo4j+ssc', 'bolt', 'bolt+s', 'bolt+ssc'],
  mongodb: ['mongodb', 'mongodb+srv'],
  mysql: ['mysql'],
  postgresql: ['postgresql', 'postgres'],
};

export const isLoopback = (host: string): boolean => host === 'localhost' || host === '::1' || /^127(\.\d{1,3}){3}$/.test(host);

const decode = (s: string): string => { try { return decodeURIComponent(s); } catch { return s; } };

/** `scheme://[user[:password]@]servers[/database][?parameters]`. `URL` is not used: MongoDB accepts several servers. */
const ADDRESS = /^([a-z][a-z0-9+]*):\/\/(?:([^/?#]*)@)?([^/?#@]+)(?:\/([^?#]*))?(?:\?([^#]*))?$/i;

/** Parameters of a MongoDB address that remove encryption or certificate verification. */
const UNSAFE_MONGO = ['tls=false', 'ssl=false', 'tlsinsecure=true', 'tlsallowinvalidcertificates=true', 'tlsallowinvalidhostnames=true'];

/**
 * Checks the address and decides the encryption: always TLS with a verified certificate, except on this machine or on the
 * servers the configuration expressly allows. No message repeats the address, which may carry the password.
 */
export function parseConnection(
  engine: AnalyticsEngine, cfg: Pick<AnalyticsConfig, 'url_env' | 'user_env' | 'password_env' | 'allow_plaintext_to_hosts'>, env: Env,
  /** How the message names the list of hosts reached without encryption. */
  allowName = 'analytics.allow_plaintext_to_hosts',
): Connection {
  const address = fromEnv(env, cfg.url_env);
  if (!address) throw new Error(`The variable ${cfg.url_env} with the address of ${engine} is missing (for example ${EXAMPLE[engine]}).`);
  const bad = (why: string): never => { throw new Error(`The address in ${cfg.url_env} is not valid for ${engine}: ${why}.`); };
  const m = ADDRESS.exec(address.trim()) ?? bad(`${EXAMPLE[engine]} is expected; special characters of the user and the password are written encoded (%40 instead of @)`);
  const [, rawScheme, userinfo = '', authority, path = '', query = ''] = m as unknown as string[];
  const scheme = rawScheme!.toLowerCase();
  if (!SCHEMES[engine].includes(scheme)) bad(`the scheme must be ${SCHEMES[engine].join(' or ')}`);
  const hosts = authority!.split(',').map((h) => {
    const p = /^(\[[0-9a-fA-F.:%]+\]|[\p{L}\p{N}._-]+)(?::(\d{1,5}))?$/u.exec(h) ?? bad('the server name is not valid');
    return { host: p[1]!.replace(/^\[|\]$/g, '').toLowerCase(), port: p[2] ? Number(p[2]) : undefined };
  });
  if (hosts.length > 1 && engine !== 'mongodb') bad('it takes one server only');
  const colon = userinfo.indexOf(':');
  const urlUser = decode(colon < 0 ? userinfo : userinfo.slice(0, colon));
  const urlPassword = decode(colon < 0 ? '' : userinfo.slice(colon + 1));
  const user = fromEnv(env, cfg.user_env) ?? (urlUser || (engine === 'neo4j' ? 'neo4j' : undefined));
  const password = fromEnv(env, cfg.password_env) ?? (urlPassword || undefined);
  const database = decode(path) || undefined;
  if (database?.includes('/')) bad('the database cannot contain “/”');
  if (!database && engine !== 'neo4j') bad('the name of the database is missing at the end (…/name)');

  const allowed = new Set(cfg.allow_plaintext_to_hosts.map((h) => h.toLowerCase()));
  const exempt = hosts.every((h) => isLoopback(h.host) || allowed.has(h.host));
  const params = new URLSearchParams(query);
  let tls = !exempt;
  if (engine === 'neo4j') {
    if (query) bad('it takes no parameters');
    if (scheme.endsWith('+ssc') && !exempt) bad(`“+ssc” does not verify the certificate; use “+s” or add the server to “${allowName}”`);
    tls = scheme.includes('+') || !exempt;
  } else if (engine === 'mongodb') {
    const given = [...params].map(([k, v]) => `${k}=${v}`.toLowerCase());
    if (!exempt && given.some((p) => UNSAFE_MONGO.includes(p))) bad(`it turns off encryption or certificate verification; to accept it, add the server to “${allowName}”`);
    const asked = given.find((p) => p.startsWith('tls=') || p.startsWith('ssl='));
    tls = asked ? asked.endsWith('=true') : scheme === 'mongodb+srv' || !exempt;
  } else {
    // PostgreSQL and MySQL: the address is only accepted with parameters that do not lower security; the others are rejected rather than ignored in silence.
    for (const [k, v] of params) {
      if (engine === 'postgresql' && k === 'sslmode') {
        if (v === 'require' || v === 'verify-ca' || v === 'verify-full') tls = true;
        else if (v !== 'disable' || !exempt) bad('“sslmode” only takes require, verify-ca or verify-full (disable, on this machine or on an allowed server)');
      } else if (engine === 'mysql' && k === 'ssl' && v === 'true') tls = true;
      else bad(`it does not take the parameter “${k.slice(0, 40)}”`);
    }
  }
  const where = `${authority}${path ? `/${path}` : ''}`;
  return {
    engine,
    url: `${scheme}://${where}${query ? `?${query}` : ''}`,
    host: hosts[0]!.host,
    port: hosts[0]!.port,
    user, password, database, tls,
    secrets: [address, password, urlPassword, colon < 0 ? undefined : userinfo.slice(colon + 1)].filter((s): s is string => !!s),
  };
}

const EXAMPLE: Record<AnalyticsEngine, string> = {
  neo4j: 'neo4j+s://server:7687', mongodb: 'mongodb://server:27017/git_wrapped', mysql: 'mysql://server:3306/git_wrapped', postgresql: 'postgresql://server:5432/git_wrapped',
};
