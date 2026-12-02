-- Handover 78 Part 2, "No abandonment message can reach a client who
-- completed or paid". Paid was already excluded; COMPLETED was not.
--
-- Found 2 December 2026: every abandonment email ever sent (abandon_1 on
-- 13 Nov, abandon_2 on 14 Nov, abandon_final on 19 Nov) went to one client
-- who had FINISHED the form and was waiting to pay, telling them they had
-- not finished it. The view checked payment, never funnel_complete.
--
-- Same view, one added condition: `l.funnel_complete is not true`. Grants
-- and columns are unchanged (create or replace keeps them).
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
        CASE
            WHEN l.abandon_stage = 0 THEN 'abandon_1'::text
            WHEN l.abandon_stage = 1 THEN 'abandon_2'::text
            WHEN l.abandon_stage = 2 THEN 'abandon_final'::text
            ELSE NULL::text
        END AS next_kind
   FROM leads l
     CROSS JOIN email_settings s
  WHERE l.deleted_at IS NULL AND l.is_test = false AND l.do_not_contact = false
    AND l.funnel_complete IS NOT TRUE
    AND l.abandon_stage < 3 AND l.abandon_replied_at IS NULL AND l.last_seen_at IS NOT NULL
    AND COALESCE(l.email, ''::text) <> ''::text
    AND (COALESCE(l.status, 'new'::text) <> ALL (ARRAY['done'::text, 'contacted'::text]))
    AND (COALESCE(l.payment_status, ''::text) <> ALL (ARRAY['verified'::text, 'paid'::text]))
    AND NOT (EXISTS ( SELECT 1 FROM payments p WHERE p.lead_id = l.id AND p.status = 'verified'::text))
    AND (l.abandon_stage = 0 AND l.last_seen_at < (now() - make_interval(hours => s.abandon_1_hours::integer))
      OR l.abandon_stage = 1 AND l.last_seen_at < (now() - make_interval(hours => s.abandon_2_hours::integer))
      OR l.abandon_stage = 2 AND l.last_seen_at < (now() - make_interval(hours => s.abandon_final_hours::integer)))
  ORDER BY l.last_seen_at;
