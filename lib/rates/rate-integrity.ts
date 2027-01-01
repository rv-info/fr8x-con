/**
 * lib/rates/rate-integrity.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Minimal expiry-only helpers for freight rates using Asia/Kolkata (IST) EOD.
 *
 * NOTE: Does NOT validate or reject prices. A $0 or minus ocean rate is
 * intentionally valid in freight forwarding trade and MUST remain allowed.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export const ASIA_KOLKATA_TZ = 'Asia/Kolkata';
export const EXPIRING_SOON_DAYS = 7;

export type RateValidityState = 'active' | 'expiring' | 'expired' | 'unknown';

/**
 * Returns today's calendar date in Asia/Kolkata (YYYY-MM-DD).
 */
export function getKolkataDateString(now: Date | number = Date.now()): string {
  const date = typeof now === 'number' ? new Date(now) : now;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ASIA_KOLKATA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value || '1970';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const day = parts.find((p) => p.type === 'day')?.value || '01';
  return `${year}-${month}-${day}`;
}

/**
 * Extracts a strict YYYY-MM-DD date portion if present.
 */
export function extractIsoDate(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const match = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);
  if (!match) return null;
  const [, y, m, d] = match;
  const year = Number(y);
  const month = Number(m);
  const day = Number(d);
  const test = new Date(Date.UTC(year, month - 1, day));
  if (
    test.getUTCFullYear() !== year ||
    test.getUTCMonth() + 1 !== month ||
    test.getUTCDate() !== day
  ) {
    return null;
  }
  return `${y}-${m}-${d}`;
}

/**
 * Whole calendar days remaining from today in Asia/Kolkata to validity end date.
 * - < 0  => expired (before today IST)
 * - 0    => expires today at 23:59:59.999 IST
 * - 1..7 => expiring within 7 days
 * - > 7  => active
 */
export function getDaysUntilValidityKolkata(
  validStr?: string | null,
  now: Date | number = Date.now()
): number | null {
  const validDate = extractIsoDate(validStr);
  if (!validDate) return null;
  const todayStr = getKolkataDateString(now);

  const [vy, vm, vd] = validDate.split('-').map(Number);
  const [ty, tm, td] = todayStr.split('-').map(Number);
  return Math.round(
    (Date.UTC(vy, vm - 1, vd) - Date.UTC(ty, tm - 1, td)) / (1000 * 60 * 60 * 24)
  );
}

export function getRateValidityState(
  rate: { valid?: string | null; validity?: string | null; validityTo?: string | null; status?: string | null },
  now: Date | number = Date.now()
): RateValidityState {
  if (String(rate.status || '').toLowerCase() === 'expired') return 'expired';
  const validStr = rate.valid || rate.validity || rate.validityTo || null;
  const daysLeft = getDaysUntilValidityKolkata(validStr, now);
  if (daysLeft === null) return 'unknown';
  if (daysLeft < 0) return 'expired';
  const eodMs = Date.parse(`${extractIsoDate(validStr)}T23:59:59.999+05:30`);
  const nowMs = typeof now === 'number' ? now : now.getTime();
  if (Number.isFinite(eodMs) && nowMs > eodMs) return 'expired';
  if (daysLeft <= EXPIRING_SOON_DAYS) return 'expiring';
  return 'active';
}

export function isRateExpired(
  rate: { valid?: string | null; validity?: string | null; validityTo?: string | null; status?: string | null },
  now: Date | number = Date.now()
): boolean {
  return getRateValidityState(rate, now) === 'expired';
}

export function isRateExpiringSoon(
  rate: { valid?: string | null; validity?: string | null; validityTo?: string | null; status?: string | null },
  now: Date | number = Date.now()
): boolean {
  return getRateValidityState(rate, now) === 'expiring';
}

export function isRateLive(
  rate: { valid?: string | null; validity?: string | null; validityTo?: string | null; status?: string | null },
  now: Date | number = Date.now()
): boolean {
  const status = String(rate.status || '').toLowerCase();
  if (status === 'expired' || status === 'suspended' || status === 'deleted' || status === 'archived') {
    return false;
  }
  return !isRateExpired(rate, now);
}
