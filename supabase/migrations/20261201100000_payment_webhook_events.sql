-- Handover 76 (Safepay sandbox integration), 1 December 2026.
--
-- The handover specified a new `payments` table. The repo already has one,
-- `card_payments` (31 October 2026), with the same shape: one row per
-- checkout attempt, amount and currency copied from the lead on the server,
-- `tracker` unique. A second table for the same rows would split the
-- evidence, so this extends `card_payments` instead and adds the webhook
-- evidence trail the handover asked for.

-- 1. Test separation (CLAUDE.md §3.3). A sandbox attempt is test data
--    even on a real lead, so it never reaches a studio metric.
alter table public.card_payments
  add column if not exists is_test boolean not null default false;

update public.card_payments cp
   set is_test = true
  from public.leads l
 where l.id = cp.lead_id
   and (l.is_test or cp.environment = 'sandbox')
   and not cp.is_test;

-- 2. Every webhook that reaches us, valid signature or not. Append only:
--    when something goes wrong at 2am, this is what actually arrived.
create table if not exists public.payment_webhook_events (
  id              bigserial primary key,
  tracker_token   text,
  event_type      text,
  signature_valid boolean not null,
  -- The signature header as received, so a format mismatch can be
  -- diagnosed from the row instead of guessed.
  signature       text,
  payload         jsonb not null,
  received_at     timestamptz not null default now()
);

create index if not exists payment_webhook_events_tracker_idx
  on public.payment_webhook_events (tracker_token);

alter table public.payment_webhook_events enable row level security;
revoke all on public.payment_webhook_events from anon, authenticated;
grant select, insert on public.payment_webhook_events to service_role;
grant usage, select on sequence public.payment_webhook_events_id_seq to service_role;

create or replace function private.payment_webhook_events_append_only()
returns trigger
language plpgsql
set search_path to ''
as $$
begin
  raise exception 'payment_webhook_events is append only';
end;
$$;

drop trigger if exists payment_webhook_events_no_change on public.payment_webhook_events;
create trigger payment_webhook_events_no_change
  before update or delete on public.payment_webhook_events
  for each row execute function private.payment_webhook_events_append_only();
