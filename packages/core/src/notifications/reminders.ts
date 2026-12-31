/** Countdown to the day the Wrapped is generated and configurable reminders. */

import { CodedError } from '../shared/messages';

const DAY = 86400000;

/** Days until the next MM-DD (0 if it is today). */
export function daysUntil(mmdd: string, today: Date = new Date()): number {
  const [mm, dd] = mmdd.split('-').map(Number) as [number, number];
  const t = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  let target = Date.UTC(today.getUTCFullYear(), mm - 1, dd);
  if (target < t) target = Date.UTC(today.getUTCFullYear() + 1, mm - 1, dd);
  return Math.round((target - t) / DAY);
}

/** Turns "30d", "2w" or "1m" into days. */
export function offsetDays(token: string): number {
  const m = /^(\d+)\s*([dwm])$/i.exec(token.trim());
  if (!m) throw new CodedError('reminder.invalid', { token });
  const n = Number(m[1]);
  return m[2]!.toLowerCase() === 'd' ? n : m[2]!.toLowerCase() === 'w' ? n * 7 : n * 30;
}

/** Returns the reminder due today, or null if none is. */
export function dueReminder(remindBefore: string[], daysLeft: number): string | null {
  return remindBefore.find((t) => offsetDays(t) === daysLeft) ?? null;
}

export const DEFAULT_REMINDERS = ['30d', '14d', '7d', '3d', '2d', '1d'];
