# Godfather Authentication and Recovery Plan

## Phase 1 — Authentication and recovery audit

- Trace current login, OAuth, reset, email dispatch, storage, role checks, redirects, and session behavior.
- Record code-proven root causes separately from production facts that require staging access.
- Preserve existing account identity and role authorization.

## Phase 2 — Supabase-native recovery repair

- Use Supabase Auth recovery request and six-digit recovery verification.
- Update the existing authenticated user's password after successful recovery verification.
- Remove reliance on process-local password updates and conflicting custom OTP storage for this workflow.
- Ensure request responses do not reveal account existence and indicate success only after Auth accepts dispatch.
- Apply bounded attempt/rate policies supported by Auth and accurately surfaced by the UI.

## Phase 3 — Recovery UI and auth regression protection

- Improve OTP input, expiry/resend feedback, password confirmation, visibility controls, and status messages.
- Add focused tests for authorization boundaries, recovery request/verify/update calls, expiry/replay and safe error handling using mocks or staging-safe fixtures.
- Run typecheck, build, and project architecture gates where available.

## Phase 4 — Staging and production verification

- Verify real email provider, redirect allowlist, Google provider, administrator login, OTP reset, new/old password outcomes, role preservation, and session refresh in authorized staging.
- Deploy only with authenticated deployment access and verify the deployed build.
- Record unavailable checks as blocked rather than inferred success.
