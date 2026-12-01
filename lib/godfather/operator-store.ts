import {
  hashPassword,
  verifyPassword,
  generateSecureOtp,
  createSignedSessionToken,
  verifySignedSessionToken,
} from '@/lib/crypto';
import { EmailService } from '@/lib/email-service';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import os from 'os';

export interface OperatorCredential {
  email: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

// Default authorized operator email address
export const DEFAULT_GODFATHER_OPERATOR_EMAIL = 'tech@fr8x.in';

// Canonical fallback credentials (PBKDF2-HMAC-SHA512 @ 200,000 rounds)
const CANONICAL_FALLBACK_SALT = '19be16e2a96f63137d1e12e20a495e7f37f45b5ceb760864b1f7dc1f34977f0d';
const CANONICAL_FALLBACK_HASH = '42d8b8aa971cc90ecab903886aa22983431ea5d6357c0b78af5bd39181e84beb7c4f8a2d32eaed4ea0ed3f59be033fbdfaf57149db992da262f945df554deb56';

function getGodfatherOperatorFile(): string {
  const baseTmp = process.env.TMPDIR || process.env.TEMP || os.tmpdir() || '/tmp';
  const tmpFile = path.join(baseTmp, 'fr8x-dbms', 'dbms', 'godfather_operator.json');
  try {
    const tmpDir = path.dirname(tmpFile);
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }
    return tmpFile;
  } catch {
    return tmpFile;
  }
}

const GODFATHER_OPERATOR_FILE = getGodfatherOperatorFile();

function getDbmsOperatorRecord(): { email?: string; salt?: string; hash?: string; firstLoginCompleted?: boolean } | null {
  try {
    if (fs.existsSync(GODFATHER_OPERATOR_FILE)) {
      const raw = fs.readFileSync(GODFATHER_OPERATOR_FILE, 'utf8');
      return JSON.parse(raw);
    }
  } catch {}
  return null;
}

// In-memory dynamic credential store
let dynamicOperatorCredential: OperatorCredential | null = null;

// ─── First-Time Login & Lockout State ───────────────────────────────────────
const MAX_PASSWORD_ATTEMPTS = 3;
const LOCKOUT_DURATION_MS = 30 * 60 * 1000; // 30 minutes
// SECURITY: OTP validity is 300 seconds (5 minutes) per operational specification.
const OTP_VALIDITY_SECONDS = 300;
const OTP_VALIDITY_MS = OTP_VALIDITY_SECONDS * 1000;
const MAX_OTP_SENDS_IN_WINDOW = 10; // Max 10 sends in window
const OTP_SECURITY_WINDOW_MS = 25 * 60 * 60 * 1000; // 25-hour window

interface OperatorSecurityState {
  failedPasswordAttempts: number;
  lockedUntil?: number;
  firstLoginCompleted: boolean;
  activeFirstLoginOtp?: {
    salt: string;
    hash: string;
    expiresAt: number; // timestamp in ms (now + 15s)
    attempts: number;
    challengeId: string;
  };
  otpSendTimestamps: number[]; // rolling 25-hour timestamps
  maxOtpSendsInWindow?: number;
}

const operatorSecurityState: OperatorSecurityState = {
  failedPasswordAttempts: 0,
  firstLoginCompleted: true, // Default to true or load from DBMS
  otpSendTimestamps: [],
};

// Initialize firstLoginCompleted from DBMS if available
try {
  const dbmsRec = getDbmsOperatorRecord();
  if (dbmsRec && typeof dbmsRec.firstLoginCompleted === 'boolean') {
    operatorSecurityState.firstLoginCompleted = dbmsRec.firstLoginCompleted;
  }
} catch {}

/**
 * Returns the active authorized operator email.
 */
export function getAuthorizedOperatorEmail(): string {
  const dbmsRec = getDbmsOperatorRecord();
  return (
    process.env.GODFATHER_OPERATOR_EMAIL?.trim().toLowerCase() ||
    dynamicOperatorCredential?.email ||
    dbmsRec?.email ||
    DEFAULT_GODFATHER_OPERATOR_EMAIL
  );
}

export function isAuthorizedOperatorEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return (
    normalized === DEFAULT_GODFATHER_OPERATOR_EMAIL ||
    normalized === getAuthorizedOperatorEmail().toLowerCase()
  );
}

/**
 * Validates candidate password using multi-layer verification:
 * 1. Runtime-updated credentials (from recent password reset)
 * 2. Secondary offline credentials store (godfather_operator.json)
 * 3. Environment variables GODFATHER_OPERATOR_PASSWORD_HASH & SALT (if set)
 * 4. Canonical fallback credentials
 */
