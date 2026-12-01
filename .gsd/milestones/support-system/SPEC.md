# FR8X Support Ticketing System

Status: FINALIZED

## Vision

Give every authenticated FR8X member a private, database-backed path to submit and track complaints and suggestions, while authorized Godfather support staff manage the same tickets with an auditable timeline and working-day SLA.

## Goals

1. Members can submit complaints and suggestions from the profile menu with a description as the only required business field, receive a permanent database-generated ticket number, and track messages and status changes after refresh and reauthentication.
2. Supabase is the authoritative store for tickets, conversations, attachments, status history, support calendar, and email outbox. Private records must never be exposed to unrelated users or public feed modules.
3. Authorized Godfather staff can search and paginate tickets, inspect request details and timeline, assign tickets, add private notes, communicate publicly, and update status through audited transitions.
4. The system targets resolution within two working days using an Asia/Kolkata weekday calendar with configurable work hours and holidays.
5. Ticket and reply emails use the existing verified support email service. Email delivery failure never rolls back a ticket and is recorded for retry.

## Non-Goals

- Publicly posting support requests to Nexus, Feeds, Rates, Auctions, Jobs, or other shared directories.
- Claiming actual delivery when the existing email provider has not accepted the message.
- Production migration or deployment without a connected, authorized production workflow and verification.
- Automatic ticket closure or false resolution to satisfy the SLA.

## Constraints

- Follow the existing signed FR8X user and Godfather sessions; do not rely on frontend role flags.
- Keep RLS enabled and scope direct member access by authenticated owner. Privileged operations remain server-authorized.
- Ticket numbers are allocated atomically in PostgreSQL and are never based on client counters or row counts.
- Every list and search is bounded and paginated; default page size is 50, maximum 100.
- File attachments are optional, privately stored, allowlisted, size-limited, and served through short-lived signed URLs after authorization.
- User-supplied text is rendered as text, not trusted HTML.
- Preserve the separate profile identity/compliance issue flow unless it is explicitly migrated without data loss.

## Success Criteria

- [ ] Profile dropdown provides “Online Complaint & Suggestion” above Sign Out and opens the Support & Feedback Centre.
- [ ] Complaint and suggestion submissions accept blank optional fields and persist in Supabase with a database-generated unique ticket number.
- [ ] Duplicate retries with the same idempotency key return the original ticket.
- [ ] Requesters can view only their own tickets, public messages, and authorized attachment links.
- [ ] Godfather staff with `canManageSupport` can manage all support tickets; other roles are denied server-side.
- [ ] Status changes and public/private messages create durable audit records.
- [ ] Public support replies are visible in the requester’s support inbox and send an email attempt; internal notes are never returned to requesters.
- [ ] SLA deadline uses configured working hours, weekdays, and holidays; overdue tickets remain open and visible for escalation.
- [ ] Failed email delivery is recorded and retryable without creating a second ticket.
- [ ] Migrations, type checks, architectural gates, and acceptance checks pass; deployment is reported only after actual production verification.

## User Stories

### FR8X Member
- I want to report a problem or suggest an improvement from my profile menu and receive a durable ticket number.
- I want to see support replies and status updates in my workspace without searching unrelated messages.

### Authorized Support Operator
- I want a paginated queue with filters, assignment, status, requester conversation, private notes, and a complete timeline.
- I want the system to surface upcoming and overdue SLA deadlines without falsely closing unresolved tickets.

## Technical Requirements

| Requirement | Priority | Notes |
|---|---|---|
| Database-owned ticket counter and transactional initial records | Must-have | Unique ticket and initial history/outbox entry in one database transaction |
| RLS, server-side role checks, rate limits, and idempotency | Must-have | Follow the app's signed session model and Supabase security guidance |
| Private attachments | Must-have | File magic/type/size checks and short-lived access URLs |
| Support email outbox and retry | Must-have | Provider acceptance is recorded; retry does not recreate the ticket |
| User support inbox and admin desk | Must-have | No public-feed integration |
| Business calendar and two-day SLA | Must-have | Asia/Kolkata default; weekends and admin-maintained holidays |
| Three-account staging/deployment validation | Must-have before production | Requires configured users, Supabase migration access, and email provider access |

---

*Last updated: 2026-12-01*
