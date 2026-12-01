-- Private, database-backed complaint and suggestion workflow.
-- Member-facing writes are routed through authenticated server endpoints.

CREATE TABLE IF NOT EXISTS public.support_ticket_counters (
  ticket_year SMALLINT PRIMARY KEY,
  last_value BIGINT NOT NULL CHECK (last_value > 0)
);

CREATE TABLE IF NOT EXISTS public.support_work_calendar (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  working_days SMALLINT[] NOT NULL DEFAULT ARRAY[1,2,3,4,5]::SMALLINT[],
  work_start TIME NOT NULL DEFAULT TIME '09:00',
  work_end TIME NOT NULL DEFAULT TIME '18:00',
  holidays DATE[] NOT NULL DEFAULT ARRAY[]::DATE[],
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (work_end > work_start)
);

INSERT INTO public.support_work_calendar (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.support_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_type TEXT NOT NULL CHECK (request_type IN ('complaint','suggestion')),
  label TEXT NOT NULL,
  sort_order SMALLINT NOT NULL DEFAULT 100,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (request_type, label)
);
CREATE INDEX IF NOT EXISTS idx_support_categories_active
  ON public.support_categories (request_type, is_active, sort_order, label);

INSERT INTO public.support_categories(request_type,label,sort_order) VALUES
  ('complaint','Login & Authentication',10),('complaint','Technical Issues',20),
  ('complaint','Freight Rates & Rate Matrix',30),('complaint','Nexus Trade Intelligence',40),
  ('complaint','Reverse Auctions & Bidding',50),('complaint','Jobs Board',60),
  ('complaint','Company Registration',70),('complaint','Profile & KYC',80),
  ('complaint','Billing & Subscription',90),('complaint','User Interface & Experience',100),
  ('complaint','Data Visibility & Synchronization',110),('complaint','Security & Privacy',120),
  ('complaint','General Complaint',130),('complaint','Other',140),
  ('suggestion','Product Improvement Suggestion',10),('suggestion','User Interface & Experience',20),
  ('suggestion','Freight Rates & Rate Matrix',30),('suggestion','Nexus Trade Intelligence',40),
  ('suggestion','Reverse Auctions & Bidding',50),('suggestion','Jobs Board',60),
  ('suggestion','Data Visibility & Synchronization',70),('suggestion','Other',80)
