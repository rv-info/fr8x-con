import type { Auction } from '@/lib/types';

type AuctionLifecycleRecord = {
  status?: string | null;
  start_date?: string | null;
  start_time?: string | null;
  timezone?: string | null;
  duration_minutes?: number | null;
  end_date_time?: string | null;
  is_published?: boolean | null;
  payment_status?: string | null;
};

function localDateTimeInZoneToUtc(dateValue: string, timeValue: string, timeZone: string): Date | null {
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateValue);
  const timeParts = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(timeValue);
  if (!dateParts || !timeParts) return null;

  const desired = Date.UTC(
    Number(dateParts[1]), Number(dateParts[2]) - 1, Number(dateParts[3]),
    Number(timeParts[1]), Number(timeParts[2]), Number(timeParts[3] || 0)
  );
  let candidate = desired;
  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    });
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const parts = Object.fromEntries(formatter.formatToParts(new Date(candidate)).map(({ type, value }) => [type, value]));
      const observed = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
      candidate += desired - observed;
    }
    const resolved = new Date(candidate);
    return Number.isFinite(resolved.getTime()) ? resolved : null;
  } catch {
    return null;
  }
}

export function getAuctionStartAt(auction: AuctionLifecycleRecord): Date | null {
  if (!auction.start_date) return null;
  return localDateTimeInZoneToUtc(
    auction.start_date,
    auction.start_time || '00:00',
    auction.timezone || 'UTC'
  );
}

export function getAuctionEndAt(auction: AuctionLifecycleRecord): Date | null {
  const storedEnd = auction.end_date_time ? new Date(auction.end_date_time) : null;
  if (storedEnd && Number.isFinite(storedEnd.getTime())) return storedEnd;
  const start = getAuctionStartAt(auction);
  const duration = Number(auction.duration_minutes);
  if (!start || !Number.isFinite(duration) || duration <= 0) return null;
  return new Date(start.getTime() + duration * 60_000);
}

export function resolveAuctionLifecycleStatus(
  auction: AuctionLifecycleRecord,
  now = new Date()
): Auction['status'] {
  const current = (auction.status || 'Draft').toLowerCase();
  if (current === 'cancelled') return 'Cancelled';
  if (current === 'closed') return 'Closed';
  if (current === 'awarded' || current === 'settled') return 'Awarded';
  if (current === 'expired') return 'Expired';

  const isPaid = ['paid', 'waived_promotional'].includes((auction.payment_status || '').toLowerCase());
  if (!auction.is_published || !isPaid) return 'Draft';

  const start = getAuctionStartAt(auction);
  const end = getAuctionEndAt(auction);
  if (!start || !end) return 'Expired';
  if (now.getTime() >= end.getTime()) return 'Expired';
  if (now.getTime() < start.getTime()) return 'Draft';
  return 'Live';
}

