import { createClient } from '@supabase/supabase-js';

/**
 * One-time backend administrative script to set the initial password
 * for the existing authorized Godfather administrator account in Supabase Auth.
 *
 * Required env vars:
 *   NEXT_PUBLIC_SUPABASE_URL (or SUPABASE_URL)
 *   SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)
 *   GODFATHER_INITIAL_PASSWORD
 *   GODFATHER_OPERATOR_EMAIL (defaults to tech@fr8x.in)
 */
async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const initialPassword = process.env.GODFATHER_INITIAL_PASSWORD;
  const email = (process.env.GODFATHER_OPERATOR_EMAIL || 'tech@fr8x.in').trim().toLowerCase();

  if (!url || !serviceKey || !initialPassword) {
    console.error('Missing required environment variables: SUPABASE_URL, SUPABASE_SECRET_KEY/SUPABASE_SERVICE_ROLE_KEY, or GODFATHER_INITIAL_PASSWORD.');
    process.exit(1);
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: profile } = await admin
    .from('profiles')
    .select('id, email, role')
    .ilike('email', email)
    .maybeSingle();

  let userId = profile?.id as string | undefined;
  if (!userId) {
    const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
      type: 'recovery',
      email,
    });
    if (linkErr || !linkData?.user?.id) {
      console.error('Unable to locate existing Supabase Auth user for', email, linkErr?.message || '');
      process.exit(1);
    }
    userId = linkData.user.id;
  }

  const { data: existingUser } = await admin.auth.admin.getUserById(userId);
  const existingMeta =
    typeof existingUser?.user?.user_metadata === 'object' &&
    existingUser.user.user_metadata !== null
      ? existingUser.user.user_metadata
      : {};

  const { error: updateErr } = await admin.auth.admin.updateUserById(userId, {
    password: initialPassword,
    user_metadata: {
      ...existingMeta,
      must_change_password: true,
      initial_password_set_at: new Date().toISOString(),
    },
  });

  if (updateErr) {
    console.error('Failed to update Supabase Auth password:', updateErr.message);
    process.exit(1);
  }

  console.log(`Initial password configured in Supabase Auth for ${email} (uid=${userId}) with must_change_password=true.`);
}

main().catch((err) => {
  console.error('Unexpected error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
