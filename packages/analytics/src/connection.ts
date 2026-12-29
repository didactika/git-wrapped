import { readFileSync } from 'node:fs';
import type { AnalyticsConfig, AnalyticsEngine } from '@git-wrapped/core';

/** A dónde conectar y con qué. Nunca se registra entero: lleva credenciales. */
export interface Connection {
  engine: AnalyticsEngine;
  /** La dirección sin usuario ni contraseña (MongoDB y Neo4j la usan tal cual). */
  url: string;
  host: string;
  port?: number;
  user?: string;
  password?: string;
  database?: string;
  /** Cifrado con comprobación del certificado. */
  tls: boolean;
  /** Valores que no pueden aparecer en ningún mensaje. */
  secrets: string[];
}

type Env = Record<string, string | undefined>;

/** El valor de una variable o, si no está, el contenido del archivo que señale `NOMBRE_FILE` (secretos montados). */
export function fromEnv(env: Env, name: string): string | undefined {
  if (env[name]) return env[name];
  const file = env[`${name}_FILE`];
  if (!file) return undefined;
  try { return readFileSync(file, 'utf8').replace(/\r?\n$/, '') || undefined; } catch { throw new Error(`No se puede leer el archivo que señala ${name}_FILE.`); }
}

const SCHEMES: Record<AnalyticsEngine, string[]> = {
  neo4j: ['neo4j', 'neo4j+s', 'neo4j+ssc', 'bolt', 'bolt+s', 'bolt+ssc'],
  mongodb: ['mongodb', 'mongodb+srv'],
  mysql: ['mysql'],
  postgresql: ['postgresql', 'postgres'],
};

export const isLoopback = (host: string): boolean => host === 'localhost' || host === '::1' || /^127(\.\d{1,3}){3}$/.test(host);

const decode = (s: string): string => { try { return decodeURIComponent(s); } catch { return s; } };

/** `esquema://[usuario[:contraseña]@]servidores[/base][?parámetros]`. No se usa `URL`: MongoDB admite varios servidores. */
const ADDRESS = /^([a-z][a-z0-9+]*):\/\/(?:([^/?#]*)@)?([^/?#@]+)(?:\/([^?#]*))?(?:\?([^#]*))?$/i;

/** Parámetros de una dirección de MongoDB que quitan el cifrado o la comprobación del certificado. */
const UNSAFE_MONGO = ['tls=false', 'ssl=false', 'tlsinsecure=true', 'tlsallowinvalidcertificates=true', 'tlsallowinvalidhostnames=true'];

/**
 * Comprueba la dirección y decide el cifrado: siempre TLS con el certificado comprobado, salvo en el propio equipo o en los
 * servidores que la configuración permite expresamente. Ningún mensaje repite la dirección, que puede llevar la contraseña.
 */
export function parseConnection(engine: AnalyticsEngine, cfg: AnalyticsConfig, env: Env): Connection {
  const address = fromEnv(env, cfg.url_env);
  if (!address) throw new Error(`Falta la variable ${cfg.url_env} con la dirección de ${engine} (por ejemplo ${EXAMPLE[engine]}).`);
  const bad = (why: string): never => { throw new Error(`La dirección de ${cfg.url_env} no es válida para ${engine}: ${why}.`); };
  const m = ADDRESS.exec(address.trim()) ?? bad(`se espera ${EXAMPLE[engine]}; los caracteres especiales de usuario y contraseña se escriben codificados (%40 en lugar de @)`);
  const [, rawScheme, userinfo = '', authority, path = '', query = ''] = m as unknown as string[];
  const scheme = rawScheme!.toLowerCase();
  if (!SCHEMES[engine].includes(scheme)) bad(`el esquema debe ser ${SCHEMES[engine].join(' o ')}`);
  const hosts = authority!.split(',').map((h) => {
    const p = /^(\[[0-9a-fA-F.:%]+\]|[\p{L}\p{N}._-]+)(?::(\d{1,5}))?$/u.exec(h) ?? bad('el nombre del servidor no es válido');
    return { host: p[1]!.replace(/^\[|\]$/g, '').toLowerCase(), port: p[2] ? Number(p[2]) : undefined };
  });
  if (hosts.length > 1 && engine !== 'mongodb') bad('solo admite un servidor');
  const colon = userinfo.indexOf(':');
  const urlUser = decode(colon < 0 ? userinfo : userinfo.slice(0, colon));
  const urlPassword = decode(colon < 0 ? '' : userinfo.slice(colon + 1));
  const user = fromEnv(env, cfg.user_env) ?? (urlUser || (engine === 'neo4j' ? 'neo4j' : undefined));
  const password = fromEnv(env, cfg.password_env) ?? (urlPassword || undefined);
  const database = decode(path) || undefined;
  if (database?.includes('/')) bad('la base de datos no puede llevar «/»');
  if (!database && engine !== 'neo4j') bad('falta el nombre de la base de datos al final (…/nombre)');

  const allowed = new Set(cfg.allow_plaintext_to_hosts.map((h) => h.toLowerCase()));
  const exempt = hosts.every((h) => isLoopback(h.host) || allowed.has(h.host));
  const params = new URLSearchParams(query);
  let tls = !exempt;
  if (engine === 'neo4j') {
    if (query) bad('no admite parámetros');
    if (scheme.endsWith('+ssc') && !exempt) bad('«+ssc» no comprueba el certificado; use «+s» o añada el servidor a «analytics.allow_plaintext_to_hosts»');
    tls = scheme.includes('+') || !exempt;
  } else if (engine === 'mongodb') {
    const given = [...params].map(([k, v]) => `${k}=${v}`.toLowerCase());
    if (!exempt && given.some((p) => UNSAFE_MONGO.includes(p))) bad('desactiva el cifrado o la comprobación del certificado; para admitirlo, añada el servidor a «analytics.allow_plaintext_to_hosts»');
    const asked = given.find((p) => p.startsWith('tls=') || p.startsWith('ssl='));
    tls = asked ? asked.endsWith('=true') : scheme === 'mongodb+srv' || !exempt;
  } else {
    // PostgreSQL y MySQL: la dirección solo se admite con parámetros que no rebajen la seguridad; los demás se rechazan para no ignorarlos en silencio.
    for (const [k, v] of params) {
      if (engine === 'postgresql' && k === 'sslmode') {
        if (v === 'require' || v === 'verify-ca' || v === 'verify-full') tls = true;
        else if (v !== 'disable' || !exempt) bad('«sslmode» solo admite require, verify-ca o verify-full (disable, en el propio equipo o en un servidor permitido)');
      } else if (engine === 'mysql' && k === 'ssl' && v === 'true') tls = true;
      else bad(`no admite el parámetro «${k.slice(0, 40)}»`);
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
  neo4j: 'neo4j+s://servidor:7687', mongodb: 'mongodb://servidor:27017/git_wrapped', mysql: 'mysql://servidor:3306/git_wrapped', postgresql: 'postgresql://servidor:5432/git_wrapped',
};
