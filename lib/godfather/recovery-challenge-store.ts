import crypto from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface RecoveryChallengeRecord {
  id: string;
  user_id: string;
  email: string;
  otp_salt: string;
  otp_hash: string;
  attempts: number;
  max_attempts: number;
  expires_at: string;
  used_at: string | null;
  invalidated_at: string | null;
  correlation_id: string | null;
  created_at: string;
  storage: 'table' | 'audit_logs';
}

function isMissingChallengeTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('godfather_recovery_challenges')
  );
}

export function hashRecoveryOtp(otp: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(otp, salt, 100_000, 32, 'sha256').toString('hex');
  return { salt, hash };
}

export function verifyRecoveryOtpHash(candidateOtp: string, salt: string, expectedHash: string): boolean {
  try {
    const derived = crypto.pbkdf2Sync(candidateOtp, salt, 100_000, 32, 'sha256');
    const expected = Buffer.from(expectedHash, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/**
 * Creates a new recovery challenge and invalidates prior active challenges for the email.
 * Uses `godfather_recovery_challenges` when available, and seamlessly falls back to `audit_logs`
 * if the migration table has not been applied yet.
 */
export async function createRecoveryChallenge(
  admin: SupabaseClient,
  params: {
    userId: string;
    email: string;
    otpSalt: string;
    otpHash: string;
    expiresAt: string;
    correlationId: string;
    maxAttempts?: number;
  }
): Promise<{ ok: boolean; challengeId?: string; storage?: 'table' | 'audit_logs'; error?: string }> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const maxAttempts = params.maxAttempts ?? 5;
  const nowIso = new Date().toISOString();

  // 1. Try primary table (requires valid UUID user_id)
  if (params.userId) {
    const { error: invalidateError } = await admin
      .from('godfather_recovery_challenges')
      .update({ invalidated_at: nowIso })
      .eq('email', normalizedEmail)
      .is('used_at', null)
      .is('invalidated_at', null);

    if (!invalidateError) {
      const { data: inserted, error: insertErr } = await admin
        .from('godfather_recovery_challenges')
        .insert({
          user_id: params.userId,
          email: normalizedEmail,
          otp_salt: params.otpSalt,
          otp_hash: params.otpHash,
          attempts: 0,
          max_attempts: maxAttempts,
          expires_at: params.expiresAt,
          correlation_id: params.correlationId,
        })
        .select('id')
        .single();

      if (!insertErr && inserted?.id) {
        return { ok: true, challengeId: inserted.id, storage: 'table' };
      }
      if (!isMissingChallengeTableError(insertErr)) {
        return { ok: false, error: insertErr?.message || 'challenge_insert_failed' };
      }
    } else if (!isMissingChallengeTableError(invalidateError)) {
      return { ok: false, error: invalidateError.message || 'prior_challenge_invalidation_failed' };
    }
  }

  // 2. Fallback to audit_logs (always present in production schema)
  const challengeId = crypto.randomUUID();

  // Invalidate any prior active audit_logs challenges for this email
  const { data: priorRows } = await admin
    .from('audit_logs')
    .select('id, new_data')
    .eq('action', 'GODFATHER_RECOVERY_CHALLENGE')
    .eq('target_entity', 'godfather_recovery')
    .eq('target_id', normalizedEmail)
    .order('created_at', { ascending: false })
    .limit(5);

  if (Array.isArray(priorRows) && priorRows.length > 0) {
    for (const row of priorRows) {
      const priorId = (row?.new_data as Record<string, unknown> | null)?.challengeId;
      if (typeof priorId === 'string' && priorId) {
        await (admin.from('audit_logs') as any).insert({
          action: 'GODFATHER_RECOVERY_CHALLENGE_STATE',
          target_entity: 'godfather_recovery_state',
          target_id: priorId,
          entity: 'godfather_recovery_state',
          entity_id: priorId,
          new_data: { invalidatedAt: nowIso },
        });
      }
    }
  }

  const { error: auditInsertErr } = await (admin.from('audit_logs') as any).insert({
    action: 'GODFATHER_RECOVERY_CHALLENGE',
    target_entity: 'godfather_recovery',
    target_id: normalizedEmail,
    entity: 'godfather_recovery',
    entity_id: normalizedEmail,
    new_data: {
      challengeId,
      userId: params.userId,
      email: normalizedEmail,
      otpSalt: params.otpSalt,
      otpHash: params.otpHash,
      attempts: 0,
      maxAttempts,
      expiresAt: params.expiresAt,
      correlationId: params.correlationId,
      createdAt: nowIso,
    },
  });

  if (auditInsertErr) {
    return { ok: false, error: auditInsertErr.message || 'audit_challenge_insert_failed' };
  }

  return { ok: true, challengeId, storage: 'audit_logs' };
}

export async function invalidateChallengeByCorrelation(
  admin: SupabaseClient,
  correlationId: string,
  challengeId?: string,
  storage?: 'table' | 'audit_logs'
): Promise<void> {
  const nowIso = new Date().toISOString();
  if (storage !== 'audit_logs') {
    await admin
      .from('godfather_recovery_challenges')
      .update({ invalidated_at: nowIso })
      .eq('correlation_id', correlationId)
      .is('used_at', null)
      .is('invalidated_at', null)
      .then(() => undefined, () => undefined);
  }
  if (storage === 'audit_logs' && challengeId) {
    await (admin.from('audit_logs') as any).insert({
      action: 'GODFATHER_RECOVERY_CHALLENGE_STATE',
      target_entity: 'godfather_recovery_state',
      target_id: challengeId,
      entity: 'godfather_recovery_state',
      entity_id: challengeId,
      new_data: { invalidatedAt: nowIso },
    });
  }
}

export async function getLatestActiveChallenge(
  admin: SupabaseClient,
  email: string
): Promise<{ challenge: RecoveryChallengeRecord | null; error?: string }> {
  const normalizedEmail = email.trim().toLowerCase();

  // 1. Try primary table
  const { data: tableRow, error: tableErr } = await admin
    .from('godfather_recovery_challenges')
    .select('*')
    .eq('email', normalizedEmail)
    .is('used_at', null)
    .is('invalidated_at', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!tableErr) {
    if (!tableRow) return { challenge: null };
    return {
      challenge: {
        id: tableRow.id,
        user_id: tableRow.user_id,
        email: tableRow.email,
        otp_salt: tableRow.otp_salt,
        otp_hash: tableRow.otp_hash,
        attempts: Number(tableRow.attempts || 0),
        max_attempts: Number(tableRow.max_attempts || 5),
        expires_at: tableRow.expires_at,
        used_at: tableRow.used_at,
        invalidated_at: tableRow.invalidated_at,
        correlation_id: tableRow.correlation_id,
        created_at: tableRow.created_at,
        storage: 'table',
      },
    };
  }

  if (!isMissingChallengeTableError(tableErr)) {
    return { challenge: null, error: tableErr.message };
  }

  // 2. Fallback to audit_logs
  const { data: rows, error: auditErr } = await admin
    .from('audit_logs')
    .select('id, new_data, created_at')
    .eq('action', 'GODFATHER_RECOVERY_CHALLENGE')
    .eq('target_entity', 'godfather_recovery')
    .eq('target_id', normalizedEmail)
    .order('created_at', { ascending: false })
    .limit(5);

  if (auditErr || !Array.isArray(rows) || rows.length === 0) {
    return { challenge: null, error: auditErr?.message };
  }

  for (const row of rows) {
    const payload = (row.new_data || {}) as Record<string, unknown>;
    const challengeId = typeof payload.challengeId === 'string' ? payload.challengeId : '';
    if (!challengeId) continue;

    const { data: stateRows } = await admin
      .from('audit_logs')
      .select('new_data, created_at')
      .eq('action', 'GODFATHER_RECOVERY_CHALLENGE_STATE')
      .eq('target_entity', 'godfather_recovery_state')
      .eq('target_id', challengeId)
      .order('created_at', { ascending: false })
      .limit(20);

    let attempts = Number(payload.attempts || 0);
    let usedAt: string | null = null;
    let invalidatedAt: string | null = null;

    if (Array.isArray(stateRows)) {
      for (const s of stateRows) {
        const sData = (s.new_data || {}) as Record<string, unknown>;
        if (!usedAt && typeof sData.usedAt === 'string') usedAt = sData.usedAt;
        if (!invalidatedAt && typeof sData.invalidatedAt === 'string') invalidatedAt = sData.invalidatedAt;
        if (typeof sData.attempts === 'number' && sData.attempts > attempts) {
          attempts = sData.attempts;
        }
      }
    }

    if (usedAt || invalidatedAt) continue;

    return {
      challenge: {
        id: challengeId,
        user_id: String(payload.userId || ''),
        email: normalizedEmail,
        otp_salt: String(payload.otpSalt || ''),
        otp_hash: String(payload.otpHash || ''),
        attempts,
        max_attempts: Number(payload.maxAttempts || 5),
        expires_at: String(payload.expiresAt || ''),
        used_at: null,
        invalidated_at: null,
        correlation_id: typeof payload.correlationId === 'string' ? payload.correlationId : null,
        created_at: String(payload.createdAt || row.created_at || ''),
        storage: 'audit_logs',
      },
    };
  }

  return { challenge: null };
}

export async function updateChallengeState(
  admin: SupabaseClient,
  challenge: RecoveryChallengeRecord,
  patch: { attempts?: number; usedAt?: string; invalidatedAt?: string }
): Promise<{ ok: boolean; conflict?: boolean; error?: string }> {
  if (challenge.storage === 'table') {
    const updatePayload: Record<string, unknown> = {};
    if (typeof patch.attempts === 'number') updatePayload.attempts = patch.attempts;
    if (patch.usedAt) updatePayload.used_at = patch.usedAt;
    if (patch.invalidatedAt) updatePayload.invalidated_at = patch.invalidatedAt;

    const { data, error } = await admin
      .from('godfather_recovery_challenges')
      .update(updatePayload)
      .eq('id', challenge.id)
      .eq('attempts', challenge.attempts)
      .is('used_at', null)
      .is('invalidated_at', null)
      .select('id')
      .maybeSingle();

    if (error) return { ok: false, error: error.message };
    if (!data) return { ok: false, conflict: true };
    return { ok: true };
  }

  const { error } = await (admin.from('audit_logs') as any).insert({
    action: 'GODFATHER_RECOVERY_CHALLENGE_STATE',
    target_entity: 'godfather_recovery_state',
    target_id: challenge.id,
    entity: 'godfather_recovery_state',
    entity_id: challenge.id,
    new_data: {
      ...(typeof patch.attempts === 'number' ? { attempts: patch.attempts } : {}),
      ...(patch.usedAt ? { usedAt: patch.usedAt } : {}),
      ...(patch.invalidatedAt ? { invalidatedAt: patch.invalidatedAt } : {}),
    },
  });

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function saveOperatorCredentialHash(
  admin: SupabaseClient,
  email: string,
  salt: string,
  hash: string,
  correlationId: string
): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  await (admin.from('audit_logs') as any).insert({
    action: 'GODFATHER_OPERATOR_CREDENTIAL',
    target_entity: 'godfather_operator',
    target_id: normalizedEmail,
    entity: 'godfather_operator',
    entity_id: normalizedEmail,
    new_data: {
      email: normalizedEmail,
      salt,
      hash,
      updatedAt: new Date().toISOString(),
      correlationId,
    },
  });
}

export async function getLatestOperatorCredentialHash(
  admin: SupabaseClient,
  email: string
): Promise<{ salt: string; hash: string } | null> {
  const normalizedEmail = email.trim().toLowerCase();
  const { data, error } = await admin
    .from('audit_logs')
    .select('new_data')
    .eq('action', 'GODFATHER_OPERATOR_CREDENTIAL')
    .eq('target_entity', 'godfather_operator')
    .eq('target_id', normalizedEmail)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data?.new_data) return null;
  const payload = data.new_data as Record<string, unknown>;
  if (typeof payload.salt === 'string' && typeof payload.hash === 'string') {
    return { salt: payload.salt, hash: payload.hash };
  }
  return null;
}
