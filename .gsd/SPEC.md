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

## Constraints

- Keep database reads bounded and paginated; default page size is 50 and maximum page size is 100.
- Preserve RLS and existing ownership checks. Do not broaden case access.
- Keep the existing rate ingestion preview and owner workflows where practical.
- Do not claim a complete antivirus engine where the configured scanner only performs file policy, magic-byte, and signature checks.
