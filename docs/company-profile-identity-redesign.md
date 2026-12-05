# Company profile identity: root-cause review and schema design

**Status:** design/preflight artifact only. It has not been applied to Supabase.  
**Scope:** persistence of the member-facing company label across profile editing and authentication sessions.

## Findings from the repository

1. `public.profiles.company_name` is the company name actually read by profile and member-facing code. It is free text.
2. A second field, `public.profiles.company_id`, coexists with a separate `public.companies` registry. The master schema does not define `profiles.company_id` as a foreign key. Other tables do use company registry IDs. These are distinct concepts but the current profile model allows them to be confused.
3. Multiple application paths write profile rows directly: the client profile service, server `updateUser`, profile API, and admin profile API. Company name is included in generic profile update payloads, so there is no single, auditable write boundary.
4. `handle_new_auth_user()` derives the initial company label from Auth user metadata. Its conflict clause can copy a non-empty metadata value onto a profile row. It only runs after an Auth user is inserted, not on every ordinary login, but it remains a competing writer for a duplicate/provisioning path. `reconcile_auth_profiles()` only inserts missing profile rows in the inspected migration.
5. The checked-in migrations include profile deletion/deduplication rules. In particular, `20261017120000_purge_synthetic_mumbai_duplicates.sql` deletes profiles matching name/company/location heuristics. That is destructive and should not be used as a general identity repair method; verify the production migration history and affected Auth IDs before attributing this incident to it.
6. No production Supabase query, audit log, deployed release, or live row was available in this workspace. Therefore the exact last writer and the correct current company name cannot be proven here.

## Most likely failure mechanism

The symptom “the edit appears saved, then a later session shows another company” is consistent with one of these conditions: the UI updated local/auth cache while the persistent profile row was not updated; the edit targeted a legacy/mismatched profile row; a later writer copied a different value; or the read path hydrated a different profile identity. Current direct-write paths and the lack of company-name history make these cases indistinguishable after the fact. The prior fixed fallback issue could also have left a wrong value already persisted. The repository does **not** prove that `SYB INTERNATIONAL` is the current correct value or that `COGOPORT PRIVATE LIMITED` should be written back. Do not automatically restore either string.

## Target model

For the compatibility release, retain `profiles.company_name` as the sole canonical **member-facing label**. Keep `profiles.company_id` as an independent registry association; never turn an arbitrary legacy text ID into a company name. Route all label changes through one atomic `set_profile_company_name()` RPC and write an append-only history event in the same transaction. First deploy all callers using the RPC; only then enable the database guard that rejects direct changes. Update Auth provisioning conflict behavior before enabling that guard. Registry normalization and membership linking are a separate, reviewed phase because existing `company_id` values have not been validated against `companies.id`.

The normalized end state should then make the legal company entity canonical in `public.companies` and link users through an explicit membership relation (`profile_id UUID REFERENCES profiles(id)`, `company_id TEXT REFERENCES companies(id)`, membership role, status, and primary-membership marker). Support multiple members per company and, if the product requires it, multiple company memberships per member. Read the displayed organization through the active primary membership and `companies.legal_name`; deprecate `profiles.company_name` only after an evidence-backed mapping and every dependent query/API has moved. Do not add that FK or backfill by fuzzy text matching in the first corrective migration.

### Proposed audit table

```sql
CREATE TABLE IF NOT EXISTS public.profile_company_name_history (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  profile_id   uuid NOT NULL,
  old_value    text,
  new_value    text,
  actor_id     uuid,
  actor_email  text,
  source       text NOT NULL,
  changed_at   timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS profile_company_name_history_profile_time_idx
  ON public.profile_company_name_history (profile_id, changed_at DESC);

ALTER TABLE public.profile_company_name_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.profile_company_name_history FROM anon, authenticated;
GRANT SELECT ON public.profile_company_name_history TO authenticated;
CREATE POLICY profile_company_name_history_read_own
  ON public.profile_company_name_history FOR SELECT TO authenticated
  USING (profile_id = (SELECT auth.uid()));
```

The production migration should add a hardened trigger function (SECURITY DEFINER, empty `search_path`, fully qualified object names) that records each actual `company_name` transition. Revoke direct table writes to the history table. Do not seed historical events from the current profile value; that would falsely imply provenance.

```sql
CREATE OR REPLACE FUNCTION public.audit_profile_company_name_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.company_name IS DISTINCT FROM OLD.company_name THEN
    INSERT INTO public.profile_company_name_history
      (profile_id, old_value, new_value, actor_id, actor_email, source)
    VALUES
      (NEW.id, OLD.company_name, NEW.company_name, auth.uid(),
       NULLIF(auth.jwt() ->> 'email', ''),
       COALESCE(NULLIF(current_setting('fr8x.company_name_source', true), ''), 'database'));
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.audit_profile_company_name_change() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS audit_profile_company_name_change ON public.profiles;
CREATE TRIGGER audit_profile_company_name_change
  AFTER UPDATE OF company_name ON public.profiles
  FOR EACH ROW
  WHEN (OLD.company_name IS DISTINCT FROM NEW.company_name)
  EXECUTE FUNCTION public.audit_profile_company_name_change();
```

