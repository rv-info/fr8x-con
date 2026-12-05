# Global Rate Intelligence and Shared Content Corrections

Status: FINALIZED

## Objective

Make published rates and public community content visible across authenticated FR8X users, make bulk rate ingestion safe and usable by its authorized publisher, improve bulk correction and table handling, and serve the canonical FR8X favicon assets.

## Requirements

1. Authenticated users can browse rates posted by other users. Only an owning user or an authorized operator can change or delete a rate.
2. The rate table supports selecting all visible rows and bulk correcting selected owned rates, alongside individual editing.
3. Rate table columns do not overlap and can be resized by the user.
4. Bulk CSV ingestion is inspected server-side before any database write, and errors are shown to the user.
5. Published feed posts and Nexus topics/reviews intended for community sharing are readable across authenticated users. Confidential cases remain private to their owner/operator.
6. The app serves the canonical FR8X icon/favicons from the asset library.
7. Feed posts and Nexus topics round-trip through shared database models for historical, current, and future records; one user's local cache must not be the only source other users can see.

## Finalized Amendment — Preserve Company Identity Across Sessions

### Objective

Ensure a member's company name remains tied to that member's authoritative profile through login, logout, profile refresh, and profile editing. A cached value, sample identity, internal company ID, or temporary database read failure must never be presented or persisted as a different legal company.

### Requirements

1. Profile, workspace navigation, and login hydration use the authenticated member's profile row as the company-name source; they do not substitute a hard-coded organization name.
2. Cached profile data is only restored when its user ID matches the current Supabase Auth user, and logout removes that cached identity.
3. A profile read error is distinct from a confirmed missing row. A transient read error must not trigger profile creation or a company-name upsert.
4. Login resolves legacy profile identifiers by the authenticated email when a primary-key lookup cannot find the profile, using a bounded query.
5. Profile edits only submit the company value explicitly shown/entered for that member. An absent company must not overwrite an existing value; internal `CMP-*` IDs are not legal company names.
6. Company identity behavior is checked across the profile page, login API, AuthContext, auth guard, and workspace navigation. Existing unrelated account data and authorization remain unchanged.

### Constraints

- Do not make production database changes or infer a member's legal company from a seed, cache, screenshot, or another member's record.
- Preserve Supabase Auth, RLS, profile ownership, and existing account IDs.
- Do not use a fabricated company string as a visual fallback or persistence default.

## Finalized Amendment — Auditable Company-Identity Persistence

### Objective

Prevent company identity from being overwritten silently across profile edits, Auth provisioning, server-side administrative edits, login hydration, and future integrations. Make every change attributable and recoverable without guessing which company name is correct.

### Requirements

1. Keep `profiles.company_name` as the single canonical member-facing company label during the compatibility period; `profiles.company_id` remains a registry reference and must never be rendered as a company name.
2. Route all company-name mutations through one transactional database function and record old value, new value, actor, source, and timestamp in an append-only audit table.
3. The Auth user provisioning trigger must not overwrite an existing profile's company name from mutable Auth metadata.
4. Existing company/profile records are not auto-merged or rewritten by migration. Ambiguous identity values require a reviewed reconciliation report.
5. Preserve RLS and account identity; no service-role key may be exposed to the client.
6. The company profile UI must display the database-confirmed value returned by the update, and surface persistence errors rather than showing optimistic success.

### Constraints

- Production DB access is required before any live backfill or restoration of `COGOPORT PRIVATE LIMITED`.
- The schema proposal and migration draft are not proof that the production migration was applied.

## Constraints

- Keep database reads bounded and paginated; default page size is 50 and maximum page size is 100.
- Preserve RLS and existing ownership checks. Do not broaden case access.
- Keep the existing rate ingestion preview and owner workflows where practical.
- Do not claim a complete antivirus engine where the configured scanner only performs file policy, magic-byte, and signature checks.
