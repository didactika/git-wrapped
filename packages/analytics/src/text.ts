import { createHash } from 'node:crypto';
import { publicLogin } from '@git-wrapped/core';

export const hash = (...parts: (string | number | boolean | null)[]): string => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 32);

const DOMAIN = String.raw`(?:(?:[\p{L}\p{N}_-]+\.)+\p{L}{2,}|localhost(?![\p{L}\p{N}])|\[[0-9a-fA-F.:]+\])`;
// La parte local empieza donde empieza la palabra: sin esa condición, un texto largo sin «@» costaría un tiempo cuadrático.
const LOCAL = String.raw`[^\s<>@()\[\],;:"]`;
const EMAIL = new RegExp(String.raw`(?<!${LOCAL})(${LOCAL}+)@${DOMAIN}`, 'gu');
const BRACKETED = /<([^\s<>@]+)@[^\s<>]+>/g;

/** Ninguna dirección de correo se escribe: queda solo la parte local, como en el sitio. */
export const stripEmails = (s: string): string => publicLogin(s).replace(BRACKETED, '<$1>').replace(EMAIL, '$1');

/** Sin caracteres nulos (PostgreSQL no los admite) ni sustitutos sueltos (no son UTF-8). */
const wellFormed = (s: string): string => s.replace(/\u0000/g, '').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '\uFFFD');

/** Recorta por caracteres. Lo recortado lleva un resumen del original para que dos textos distintos no pasen a ser el mismo. */
function clip(s: string, max: number): string {
  if (s.length <= max) return s;
  const chars = Array.from(s);
  if (chars.length <= max) return s;
  return `${chars.slice(0, max - 9).join('')}~${hash(s).slice(0, 8)}`;
}

/** El único camino por el que un texto de los datos llega a la base de datos. */
export const text = (s: unknown, max: number): string => clip(stripEmails(wellFormed(String(s ?? ''))), max);
