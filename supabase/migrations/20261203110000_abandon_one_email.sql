-- Handover 78: one abandonment email, not three. The view offers only
-- stage 0 (abandon_1, about four hours after stopping). Once it is sent,
-- log_abandon_email moves the lead to stage 1 and it never appears again.
-- abandon_2 and abandon_final can no longer be due. Completed and paid
-- clients stay excluded (20261202100000).
create or replace view public.abandon_queue as
 SELECT l.id AS lead_id,
    l.email,
    l.full_name,
    l.last_seen_at,
    l.abandon_stage,
    s.abandon_1_hours,
    s.abandon_2_hours,
    s.abandon_final_hours,
    round(EXTRACT(epoch FROM now() - l.last_seen_at) / 3600::numeric)::integer AS hours_idle,
    'abandon_1'::text AS next_kind
   FROM leads l
     CROSS JOIN email_settings s
  WHERE l.deleted_at IS NULL AND l.is_test = false AND l.do_not_contact = false
    AND l.funnel_complete IS NOT TRUE
    AND l.abandon_stage = 0 AND l.abandon_replied_at IS NULL AND l.last_seen_at IS NOT NULL
    AND COALESCE(l.email, ''::text) <> ''::text
    AND (COALESCE(l.status, 'new'::text) <> ALL (ARRAY['done'::text, 'contacted'::text]))
    AND (COALESCE(l.payment_status, ''::text) <> ALL (ARRAY['verified'::text, 'paid'::text]))
    AND NOT (EXISTS ( SELECT 1 FROM payments p WHERE p.lead_id = l.id AND p.status = 'verified'::text))
    AND l.last_seen_at < (now() - make_interval(hours => s.abandon_1_hours::integer))
  ORDER BY l.last_seen_at;
