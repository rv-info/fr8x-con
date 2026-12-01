interface Env {
  APP_ORIGIN: string;
  SUPPORT_CRON_SECRET: string;
}

export default {
  async scheduled(_controller: unknown, env: Env, _context: unknown): Promise<void> {
    const origin = env.APP_ORIGIN.replace(/\/+$/, '');
    const response = await fetch(`${origin}/api/cron/support-outbox`, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.SUPPORT_CRON_SECRET}` },
    });
    if (!response.ok) throw new Error(`Support outbox endpoint returned ${response.status}`);
  },
};