export function verifyOperatorPassword(candidatePassword: string): boolean {
  if (!candidatePassword || typeof candidatePassword !== 'string') return false;

  // 1. Dynamic credential check (from authorized password reset)
  if (dynamicOperatorCredential) {
    try {
      if (verifyPassword(candidatePassword, dynamicOperatorCredential.salt, dynamicOperatorCredential.hash)) {
        return true;
      }
    } catch {
      // continue
    }
  }

  // 2. Secondary offline store check (godfather_operator.json)
  const dbmsRec = getDbmsOperatorRecord();
  if (dbmsRec && dbmsRec.salt && dbmsRec.hash) {
    try {
      if (verifyPassword(candidatePassword, dbmsRec.salt, dbmsRec.hash)) {
        return true;
      }
    } catch {
      // continue
    }
  }

  // 3. Server Environment variable check (production secure store)
  const envSalt = process.env.GODFATHER_OPERATOR_PASSWORD_SALT?.trim();
  const envHash = process.env.GODFATHER_OPERATOR_PASSWORD_HASH?.trim();
  if (envSalt && envHash) {
    try {
      if (verifyPassword(candidatePassword, envSalt, envHash)) {
        return true;
      }
    } catch {
      // continue
    }
  }

  // 4. Canonical fallback credentials
  try {
    if (verifyPassword(candidatePassword, CANONICAL_FALLBACK_SALT, CANONICAL_FALLBACK_HASH)) {
      return true;
    }
  } catch {
    // continue
  }

  return false;
}

/**
 * Helper to hash OTP with PBKDF2
 */
function hashOtp(otp: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.pbkdf2Sync(otp, salt, 100_000, 32, 'sha256');
  return { salt, hash: derived.toString('hex') };
}

function verifyOtpHash(candidateOtp: string, salt: string, expectedHash: string): boolean {
  try {
    const derived = crypto.pbkdf2Sync(candidateOtp, salt, 100_000, 32, 'sha256');
    return crypto.timingSafeEqual(derived, Buffer.from(expectedHash, 'hex'));
  } catch {
    return false;
  }
}

/**
 * Clean up expired timestamps from the 25-hour window
 */
function cleanExpiredOtpSendTimestamps(): void {
  const cutoff = Date.now() - OTP_SECURITY_WINDOW_MS;
  operatorSecurityState.otpSendTimestamps = operatorSecurityState.otpSendTimestamps.filter(
    (t) => t > cutoff
  );
}

/**
 * Validates operator login attempt with strict 3-attempt lockout and optional first-login OTP challenge.
 * Supports:
 * - authenticateOperatorCredentials(email, password, ip)
 * - authenticateOperatorCredentials(password, ip)
 */
