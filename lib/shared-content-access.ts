import { createAdminClient } from '@/lib/supabase/server';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Returns accounts in either direction of a block relationship for a viewer. */
export async function getBlockedUserIds(viewerUid?: string): Promise<Set<string>> {
  if (!viewerUid || !UUID_PATTERN.test(viewerUid)) return new Set();

  const admin = createAdminClient();
  if (!admin) return new Set();

  try {
    const { data, error } = await admin
      .from('user_blocks')
      .select('blocker_id,blocked_id')
      .or(`blocker_id.eq.${viewerUid},blocked_id.eq.${viewerUid}`)
      .limit(100);
    if (error) {
      const code = (error as any)?.code || '';
      const msg = (error as any)?.message || '';
      if (
        code === '42P01' ||
        code === 'PGRST205' ||
        code === '42703' ||
        msg.includes('does not exist') ||
        msg.includes('schema cache')
      ) {
        console.warn('[lib/shared-content-access] user_blocks unavailable, defaulting to empty block set:', msg);
        return new Set();
      }
      throw new Error(msg || JSON.stringify(error));
    }

    const blocked = new Set<string>();
    for (const row of data || []) {
      const otherUid = row.blocker_id === viewerUid ? row.blocked_id : row.blocker_id;
      if (typeof otherUid === 'string' && UUID_PATTERN.test(otherUid)) blocked.add(otherUid.toLowerCase());
    }
    return blocked;
  } catch (error) {
    const msg = error instanceof Error ? error.message : (error as any)?.message || JSON.stringify(error);
    console.error('[lib/shared-content-access] getBlockedUserIds error:', msg);
    throw new Error(`Could not verify blocked accounts: ${msg}`);
  }
}

export function isBlockedAuthor(authorUid: unknown, blockedUids: Set<string>): boolean {
  return typeof authorUid === 'string' && blockedUids.has(authorUid.toLowerCase());
}
