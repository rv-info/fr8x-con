# FR8X Support System Roadmap

Status: Local implementation complete through Phase 4; Phase 5 has verification and production rollout gates outstanding.

## Phase 1 — Durable private ticket foundation (implemented locally)

- Add additive Supabase migrations for ticket/message/attachment/status/outbox/calendar tables, atomic ticket allocation, SLA calculation, indexes, grants, and RLS.
- Add typed database access and authenticated member/admin APIs with bounded pagination, server-side authorization, idempotency, and rate limits.
- Retire the in-memory issue-report behavior without breaking the separate profile identity correction request.
- Persist initial status history and email outbox with each ticket transaction.

## Phase 2 — Member support centre (implemented locally)

- Add “Online Complaint & Suggestion” to the profile dropdown.
- Build the complaint/suggestion submission modal with optional metadata, safe optional file upload, confirmation, and clear result/error states.
- Add a private “My Complaints & Suggestions” tracking page with public conversation, status, SLA and resolution details.

## Phase 3 — Godfather support desk (implemented locally)

- Add the dedicated support desk route and navigation entry.
- Enforce `canManageSupport` on every server endpoint.
- Implement summary metrics, bounded search and filters, ticket details/timeline, assignment, public replies, private notes, status transitions, reopen/resolve actions, and history.

## Phase 4 — Email and SLA operations (implemented locally)

- Dispatch acknowledgement and reply email from the durable outbox through the existing verified FR8X mailer.
- Add retry/lease handling and delivery audit state.
- Add configurable calendar and working-hour SLA management, upcoming/overdue views, and escalation notices.

## Phase 5 — Verification and release readiness

- Add focused unit/database/API/UI checks for owner privacy, role boundaries, idempotency, simultaneous ticket allocation, status history, attachments, SLA calculation, and email failure recovery.
- Run project architectural gates and build; perform responsive visual review.
- Prepare migration and deployment instructions. Production execution requires authorized environment access and independent user/admin accounts.
