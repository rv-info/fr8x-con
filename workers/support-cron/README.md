# FR8X support outbox scheduler

Deploy this small Cloudflare Worker separately from the Next.js application. It calls the authenticated support outbox endpoint every 15 minutes, which retries queued email and issues SLA reminders/escalations.

1. Set the same random secret on the application Worker and this scheduler as `SUPPORT_CRON_SECRET` using Cloudflare secrets (do not put it in `wrangler.toml`). The application also needs its existing Supabase server key and verified support mail provider credentials.
2. From this directory, run `npx wrangler secret put SUPPORT_CRON_SECRET` and enter that secret.
3. Run `npx wrangler deploy`.
4. Confirm the Cron Trigger is listed in Cloudflare and inspect the first invocation. The scheduler requires the application to be deployed and the support database migration to be applied first.
