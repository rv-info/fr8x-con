# Godfather Authentication and Recovery Rectification

Status: FINALIZED

## Objective

Repair Godfather administrator login and password recovery without changing existing administrator identities, weakening Supabase Auth or RLS, or claiming production verification without live evidence.

## Requirements

1. Password login authenticates the existing administrator through the authoritative configured provider and retains role-based authorization.
2. Google OAuth and safe `/godfather` callback routing remain functional.
3. Recovery email dispatch is backed by Supabase Auth, reports success only when the provider accepts the request, and uses a non-enumerating response.
4. Recovery OTP verification is tied to the existing email identity, subject to expiry and rate limits, and cannot be replayed.
5. Password updates change the existing Supabase Auth user through a verified recovery session; they never modify process-local credentials as the source of truth.
6. Recovery UI gives accurate dispatch, verification, expiry, attempt, resend, password mismatch, and completion states.
7. Authentication and recovery failures are logged without OTPs, passwords, tokens, or secret values.
8. Unauthorized users remain denied; no duplicate admin, password reset shortcut, weakened RLS, or frontend privilege flag is introduced.
9. Existing DB/Auth identities and records are preserved. Staging and production validation are reported separately from local code verification.

## Constraints

- Keep Supabase as the authentication authority.
- Prefer Supabase's native password recovery OTP/link and authenticated `updateUser` flow over custom parallel OTP storage.
- Do not access or reveal secret environment values.
- Production logs, provider configuration, real email delivery, administrator sign-in, and deployment require authorized environment access; never imply these were inspected if unavailable.
- Follow the existing project quality gate when its dependencies are available.
