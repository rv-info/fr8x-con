interface Env {
  APP_ORIGIN: string;
  CRON_SECRET: string;
}

export default {
  async scheduled(_controller: unknown, env: Env, _context: unknown): Promise<void> {
    const origin = env.APP_ORIGIN.replace(/\/+$/, '');
    let cursor: string | null = null;

    // Drain up to 5 deterministic cursor pages per 5-minute tick to prevent starvation
    for (let page = 0; page < 5; page++) {
      const target = cursor
        ? `${origin}/api/cron/auctions-lifecycle?afterUpdatedAt=${encodeURIComponent(cursor)}`
        : `${origin}/api/cron/auctions-lifecycle`;

      const response = await fetch(target, {
        method: 'POST',
        headers: { authorization: `Bearer ${env.CRON_SECRET}` },
      });

      if (!response.ok) {
        throw new Error(`Auction lifecycle endpoint returned ${response.status}`);
      }

      const body = (await response.json()) as {
        skipped?: boolean;
        nextCursor?: string | null;
      };
      if (body.skipped || !body.nextCursor) break;
      cursor = body.nextCursor;
    }
  },
};
