-- Handover 81 Part 8: one funnel event schema, deduplicated.
--
-- Five events, in funnel order. Each is recorded at most once per funnel
-- session (dedupe_key is unique), so a client going back and forth, a
-- double-fired effect, or the same event from the browser and the server
-- collapses to one row. payment_success is written only by the verified
-- Safepay webhook path (source = 'webhook'), enforced here as well as in
-- code, so it cannot be forged from the browser.

create table if not exists public.funnel_events (
  id bigint generated always as identity primary key,
  event text not null check (event in (
    'assessment_view', 'assessment_start', 'assessment_submit', 'checkout_start', 'payment_success'
  )),
  session_id text,
  lead_id uuid references public.leads (id) on delete set null,
  dedupe_key text not null unique,
  source text not null check (source in ('client', 'server', 'webhook')),
  plan text,
  path text,
  created_at timestamptz not null default now(),
  constraint funnel_events_payment_from_webhook check (event <> 'payment_success' or source = 'webhook'),
  constraint funnel_events_has_key check (session_id is not null or lead_id is not null)
);

create index if not exists funnel_events_created_idx on public.funnel_events (created_at desc);
create index if not exists funnel_events_session_idx on public.funnel_events (session_id);

-- Service role only: no policies, so anon and authenticated read nothing.
alter table public.funnel_events enable row level security;

comment on table public.funnel_events is
  'Handover 81 Part 8. assessment_view, assessment_start, assessment_submit, checkout_start, payment_success (verified webhook only). One row per event per funnel session.';

-- The studio drop-off view: each funnel session's furthest event. Test
-- leads are excluded. Read with the service role from a super-admin page.
create or replace view public.funnel_session_progress
with (security_invoker = true) as
select
  e.session_id,
  max(e.lead_id::text)::uuid as lead_id,
  max(case e.event
        when 'assessment_view' then 1
        when 'assessment_start' then 2
        when 'assessment_submit' then 3
        when 'checkout_start' then 4
        when 'payment_success' then 5
      end) as furthest_rank,
  min(e.created_at) as first_seen,
  max(e.created_at) as last_seen
from public.funnel_events e
left join public.leads l on l.id = e.lead_id
where e.session_id is not null
  and coalesce(l.is_test, false) = false
  and e.session_id not like 'test-%'
group by e.session_id;

revoke all on public.funnel_session_progress from anon, authenticated;

-- The GA client id from the _ga cookie, so the server-side payment_success
-- joins the visitor's GA4 session through the Measurement Protocol.
alter table public.funnel_events add column if not exists ga_client_id text;
