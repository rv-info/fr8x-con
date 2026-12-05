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

## Constraints

- Keep database reads bounded and paginated; default page size is 50 and maximum page size is 100.
- Preserve RLS and existing ownership checks. Do not broaden case access.
- Keep the existing rate ingestion preview and owner workflows where practical.
- Do not claim a complete antivirus engine where the configured scanner only performs file policy, magic-byte, and signature checks.