ON CONFLICT (request_type,label) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number TEXT NOT NULL UNIQUE,
  requester_user_id TEXT NOT NULL,
  requester_auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  requester_name TEXT NOT NULL,
  requester_email TEXT NOT NULL,
  company_name TEXT,
  request_type TEXT NOT NULL CHECK (request_type IN ('complaint', 'suggestion')),
  category TEXT,
  subject TEXT,
  description TEXT NOT NULL CHECK (length(btrim(description)) > 0),
  related_module TEXT,
  status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted','acknowledged','assigned','under_review','awaiting_user','in_progress','resolved','closed','reopened')),
  assigned_to TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  first_response_at TIMESTAMPTZ,
  resolution_due_at TIMESTAMPTZ NOT NULL,
  resolved_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  resolution_summary TEXT,
  delay_reason TEXT,
  revised_resolution_due_at TIMESTAMPTZ,
  email_acknowledgement_status TEXT NOT NULL DEFAULT 'queued'
    CHECK (email_acknowledgement_status IN ('queued','accepted','failed')),
  email_delivery_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (email_delivery_status IN ('pending','processing','accepted','failed')),
  idempotency_key UUID NOT NULL,
  UNIQUE (requester_user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_requester_created
  ON public.support_tickets (requester_user_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status_due
  ON public.support_tickets (status, resolution_due_at);
CREATE INDEX IF NOT EXISTS idx_support_tickets_assignee_status
  ON public.support_tickets (assigned_to, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_tickets_type_category
  ON public.support_tickets (request_type, category, created_at DESC);

CREATE TABLE IF NOT EXISTS public.support_ticket_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  sender_user_id TEXT NOT NULL,
  sender_auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('requester','support')),
  message_content TEXT NOT NULL CHECK (length(btrim(message_content)) > 0),
  message_visibility TEXT NOT NULL DEFAULT 'public' CHECK (message_visibility IN ('public','internal')),
  idempotency_key UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at TIMESTAMPTZ,
  UNIQUE (ticket_id, idempotency_key),
  CHECK (sender_role = 'support' OR message_visibility = 'public')
);
CREATE INDEX IF NOT EXISTS idx_support_messages_ticket_created
  ON public.support_ticket_messages (ticket_id, created_at, id);

CREATE TABLE IF NOT EXISTS public.support_ticket_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  uploaded_by TEXT NOT NULL,
  original_file_name TEXT NOT NULL,
  storage_path TEXT NOT NULL UNIQUE,
  file_type TEXT NOT NULL,
  file_size BIGINT NOT NULL CHECK (file_size > 0 AND file_size <= 10485760),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_support_attachments_ticket
  ON public.support_ticket_attachments (ticket_id, created_at);

CREATE TABLE IF NOT EXISTS public.support_ticket_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  changed_by TEXT NOT NULL,
  change_reason TEXT,
  idempotency_key UUID NOT NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (ticket_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_support_status_history_ticket
  ON public.support_ticket_status_history (ticket_id, changed_at, id);

CREATE TABLE IF NOT EXISTS public.support_email_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  recipient_email TEXT NOT NULL,
  email_type TEXT NOT NULL CHECK (email_type IN ('acknowledgement','public_reply','resolution','status_update','requester_reply')),
  email_subject TEXT NOT NULL,
  email_body TEXT NOT NULL,
  idempotency_key UUID NOT NULL,
  delivery_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (delivery_status IN ('pending','processing','accepted','failed')),
  retry_count INTEGER NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  last_error TEXT,
  next_retry_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at TIMESTAMPTZ,
  UNIQUE (ticket_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_support_outbox_retry
  ON public.support_email_outbox (delivery_status, next_retry_at, created_at)
  WHERE delivery_status IN ('pending','failed','processing');

CREATE OR REPLACE FUNCTION public.calculate_support_resolution_due(p_submitted_at TIMESTAMPTZ, p_working_days INTEGER DEFAULT 2)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
STABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_timezone TEXT;
  v_working_days SMALLINT[];
  v_work_start TIME;
  v_work_end TIME;
  v_holidays DATE[];
  v_local TIMESTAMP;
  v_day DATE;
  v_time TIME;
  v_remaining INTERVAL;
  v_available INTERVAL;
BEGIN
  SELECT timezone, working_days, work_start, work_end, holidays
    INTO v_timezone, v_working_days, v_work_start, v_work_end, v_holidays
    FROM public.support_work_calendar WHERE id = 1;

  v_local := p_submitted_at AT TIME ZONE v_timezone;
  v_day := v_local::DATE;
  v_time := v_local::TIME;
  v_remaining := (v_work_end - v_work_start) * greatest(p_working_days,1);

  FOR i IN 1..370 LOOP
    IF extract(isodow FROM v_day)::SMALLINT = ANY(v_working_days)
       AND NOT (v_day = ANY(v_holidays)) THEN
      IF v_time < v_work_start THEN
        v_time := v_work_start;
      ELSIF v_time >= v_work_end THEN
        v_day := v_day + 1;
        v_time := v_work_start;
        CONTINUE;
      END IF;

      v_available := (v_day + v_work_end) - (v_day + v_time);
      IF v_available >= v_remaining THEN
        RETURN (v_day + v_time + v_remaining) AT TIME ZONE v_timezone;
      END IF;
      v_remaining := v_remaining - v_available;
    END IF;
    v_day := v_day + 1;
    v_time := v_work_start;
  END LOOP;

  RAISE EXCEPTION 'Unable to calculate support SLA deadline within the configured calendar';
END;
$$;

CREATE OR REPLACE FUNCTION public.create_support_ticket(
  p_requester_user_id TEXT,
  p_requester_auth_user_id UUID,
  p_requester_name TEXT,
  p_requester_email TEXT,
  p_company_name TEXT,
  p_request_type TEXT,
  p_category TEXT,
  p_subject TEXT,
  p_description TEXT,
  p_related_module TEXT,
  p_idempotency_key UUID
)
RETURNS public.support_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_existing public.support_tickets;
  v_ticket public.support_tickets;
  v_year SMALLINT;
  v_counter BIGINT;
  v_now TIMESTAMPTZ := clock_timestamp();
BEGIN
  SELECT * INTO v_existing FROM public.support_tickets
   WHERE requester_user_id = p_requester_user_id AND idempotency_key = p_idempotency_key;
  IF FOUND THEN RETURN v_existing; END IF;

  IF p_request_type NOT IN ('complaint','suggestion') OR length(btrim(coalesce(p_description,''))) = 0 THEN
    RAISE EXCEPTION 'Invalid support request';
  END IF;

  SELECT extract(year FROM v_now AT TIME ZONE timezone)::SMALLINT
    INTO v_year FROM public.support_work_calendar WHERE id = 1;
  INSERT INTO public.support_ticket_counters(ticket_year, last_value)
  VALUES (v_year, 1)
  ON CONFLICT (ticket_year) DO UPDATE
    SET last_value = public.support_ticket_counters.last_value + 1
  RETURNING last_value INTO v_counter;

  INSERT INTO public.support_tickets (
    ticket_number, requester_user_id, requester_auth_user_id, requester_name, requester_email,
    company_name, request_type, category, subject, description, related_module,
    resolution_due_at, idempotency_key, created_at, updated_at
  ) VALUES (
    'FR8X-SUP-' || v_year::TEXT || '-' || lpad(v_counter::TEXT, 6, '0'),
    p_requester_user_id, p_requester_auth_user_id, left(btrim(p_requester_name), 160),
    lower(btrim(p_requester_email)), nullif(left(btrim(coalesce(p_company_name,'')), 200),''),
    p_request_type, nullif(left(btrim(coalesce(p_category,'')), 100),''),
    nullif(left(btrim(coalesce(p_subject,'')), 200),''), btrim(p_description),
    nullif(left(btrim(coalesce(p_related_module,'')), 100),''),
    public.calculate_support_resolution_due(v_now), p_idempotency_key, v_now, v_now
  )
  ON CONFLICT (requester_user_id, idempotency_key) DO NOTHING
  RETURNING * INTO v_ticket;

  IF NOT FOUND THEN
    SELECT * INTO v_ticket FROM public.support_tickets
     WHERE requester_user_id = p_requester_user_id AND idempotency_key = p_idempotency_key;
    RETURN v_ticket;
  END IF;

  INSERT INTO public.support_ticket_status_history(ticket_id, previous_status, new_status, changed_by, change_reason, idempotency_key)
  VALUES (v_ticket.id, NULL, 'submitted', p_requester_user_id, 'Ticket submitted by requester', p_idempotency_key);

  INSERT INTO public.support_email_outbox(ticket_id, recipient_email, email_type, email_subject, email_body, idempotency_key)
  VALUES (
    v_ticket.id, v_ticket.requester_email, 'acknowledgement',
    'FR8X Support | Your Ticket ' || v_ticket.ticket_number || ' Has Been Registered',
    'Dear ' || v_ticket.requester_name || E'\n\nThank you for contacting FR8X Support. Your ' || upper(v_ticket.request_type) ||
    ' has been registered.\n\nTicket Number: ' || v_ticket.ticket_number ||
    E'\nRequest Type: ' || upper(v_ticket.request_type) || E'\nCategory: ' || coalesce(v_ticket.category,'Not provided') ||
    E'\nSubject: ' || coalesce(v_ticket.subject,'Not provided') || E'\nSubmitted On: ' || to_char(v_ticket.created_at AT TIME ZONE 'Asia/Kolkata','DD Mon YYYY HH24:MI') ||
    E' IST\n\nYour Submitted Description:\n' || v_ticket.description ||
    E'\n\nResolution Commitment: Our target is two working days, subject to the FR8X support calendar.\n\nRegards,\nFR8X Support Team\nsupport@fr8x.in\nwww.fr8x.in', p_idempotency_key
  );

  RETURN v_ticket;
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_support_email_outbox(p_limit INTEGER DEFAULT 20)
RETURNS SETOF public.support_email_outbox
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH candidates AS (
    SELECT id FROM public.support_email_outbox
     WHERE (delivery_status IN ('pending','failed') AND next_retry_at <= now())
        OR (delivery_status = 'processing' AND locked_until < now())
     ORDER BY created_at, id
     FOR UPDATE SKIP LOCKED
     LIMIT least(greatest(coalesce(p_limit,20),1),50)
  )
  UPDATE public.support_email_outbox o
     SET delivery_status = 'processing', retry_count = o.retry_count + 1,
         locked_until = now() + interval '5 minutes'
    FROM candidates c WHERE o.id = c.id
  RETURNING o.*;
$$;

CREATE OR REPLACE FUNCTION public.record_support_ticket_update(
  p_ticket_id UUID,
  p_actor_user_id TEXT,
  p_new_status TEXT DEFAULT NULL,
  p_assigned_to TEXT DEFAULT NULL,
  p_change_reason TEXT DEFAULT NULL,
  p_public_message TEXT DEFAULT NULL,
  p_internal_note TEXT DEFAULT NULL,
  p_resolution_summary TEXT DEFAULT NULL,
  p_delay_reason TEXT DEFAULT NULL,
  p_idempotency_key UUID DEFAULT NULL
)
RETURNS public.support_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ticket public.support_tickets;
  v_previous_status TEXT;
  v_previous_assignee TEXT;
  v_status_message TEXT;
BEGIN
  SELECT * INTO v_ticket FROM public.support_tickets WHERE id = p_ticket_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Support ticket not found'; END IF;
  v_previous_status := v_ticket.status;
  v_previous_assignee := v_ticket.assigned_to;
  IF p_idempotency_key IS NULL THEN RAISE EXCEPTION 'An idempotency key is required'; END IF;
  IF EXISTS (SELECT 1 FROM public.support_ticket_messages WHERE ticket_id = p_ticket_id AND idempotency_key = p_idempotency_key)
     OR EXISTS (SELECT 1 FROM public.support_ticket_status_history WHERE ticket_id = p_ticket_id AND idempotency_key = p_idempotency_key) THEN
    RETURN v_ticket;
  END IF;

  IF p_new_status IS NOT NULL AND p_new_status NOT IN ('submitted','acknowledged','assigned','under_review','awaiting_user','in_progress','resolved','closed','reopened') THEN
    RAISE EXCEPTION 'Invalid support ticket status';
  END IF;

  UPDATE public.support_tickets SET
    status = coalesce(p_new_status, status),
    assigned_to = CASE WHEN p_assigned_to IS NOT NULL THEN nullif(btrim(p_assigned_to),'') ELSE assigned_to END,
    first_response_at = CASE WHEN p_public_message IS NOT NULL AND first_response_at IS NULL THEN now() ELSE first_response_at END,
    resolved_at = CASE WHEN p_new_status = 'resolved' THEN now() WHEN p_new_status = 'reopened' THEN NULL ELSE resolved_at END,
    closed_at = CASE WHEN p_new_status = 'closed' THEN now() WHEN p_new_status = 'reopened' THEN NULL ELSE closed_at END,
    resolution_summary = coalesce(p_resolution_summary, resolution_summary),
    delay_reason = coalesce(nullif(btrim(p_delay_reason),''), delay_reason),
    revised_resolution_due_at = CASE
      WHEN nullif(btrim(p_delay_reason),'') IS NOT NULL THEN public.calculate_support_resolution_due(now(),1)
      WHEN p_new_status = 'reopened' THEN NULL ELSE revised_resolution_due_at END,
    updated_at = now()
  WHERE id = p_ticket_id RETURNING * INTO v_ticket;

  IF p_new_status IS NOT NULL AND p_new_status <> v_previous_status THEN
    INSERT INTO public.support_ticket_status_history(ticket_id, previous_status, new_status, changed_by, change_reason, idempotency_key)
    VALUES (p_ticket_id, v_previous_status, p_new_status, p_actor_user_id, nullif(btrim(coalesce(p_change_reason,'')),''), p_idempotency_key);
  END IF;

  IF p_assigned_to IS NOT NULL AND nullif(btrim(p_assigned_to),'') IS DISTINCT FROM v_previous_assignee THEN
    INSERT INTO public.support_ticket_status_history(ticket_id, previous_status, new_status, changed_by, change_reason, idempotency_key)
    VALUES (p_ticket_id, v_ticket.status, v_ticket.status, p_actor_user_id,
      'Assigned to ' || coalesce(v_ticket.assigned_to,'Unassigned'),
      CASE WHEN p_new_status IS NOT NULL AND p_new_status <> v_previous_status THEN md5(p_idempotency_key::TEXT || ':assignment')::UUID ELSE p_idempotency_key END);
  END IF;

  IF nullif(btrim(coalesce(p_delay_reason,'')),'') IS NOT NULL OR nullif(btrim(coalesce(p_resolution_summary,'')),'') IS NOT NULL THEN
    INSERT INTO public.support_ticket_status_history(ticket_id, previous_status, new_status, changed_by, change_reason, idempotency_key)
    VALUES (p_ticket_id, v_ticket.status, v_ticket.status, p_actor_user_id,
      CASE WHEN nullif(btrim(coalesce(p_delay_reason,'')),'') IS NOT NULL THEN 'SLA delay reason recorded' ELSE 'Resolution summary updated' END,
      CASE WHEN (p_new_status IS NOT NULL AND p_new_status <> v_previous_status)
        OR (p_assigned_to IS NOT NULL AND nullif(btrim(p_assigned_to),'') IS DISTINCT FROM v_previous_assignee)
        THEN md5(p_idempotency_key::TEXT || ':details')::UUID ELSE p_idempotency_key END);
  END IF;

  IF nullif(btrim(coalesce(p_public_message,'')),'') IS NOT NULL THEN
    INSERT INTO public.support_ticket_messages(ticket_id, sender_user_id, sender_role, message_content, message_visibility, idempotency_key)
    VALUES (p_ticket_id, p_actor_user_id, 'support', btrim(p_public_message), 'public', p_idempotency_key);
    INSERT INTO public.support_email_outbox(ticket_id, recipient_email, email_type, email_subject, email_body, idempotency_key)
    VALUES (p_ticket_id, v_ticket.requester_email,
      CASE WHEN p_new_status = 'resolved' THEN 'resolution' ELSE 'public_reply' END,
      'FR8X Support | Update on Ticket ' || v_ticket.ticket_number,
      'There is a new update on your FR8X support ticket ' || v_ticket.ticket_number || E':\n\n' || btrim(p_public_message), p_idempotency_key);
  END IF;

  IF (v_ticket.status IS DISTINCT FROM v_previous_status OR nullif(btrim(coalesce(p_delay_reason,'')),'') IS NOT NULL)
     AND nullif(btrim(coalesce(p_public_message,'')),'') IS NULL THEN
    v_status_message := CASE
      WHEN v_ticket.status = 'resolved' THEN 'Your request ' || v_ticket.ticket_number || ' has been resolved. Summary: ' || coalesce(v_ticket.resolution_summary,'Please review the support conversation for resolution details.')
      WHEN nullif(btrim(coalesce(p_delay_reason,'')),'') IS NOT NULL THEN 'Your request ' || v_ticket.ticket_number || ' needs additional investigation. Reason: ' || btrim(p_delay_reason) || '. Revised target: ' || coalesce(v_ticket.revised_resolution_due_at::TEXT,'to be confirmed') || '. The ticket remains open.'
      ELSE 'The status of your request ' || v_ticket.ticket_number || ' is now ' || replace(v_ticket.status,'_',' ') || '.'
    END;
    INSERT INTO public.support_ticket_messages(ticket_id,sender_user_id,sender_role,message_content,message_visibility,idempotency_key)
    VALUES (p_ticket_id,p_actor_user_id,'support',v_status_message,'public',md5(p_idempotency_key::TEXT || ':status-public')::UUID);
    INSERT INTO public.support_email_outbox(ticket_id,recipient_email,email_type,email_subject,email_body,idempotency_key)
    VALUES (p_ticket_id,v_ticket.requester_email,
      CASE WHEN v_ticket.status = 'resolved' THEN 'resolution' ELSE 'status_update' END,
      'FR8X Support | Update on Ticket ' || v_ticket.ticket_number,v_status_message,md5(p_idempotency_key::TEXT || ':status-public')::UUID);
  END IF;

  IF nullif(btrim(coalesce(p_internal_note,'')),'') IS NOT NULL THEN
    INSERT INTO public.support_ticket_messages(ticket_id, sender_user_id, sender_role, message_content, message_visibility, idempotency_key)
    VALUES (p_ticket_id, p_actor_user_id, 'support', btrim(p_internal_note), 'internal', p_idempotency_key);
  END IF;

  RETURN v_ticket;
END;
$$;

CREATE OR REPLACE FUNCTION public.enqueue_support_sla_escalations()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ticket public.support_tickets;
  v_calendar public.support_work_calendar;
  v_day DATE;
  v_count INTEGER := 0;
  v_user_key UUID;
  v_admin_key UUID;
  v_user_message TEXT;
BEGIN
  SELECT * INTO v_calendar FROM public.support_work_calendar WHERE id = 1;
  v_day := (now() AT TIME ZONE v_calendar.timezone)::DATE;
  FOR v_ticket IN
    SELECT * FROM public.support_tickets
     WHERE resolution_due_at < now() AND status NOT IN ('resolved','closed')
     ORDER BY resolution_due_at, created_at
     LIMIT 100
  LOOP
    v_user_key := md5(v_ticket.id::TEXT || ':sla:user:' || v_day::TEXT)::UUID;
    v_admin_key := md5(v_ticket.id::TEXT || ':sla:admin:' || v_day::TEXT)::UUID;
    IF EXISTS (SELECT 1 FROM public.support_ticket_messages WHERE ticket_id = v_ticket.id AND idempotency_key = v_user_key) THEN
      CONTINUE;
    END IF;
    UPDATE public.support_tickets SET
      revised_resolution_due_at = public.calculate_support_resolution_due(now(),1),
      delay_reason = coalesce(nullif(btrim(delay_reason),''),'The support team needs additional investigation time.'),
      updated_at = now()
    WHERE id = v_ticket.id RETURNING * INTO v_ticket;

    v_user_message := 'We are sorry that ticket ' || v_ticket.ticket_number || ' needs additional investigation. It remains open. Reason: ' ||
      coalesce(v_ticket.delay_reason,'Additional investigation is required.') || ' Revised target: ' ||
      to_char(v_ticket.revised_resolution_due_at AT TIME ZONE v_calendar.timezone,'DD Mon YYYY HH24:MI') || ' ' || v_calendar.timezone || '.';

    INSERT INTO public.support_ticket_messages(ticket_id,sender_user_id,sender_role,message_content,message_visibility,idempotency_key)
    VALUES (v_ticket.id,'support-system','support',v_user_message,'public',v_user_key)
    ON CONFLICT (ticket_id,idempotency_key) DO NOTHING;
    INSERT INTO public.support_ticket_messages(ticket_id,sender_user_id,sender_role,message_content,message_visibility,idempotency_key)
    VALUES (v_ticket.id,'support-system','support',
      'SLA overdue. Requester was notified. Revised due: ' || coalesce(v_ticket.revised_resolution_due_at::TEXT,'unavailable'),
      'internal',v_admin_key)
    ON CONFLICT (ticket_id,idempotency_key) DO NOTHING;
    INSERT INTO public.support_email_outbox(ticket_id,recipient_email,email_type,email_subject,email_body,idempotency_key)
    VALUES (v_ticket.id,v_ticket.requester_email,'status_update','FR8X Support | Delay update for ' || v_ticket.ticket_number,v_user_message,v_user_key)
    ON CONFLICT (ticket_id,idempotency_key) DO NOTHING;
    INSERT INTO public.support_email_outbox(ticket_id,recipient_email,email_type,email_subject,email_body,idempotency_key)
    VALUES (v_ticket.id,'support@fr8x.in','status_update','FR8X Support | SLA overdue: ' || v_ticket.ticket_number,
      'SLA overdue for ' || v_ticket.ticket_number || '. Assigned to: ' || coalesce(v_ticket.assigned_to,'Unassigned') ||
      E'\nRequester: ' || v_ticket.requester_name || ' (' || v_ticket.requester_email || ')' || E'\nReason: ' || coalesce(v_ticket.delay_reason,''),v_admin_key)
    ON CONFLICT (ticket_id,idempotency_key) DO NOTHING;
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.enqueue_support_sla_reminders()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ticket public.support_tickets;
  v_calendar public.support_work_calendar;
  v_day DATE;
  v_count INTEGER := 0;
  v_user_key UUID;
  v_admin_key UUID;
  v_message TEXT;
BEGIN
  SELECT * INTO v_calendar FROM public.support_work_calendar WHERE id = 1;
  v_day := (now() AT TIME ZONE v_calendar.timezone)::DATE;
  FOR v_ticket IN
    SELECT * FROM public.support_tickets
     WHERE resolution_due_at > now() AND resolution_due_at <= now() + interval '4 hours'
       AND status NOT IN ('resolved','closed')
     ORDER BY resolution_due_at, created_at
     LIMIT 100
  LOOP
    v_user_key := md5(v_ticket.id::TEXT || ':sla:reminder:user:' || v_day::TEXT)::UUID;
    v_admin_key := md5(v_ticket.id::TEXT || ':sla:reminder:admin:' || v_day::TEXT)::UUID;
    v_message := 'Your support ticket ' || v_ticket.ticket_number || ' is still open. Our target resolution time is approaching (' ||
      to_char(v_ticket.resolution_due_at AT TIME ZONE v_calendar.timezone,'DD Mon YYYY HH24:MI') || ' ' || v_calendar.timezone ||
      '). We will keep you updated if more investigation time is needed.';
    INSERT INTO public.support_ticket_messages(ticket_id,sender_user_id,sender_role,message_content,message_visibility,idempotency_key)
    VALUES (v_ticket.id,'support-system','support',v_message,'public',v_user_key)
    ON CONFLICT (ticket_id,idempotency_key) DO NOTHING;
    INSERT INTO public.support_ticket_messages(ticket_id,sender_user_id,sender_role,message_content,message_visibility,idempotency_key)
    VALUES (v_ticket.id,'support-system','support',
      'SLA deadline approaches at ' || v_ticket.resolution_due_at::TEXT || '. Owner: ' || coalesce(v_ticket.assigned_to,'Unassigned'),
      'internal',v_admin_key)
    ON CONFLICT (ticket_id,idempotency_key) DO NOTHING;
    INSERT INTO public.support_email_outbox(ticket_id,recipient_email,email_type,email_subject,email_body,idempotency_key)
    VALUES (v_ticket.id,v_ticket.requester_email,'status_update','FR8X Support | SLA reminder: ' || v_ticket.ticket_number,v_message,v_user_key)
    ON CONFLICT (ticket_id,idempotency_key) DO NOTHING;
    INSERT INTO public.support_email_outbox(ticket_id,recipient_email,email_type,email_subject,email_body,idempotency_key)
    VALUES (v_ticket.id,'support@fr8x.in','status_update','FR8X Support | SLA approaching: ' || v_ticket.ticket_number,
      'SLA deadline approaches for ' || v_ticket.ticket_number || '. Assigned to: ' || coalesce(v_ticket.assigned_to,'Unassigned') ||
      E'\nRequester: ' || v_ticket.requester_name || ' (' || v_ticket.requester_email || ')',v_admin_key)
    ON CONFLICT (ticket_id,idempotency_key) DO NOTHING;
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.reply_to_support_ticket(
  p_ticket_id UUID,
  p_requester_user_id TEXT,
  p_requester_auth_user_id UUID,
  p_message TEXT,
  p_idempotency_key UUID
)
RETURNS public.support_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ticket public.support_tickets;
  v_previous_status TEXT;
BEGIN
  SELECT * INTO v_ticket FROM public.support_tickets
   WHERE id = p_ticket_id AND requester_user_id = p_requester_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Support ticket not found'; END IF;
  v_previous_status := v_ticket.status;
  IF v_ticket.status = 'closed' AND v_ticket.closed_at < now() - interval '30 days' THEN
    RAISE EXCEPTION 'The 30-day reopening period has ended';
  END IF;
  IF p_idempotency_key IS NULL OR length(btrim(coalesce(p_message,''))) = 0 THEN RAISE EXCEPTION 'Reply text and idempotency key are required'; END IF;
  IF EXISTS (SELECT 1 FROM public.support_ticket_messages WHERE ticket_id = p_ticket_id AND idempotency_key = p_idempotency_key) THEN
    RETURN v_ticket;
  END IF;

  INSERT INTO public.support_ticket_messages(
    ticket_id, sender_user_id, sender_auth_user_id, sender_role, message_content, message_visibility, idempotency_key
  ) VALUES (p_ticket_id, p_requester_user_id, p_requester_auth_user_id, 'requester', btrim(p_message), 'public', p_idempotency_key);

  UPDATE public.support_tickets SET
    status = CASE WHEN status = 'awaiting_user' THEN 'in_progress' WHEN status IN ('resolved','closed') THEN 'reopened' ELSE status END,
    resolution_due_at = CASE WHEN status IN ('resolved','closed') THEN public.calculate_support_resolution_due(now()) ELSE resolution_due_at END,
    resolved_at = CASE WHEN status = 'resolved' THEN NULL ELSE resolved_at END,
    closed_at = CASE WHEN status = 'closed' THEN NULL ELSE closed_at END,
    updated_at = now()
  WHERE id = p_ticket_id RETURNING * INTO v_ticket;

  IF v_ticket.status <> v_previous_status THEN
    INSERT INTO public.support_ticket_status_history(ticket_id, previous_status, new_status, changed_by, change_reason, idempotency_key)
    VALUES (p_ticket_id, v_previous_status, v_ticket.status, p_requester_user_id,
      CASE WHEN v_previous_status IN ('resolved','closed') THEN 'Requester requested reopening' ELSE 'Requester replied to support' END,
      p_idempotency_key);
  END IF;

  INSERT INTO public.support_email_outbox(
    ticket_id, recipient_email, email_type, email_subject, email_body, idempotency_key
  ) VALUES (
    p_ticket_id, 'support@fr8x.in', 'requester_reply',
    'FR8X Support | Requester reply on ' || v_ticket.ticket_number,
    'The requester replied to support ticket ' || v_ticket.ticket_number || E':\n\n' || btrim(p_message),
    p_idempotency_key
  );
  RETURN v_ticket;
END;
$$;

ALTER TABLE public.support_ticket_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_work_calendar ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ticket_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ticket_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_email_outbox ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.support_ticket_counters, public.support_email_outbox FROM anon, authenticated;
REVOKE ALL ON public.support_work_calendar FROM anon, authenticated;
REVOKE ALL ON public.support_categories FROM anon, authenticated;
REVOKE ALL ON public.support_tickets, public.support_ticket_messages,
  public.support_ticket_attachments, public.support_ticket_status_history FROM anon;
GRANT SELECT ON public.support_tickets, public.support_ticket_messages,
  public.support_ticket_attachments, public.support_ticket_status_history TO authenticated;

DROP POLICY IF EXISTS support_tickets_requester_read ON public.support_tickets;
CREATE POLICY support_tickets_requester_read ON public.support_tickets
  FOR SELECT TO authenticated USING (requester_auth_user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS support_messages_requester_read ON public.support_ticket_messages;
CREATE POLICY support_messages_requester_read ON public.support_ticket_messages
  FOR SELECT TO authenticated USING (
    message_visibility = 'public' AND EXISTS (
      SELECT 1 FROM public.support_tickets t WHERE t.id = ticket_id
        AND t.requester_auth_user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS support_attachments_requester_read ON public.support_ticket_attachments;
CREATE POLICY support_attachments_requester_read ON public.support_ticket_attachments
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.support_tickets t WHERE t.id = ticket_id
      AND t.requester_auth_user_id = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS support_history_requester_read ON public.support_ticket_status_history;
CREATE POLICY support_history_requester_read ON public.support_ticket_status_history
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.support_tickets t WHERE t.id = ticket_id
      AND t.requester_auth_user_id = (SELECT auth.uid()))
  );

REVOKE EXECUTE ON FUNCTION public.calculate_support_resolution_due(TIMESTAMPTZ, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.create_support_ticket(TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.claim_support_email_outbox(INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.record_support_ticket_update(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.reply_to_support_ticket(UUID, TEXT, UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enqueue_support_sla_escalations() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enqueue_support_sla_reminders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.calculate_support_resolution_due(TIMESTAMPTZ, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.create_support_ticket(TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_support_email_outbox(INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_support_ticket_update(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.reply_to_support_ticket(UUID, TEXT, UUID, TEXT, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.enqueue_support_sla_escalations() TO service_role;
GRANT EXECUTE ON FUNCTION public.enqueue_support_sla_reminders() TO service_role;

-- Ticket files are private; all upload and signed-URL operations are routed through
-- authenticated server handlers that validate ownership before touching storage.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('support-ticket-private', 'support-ticket-private', FALSE, 10485760,
  ARRAY['application/pdf','image/jpeg','image/png','text/plain']::TEXT[])
ON CONFLICT (id) DO UPDATE SET public = FALSE, file_size_limit = 10485760,
  allowed_mime_types = ARRAY['application/pdf','image/jpeg','image/png','text/plain']::TEXT[];

NOTIFY pgrst, 'reload schema';