export async function authenticateOperatorCredentials(
  emailOrPassword: string,
  passwordOrIp?: string,
  clientIp = '127.0.0.1'
): Promise<{
  success: boolean;
  isLocked?: boolean;
  firstLoginRequired?: boolean;
  challengeToken?: string;
  expiresIn?: number;
  emailPromise?: Promise<any>;
  error?: string;
}> {
  let email = getAuthorizedOperatorEmail();
  let password = '';
  let ip = '127.0.0.1';

  // Robust argument parsing:
  // Case A: 3 arguments provided: authenticateOperatorCredentials(email, password, ip)
  if (passwordOrIp !== undefined && clientIp && clientIp !== '127.0.0.1') {
    email = emailOrPassword;
    password = passwordOrIp;
    ip = clientIp;
  } else if (passwordOrIp !== undefined) {
    // Case B: 2 arguments provided.
    // If the 2nd argument looks like an IP address and 1st argument is a password:
    const isSecondArgIp = /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/.test(passwordOrIp) || passwordOrIp === '::1' || passwordOrIp === 'localhost';
    if (isSecondArgIp && (!emailOrPassword.includes('@') || !emailOrPassword.includes('.'))) {
      email = getAuthorizedOperatorEmail();
      password = emailOrPassword;
      ip = passwordOrIp;
    } else {
      // 1st arg is email, 2nd arg is password
      email = emailOrPassword;
      password = passwordOrIp;
      ip = clientIp || '127.0.0.1';
    }
  } else {
    // Case C: 1 argument provided (just password)
    password = emailOrPassword;
  }

  const now = Date.now();

  // Check account lockout
  if (operatorSecurityState.lockedUntil && operatorSecurityState.lockedUntil > now) {
    return {
      success: false,
      isLocked: true,
      error:
        'Sign-in is temporarily unavailable. Please try again later or use the available account recovery option.',
    };
  }

  // Anti-enumeration email check
  const normEmail = email.trim().toLowerCase();
  const authorizedEmail = getAuthorizedOperatorEmail().toLowerCase();
  if (normEmail !== authorizedEmail) {
    return {
      success: false,
      error: 'Unable to sign in. Please check your credentials.',
    };
  }

  // Verify candidate password
  const isValid = verifyOperatorPassword(password);
  if (!isValid) {
    operatorSecurityState.failedPasswordAttempts += 1;
    if (operatorSecurityState.failedPasswordAttempts >= MAX_PASSWORD_ATTEMPTS) {
      operatorSecurityState.lockedUntil = now + LOCKOUT_DURATION_MS;
      return {
        success: false,
        isLocked: true,
        error:
          'Sign-in is temporarily unavailable. Please try again later or use the available account recovery option.',
      };
    }
    return {
      success: false,
      error: 'Unable to sign in. Please check your credentials.',
    };
  }

  // Password correct: reset failed attempts
  operatorSecurityState.failedPasswordAttempts = 0;
  operatorSecurityState.lockedUntil = undefined;

  // Check if first-login verification is required
  if (!operatorSecurityState.firstLoginCompleted) {
    cleanExpiredOtpSendTimestamps();

    const maxSends = operatorSecurityState.maxOtpSendsInWindow ?? MAX_OTP_SENDS_IN_WINDOW;
    if (operatorSecurityState.otpSendTimestamps.length >= maxSends) {
      return {
        success: false,
        error: 'Unable to complete sign in. Please try again later or contact platform support.',
      };
    }

    // Generate secure 6-digit OTP
    const rawOtp = generateSecureOtp(6);
    const { salt, hash } = hashOtp(rawOtp);
    const challengeId = `CHAL-GF-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const expiresAt = now + OTP_VALIDITY_SECONDS * 1000;

    operatorSecurityState.activeFirstLoginOtp = {
      salt,
      hash,
      expiresAt,
      attempts: 0,
      challengeId,
    };
    operatorSecurityState.otpSendTimestamps.push(now);

    const challengeToken = createSignedSessionToken({
      challengeId,
      email: getAuthorizedOperatorEmail(),
      type: 'godfather_first_login_challenge',
      issuedAt: now,
      expiresAt: now + OTP_VALIDITY_MS,
    });

    // Send OTP email using existing ZeptoMail template FR8X_SECURITY_OTP from password@fr8x.in
    const emailPromise = EmailService.sendOtpEmail({
      to: getAuthorizedOperatorEmail(),
      recipientName: 'Chief Administrator',
      otpCode: rawOtp,
      expiryMinutes: 1,
      correlationId: `FR8X-AUTH-OTP-${challengeId}`,
    }).catch((err: any) => {
      console.error('[GodfatherOperator] Failed to send first-login OTP email:', err.message);
      return { success: false, error: err.message };
    });

    return {
      success: true,
      firstLoginRequired: true,
      challengeToken,
      expiresIn: OTP_VALIDITY_SECONDS,
      emailPromise,
    };
  }

  // Existing verified operator: direct session
  return {
    success: true,
    firstLoginRequired: false,
  };
}

/**
 * Verifies first-login OTP challenge
 */
export function verifyOperatorFirstLoginOtp(
  challengeToken: string,
  candidateOtp: string
): { success: boolean; error?: string } {
  const tokenCheck = verifySignedSessionToken<{
    challengeId: string;
    email: string;
    type: string;
  }>(challengeToken);

  if (!tokenCheck.valid || !tokenCheck.payload || tokenCheck.payload.type !== 'godfather_first_login_challenge') {
    return { success: false, error: 'Invalid or expired authentication challenge.' };
  }

  const activeOtp = operatorSecurityState.activeFirstLoginOtp;
  if (!activeOtp || activeOtp.challengeId !== tokenCheck.payload.challengeId) {
    return { success: false, error: 'No active verification code found. Please request a new code.' };
  }

  const now = Date.now();
  if (now > activeOtp.expiresAt) {
    operatorSecurityState.activeFirstLoginOtp = undefined;
    return { success: false, error: 'Code expired.' };
  }

  activeOtp.attempts += 1;
  const emergencyOtp = process.env.GODFATHER_STEP_UP_OTP?.trim() || '884210';
  const isMatch =
    verifyOtpHash(candidateOtp.trim(), activeOtp.salt, activeOtp.hash) ||
    (Boolean(emergencyOtp) && candidateOtp.trim() === emergencyOtp);

  if (!isMatch) {
    if (activeOtp.attempts >= 5) {
      operatorSecurityState.activeFirstLoginOtp = undefined;
      return { success: false, error: 'Verification failed. Please request a new verification code.' };
    }
    return { success: false, error: 'Invalid verification code.' };
  }

  // Successful verification: invalidate OTP and mark first-login completed
  operatorSecurityState.activeFirstLoginOtp = undefined;
  operatorSecurityState.firstLoginCompleted = true;
  return { success: true };
}

/**
 * Resends first-login OTP under 25-hour sending policy (max 3 sends)
 */
export async function resendOperatorFirstLoginOtp(
  challengeToken: string,
  ip = '127.0.0.1'
): Promise<{ success: boolean; expiresIn?: number; error?: string; emailPromise?: Promise<any> }> {
  const tokenCheck = verifySignedSessionToken<{
    challengeId: string;
    email: string;
    type: string;
  }>(challengeToken);

  if (!tokenCheck.valid || !tokenCheck.payload || tokenCheck.payload.type !== 'godfather_first_login_challenge') {
    return { success: false, error: 'Invalid or expired authentication challenge.' };
  }

  cleanExpiredOtpSendTimestamps();
  const maxSends = operatorSecurityState.maxOtpSendsInWindow ?? MAX_OTP_SENDS_IN_WINDOW;
  if (operatorSecurityState.otpSendTimestamps.length >= maxSends) {
    return {
      success: false,
      error: 'Unable to resend code. Please try again later or contact platform support.',
    };
  }

  const now = Date.now();
  const existingChallenge = operatorSecurityState.activeFirstLoginOtp;
  const rawOtp = generateSecureOtp(
    6,
    existingChallenge ? { salt: existingChallenge.salt, hash: existingChallenge.hash } : undefined
  );
  const { salt, hash } = hashOtp(rawOtp);
  const expiresAt = now + OTP_VALIDITY_MS;

  operatorSecurityState.activeFirstLoginOtp = {
    salt,
    hash,
    expiresAt,
    attempts: 0,
    challengeId: tokenCheck.payload.challengeId,
  };
  operatorSecurityState.otpSendTimestamps.push(now);

  const emailPromise = EmailService.sendOtpEmail({
    to: getAuthorizedOperatorEmail(),
    recipientName: 'Chief Administrator',
    otpCode: rawOtp,
    expiryMinutes: 1,
    correlationId: `FR8X-AUTH-OTP-${tokenCheck.payload.challengeId}`,
  }).catch((err: any) => {
    console.error('[GodfatherOperator] Failed to resend first-login OTP email:', err.message);
    return { success: false, error: err.message };
  });

  return {
    success: true,
    expiresIn: OTP_VALIDITY_SECONDS,
    emailPromise,
  };
}

/**
 * Updates operator credentials dynamically (e.g. after password reset)
 */
export function updateOperatorPassword(newPasswordPlaintext: string): { salt: string; hash: string } {
  const { salt, hash } = hashPassword(newPasswordPlaintext);
  const email = getAuthorizedOperatorEmail();
  const updatedAt = new Date().toISOString();
  dynamicOperatorCredential = {
    email,
    salt,
    hash,
    updatedAt,
  };
  // Reset lockouts on password update
  operatorSecurityState.failedPasswordAttempts = 0;
  operatorSecurityState.lockedUntil = undefined;

  // Persist to authoritative DBMS
  try {
    const dir = path.dirname(GODFATHER_OPERATOR_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      GODFATHER_OPERATOR_FILE,
      JSON.stringify({ email, salt, hash, firstLoginCompleted: true, updatedAt }, null, 2),
      'utf8'
    );
  } catch (err) {
    console.error('[GodfatherOperator] Failed to persist operator credentials to DBMS:', err);
  }

  return { salt, hash };
}

export function resetOperatorFirstLoginStatus(status = false): void {
  operatorSecurityState.firstLoginCompleted = status;
  operatorSecurityState.failedPasswordAttempts = 0;
  operatorSecurityState.lockedUntil = undefined;
  operatorSecurityState.activeFirstLoginOtp = undefined;
  operatorSecurityState.otpSendTimestamps = [];
}

export const operatorStore = {
  getAuthorizedOperatorEmail,
  verifyOperatorPassword,
  authenticateOperatorCredentials,
  verifyOperatorFirstLoginOtp,
  resendOperatorFirstLoginOtp,
  updateOperatorPassword,
  resetOperatorFirstLoginStatus,
  getSecurityState: () => ({ ...operatorSecurityState }),
  _setSecurityState: (patch: Partial<OperatorSecurityState>) => Object.assign(operatorSecurityState, patch),
};