For database-enforced single-writer behavior, add this guard only after the staged caller migration described below:

```sql
CREATE OR REPLACE FUNCTION public.guard_profile_company_name_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  IF NEW.company_name IS DISTINCT FROM OLD.company_name
     AND current_setting('fr8x.company_name_write', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Use set_profile_company_name() to change the company name'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.guard_profile_company_name_change() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_profile_company_name_change ON public.profiles;
CREATE TRIGGER guard_profile_company_name_change
  BEFORE UPDATE OF company_name ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_company_name_change();
```

The RPC should set both transaction-local context values before updating (`fr8x.company_name_write=on`, `fr8x.company_name_source=profile_rpc`). Trusted server callers should pass an appropriate fixed source label. The context values are for controlled PostgREST application flows, not an authorization substitute; authorization still comes from RPC checks and database grants. Review function ownership and trigger behavior against the deployed Supabase roles before migration.

### Proposed single write function

```sql
CREATE OR REPLACE FUNCTION public.set_profile_company_name(
  p_profile_id uuid,
  p_company_name text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_name text := NULLIF(btrim(p_company_name), '');
  v_row public.profiles%ROWTYPE;
BEGIN
  IF auth.uid() IS DISTINCT FROM p_profile_id
     AND COALESCE(auth.jwt() ->> 'role', '') <> 'service_role' THEN
    RAISE EXCEPTION 'Not authorized to change this profile company name'
      USING ERRCODE = '42501';
  END IF;

  IF v_name ~* '^CMP-[A-Z0-9-]+$' THEN
    RAISE EXCEPTION 'A company registry ID cannot be used as a company name'
      USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('fr8x.company_name_write', 'on', true);
  UPDATE public.profiles AS p
     SET company_name = v_name,
         updated_at = pg_catalog.now()
   WHERE p.id = p_profile_id
   RETURNING p.* INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found; no company name was changed'
      USING ERRCODE = 'P0002';
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'profile_id', v_row.id,
    'company_name', v_row.company_name,
    'updated_at', v_row.updated_at
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.set_profile_company_name(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_profile_company_name(uuid, text) TO authenticated, service_role;
```

The history trigger records the old/new values as part of the same database transaction; if the audit insert fails, the profile update must fail too. An optional `BEFORE UPDATE OF company_name` guard can reject changes unless the transaction-local `fr8x.company_name_write` flag is on. **Do not enable that guard until** all app update paths and the Auth trigger conflict clause have been migrated. Otherwise it can break profile edits or signup. The service-role call must remain server-side; never ship that key to the browser.

## Safe rollout sequence

1. **Production preflight, read-only:** export the target Auth user UUID/email, all profile rows matching UUID/legacy UID/email (bounded), duplicate normalized emails, current company labels, registry IDs and matching company rows. Compare row ownership and timestamps. Preserve the report securely.
2. **Resolve identity:** establish which `profiles.id` belongs to the existing Auth account. Decide the intended legal/display company value from owner-provided records, not from a screenshot or fallback. Do not update if identity is ambiguous.
3. **Add schema:** create history table, function, audit trigger, grants and RLS. No company value is changed by this stage.
4. **Migrate writers:** profile service, `/api/user/profile`, admin profile route, and any trusted server update path call the RPC for company-name changes and omit `company_name` from generic updates. Ensure the UI awaits and displays the RPC-confirmed result.
5. **Protect provisioning:** adjust `handle_new_auth_user()` so `ON CONFLICT` never changes an existing `profiles.company_name` from Auth metadata. New-profile INSERT may still seed an initial value. Do not run a reconciliation function that overwrites an existing profile.
6. **Enable guard:** after all callers are confirmed migrated, reject direct changes that bypass the RPC. Keep signup INSERT and unrelated profile-field updates operational.
7. **Staging verification:** edit company label, inspect returned DB row and one history event; test denied cross-user RPC, blank/invalid ID handling, no-profile behavior, unrelated profile edits, Auth signup and Auth provision/reconciliation; log out and back in and hard-reload.
8. **Production release:** take a database backup, apply the reviewed migration using the project migration workflow, deploy the matching app code, smoke-test the exact account, and inspect Supabase Auth, API, and Postgres logs. Restore a previous value only after the preflight proves the target row and an authorized source establishes the correct name.

## Required tests / acceptance evidence

- The same Auth UUID resolves to exactly one profile row; email fallback cannot select another user's row.
- A successful edit is visible in the RPC response, a fresh profile SELECT, and after a new Auth session.
- Exactly one audit event captures actor/source/old/new/timestamp per actual change; failed updates produce no event.
- A user cannot update another user's profile; an authorized server operation is separately constrained and logged.
- Auth metadata cannot overwrite an existing company label on conflict.
- Empty values and `CMP-*` identifiers are not rendered as legal company names.
- Database RLS remains enabled; service-role credentials remain server-only.
- No production completion is reported until the production version, database migration, row identity, and full logout/login workflow have been checked.
