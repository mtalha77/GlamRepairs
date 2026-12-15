-- Handover 84: the targeting engine.
--
-- Define the audience precisely enough to check, gate every contact against
-- it before a send is possible, and measure the targeting itself.
--
-- Audience values stay 'brand' and 'practitioner' (the handover's "expert"),
-- because outreach_lists and outreach_sequences already use them and the
-- enrolment check compares them.

-- ── Part 2: the gate ────────────────────────────────────────────────────
alter table public.outreach_contacts
  add column if not exists audience          text,
  add column if not exists fit_score         int,
  add column if not exists fit_reasons       jsonb,
  add column if not exists disqualified      boolean not null default false,
  add column if not exists disqualify_reason text,
  add column if not exists decision_maker    boolean not null default false,
  add column if not exists source_url        text,
  add column if not exists second_source_url text,
  add column if not exists email_verified_at timestamptz,
  add column if not exists qualified_at      timestamptz,
  add column if not exists qualified_by      text,
  add column if not exists personal_line     text;

-- The table is empty today; a backfill keeps this safe if it ever is not.
update public.outreach_contacts c
   set audience = coalesce(c.audience, l.audience)
  from public.outreach_lists l
 where l.id = c.list_id and c.audience is null;

alter table public.outreach_contacts
  alter column audience set not null,
  alter column source_url set not null;

alter table public.outreach_contacts
  add constraint outreach_contacts_audience_check check (audience in ('brand', 'practitioner')),
  add constraint fit_score_range check (fit_score is null or fit_score between 0 and 100),
  add constraint fit_reasons_is_array check (fit_reasons is null or jsonb_typeof(fit_reasons) = 'array'),
  add constraint disqualify_needs_reason check (not disqualified or coalesce(length(trim(disqualify_reason)), 0) > 0),
  add constraint source_url_is_url check (source_url ~* '^https?://'),
  add constraint second_source_url_is_url check (second_source_url is null or second_source_url ~* '^https?://'),
  add constraint second_source_differs check (second_source_url is null or lower(second_source_url) <> lower(source_url)),
  add constraint personal_line_no_em_dash check (personal_line is null or personal_line !~ '—');

-- Nothing sends unless it passed every gate.
alter table public.outreach_contacts
  add constraint sendable_only_when_qualified check (
    qualified_at is null or (
      disqualified = false
      and decision_maker = true
      and email_verified_at is not null
      and fit_score >= 60
      and second_source_url is not null
    )
  );

-- ── Part 2.1: the ICP as config, editable without a deploy ──────────────
create table if not exists public.outreach_icp_signals (
  id          uuid primary key default gen_random_uuid(),
  audience    text not null check (audience in ('brand', 'practitioner')),
  key         text not null check (key ~ '^[a-z0-9_]{2,40}$'),
  kind        text not null check (kind in ('signal', 'disqualifier')),
  label       text not null check (length(label) between 3 and 160 and label !~ '—'),
  test        text check (test is null or test !~ '—'),
  weight      int not null default 0 check (weight between 0 and 100),
  active      boolean not null default true,
  sort        int not null default 0,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references auth.users (id),
  unique (audience, key),
  constraint disqualifier_has_no_weight check (kind = 'signal' or weight = 0)
);
alter table public.outreach_icp_signals enable row level security;

insert into public.outreach_icp_signals (audience, key, kind, label, test, weight, sort) values
  ('brand', 'pk_skincare',     'signal', 'Pakistani skincare, cosmetics or personal care', 'Registered or operating in Pakistan, sells skin or body products', 25, 1),
  ('brand', 'sells_direct',    'signal', 'Sells direct to consumers', 'Own site with a cart, or an active Instagram shop', 20, 2),
  ('brand', 'trading',         'signal', 'Currently trading', 'A post, product launch or site update in the last 90 days', 20, 3),
  ('brand', 'audience',        'signal', 'Has an audience worth reaching', 'Roughly 5,000 Instagram followers or more, or retail distribution', 15, 4),
  ('brand', 'needs_guidance',  'signal', 'Their customers need routine guidance', 'Sells actives, treatments or anything a customer can misuse', 20, 5),
  ('brand', 'offers_consults', 'disqualifier', 'Offers its own skin consultations or diagnosis (a competitor)', null, 0, 10),
  ('brand', 'prescription',    'disqualifier', 'Prescription pharmaceuticals', null, 0, 11),
  ('brand', 'dormant',         'disqualifier', 'Dormant: nothing published in 12 months', null, 0, 12),
  ('brand', 'reseller',        'disqualifier', 'Pure reseller or marketplace with no brand of its own', null, 0, 13),
  ('brand', 'mlm',             'disqualifier', 'Multi-level marketing', null, 0, 14),
  ('practitioner', 'qualified',       'signal', 'Qualified in aesthetics, cosmetology or beauty therapy', 'A named qualification that can be checked', 25, 1),
  ('practitioner', 'practising',      'signal', 'Currently practising', 'Salon, clinic or freelance, with recent evidence', 25, 2),
  ('practitioner', 'reads_skin',      'signal', 'Reads skin as part of the work', 'Consultations, facials, treatment planning, not only makeup or hair', 25, 3),
  ('practitioner', 'written_contact', 'signal', 'Reachable in writing', 'Publishes a business email', 10, 4),
  ('practitioner', 'in_pakistan',     'signal', 'Pakistan, for now', 'Practises in Pakistan', 15, 5),
  ('practitioner', 'competitor',      'disqualifier', 'Runs a competing online consultation service', null, 0, 10),
  ('practitioner', 'makeup_hair',     'disqualifier', 'Makeup artist or hair stylist only, with no skin work', null, 0, 11),
  ('practitioner', 'unverifiable',    'disqualifier', 'No verifiable qualification', null, 0, 12),
  ('practitioner', 'medical',         'disqualifier', 'Medical practitioner whose profile implies diagnosis', null, 0, 13)
on conflict (audience, key) do nothing;

-- ── Suppression by domain, checked at enrolment and again at send ───────
create table if not exists public.outreach_suppressed_domains (
  domain     text primary key check (domain = lower(domain) and domain ~ '^[a-z0-9.-]+\.[a-z]{2,}$'),
  reason     text not null,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id)
);
alter table public.outreach_suppressed_domains enable row level security;

create or replace function public.outreach_block_reason(p_email text, p_new_enrolment boolean default true)
 returns text
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select coalesce(
    (select 'suppressed: ' || s.reason from outreach_suppressions s where s.email = lower(p_email)),
    (select 'domain suppressed: ' || d.reason from outreach_suppressed_domains d
       where d.domain = split_part(lower(p_email), '@', 2)),
    (select 'practitioner' from practitioner_profiles p join auth.users u on u.id = p.user_id
       where lower(u.email) = lower(p_email) limit 1),
    (select 'studio member' from studio_members m join auth.users u on u.id = m.user_id
       where lower(u.email) = lower(p_email) limit 1),
    (select 'applicant' from practitioner_applications a
       where lower(a.email) = lower(p_email) and a.deleted_at is null and a.submitted_at is not null limit 1),
    (select 'client' from leads l
       where lower(l.email) = lower(p_email) and l.deleted_at is null and l.is_test = false limit 1),
    case when p_new_enrolment then
      (select 'contacted in the last 90 days' from outreach_sends x
         where x.to_email = lower(p_email) and x.sent_at > now() - interval '90 days' limit 1)
    end
  )
$function$;

-- ── The enrolment refuses an unqualified contact, whatever calls it ─────
create or replace function private.outreach_enrolment_gate()
 returns trigger
 language plpgsql
 set search_path to ''
as $function$
declare c public.outreach_contacts; q public.outreach_sequences;
begin
  select * into c from public.outreach_contacts where id = new.contact_id;
  select * into q from public.outreach_sequences where id = new.sequence_id;
  if c.qualified_at is null then
    raise exception 'Cannot enrol %: not qualified (qualified_at is null).', c.email using errcode = '23514';
  end if;
  if c.disqualified then
    raise exception 'Cannot enrol %: disqualified (%).', c.email, c.disqualify_reason using errcode = '23514';
  end if;
  if c.audience <> q.audience then
    raise exception 'Cannot enrol %: a % contact in a % sequence.', c.email, c.audience, q.audience using errcode = '23514';
  end if;
  return new;
end $function$;

drop trigger if exists outreach_enrolment_gate_trg on public.outreach_enrolments;
create trigger outreach_enrolment_gate_trg
  before insert on public.outreach_enrolments
  for each row execute function private.outreach_enrolment_gate();

-- ── Part 5 step 7: a human approves in week one ─────────────────────────
alter table public.outreach_enrolments
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by uuid references auth.users (id);

alter table public.outreach_settings
  add column if not exists require_approval boolean not null default true,
  add column if not exists misdirect_pause_pct numeric not null default 20,
  add column if not exists positive_pause_pct numeric not null default 15,
  add column if not exists min_sample_sends int not null default 25 check (min_sample_sends >= 10);

-- ── Part 3.1: every reply gets a class ──────────────────────────────────
alter table public.outreach_events
  add column if not exists reply_class   text,
  add column if not exists classified_at timestamptz,
  add column if not exists classified_by uuid references auth.users (id);

alter table public.outreach_events
  add constraint reply_class_values check (reply_class is null or reply_class in (
    'interested', 'not_now', 'not_relevant', 'wrong_person', 'wrong_company', 'unsubscribe', 'hostile')),
  add constraint reply_class_only_on_replies check (reply_class is null or type = 'replied');

create index if not exists outreach_events_replies_idx on public.outreach_events (type, reply_class);
create index if not exists outreach_sends_contact_idx on public.outreach_sends (contact_id, sent_at desc);

-- ── Part 3.3: segment pauses ────────────────────────────────────────────
create table if not exists public.outreach_segment_pauses (
  audience   text primary key check (audience in ('brand', 'practitioner')),
  paused     boolean not null default false,
  reason     text,
  paused_at  timestamptz,
  updated_by uuid references auth.users (id),
  updated_at timestamptz not null default now()
);
alter table public.outreach_segment_pauses enable row level security;
alter table public.outreach_segment_pauses add column if not exists resumed_at timestamptz;
insert into public.outreach_segment_pauses (audience) values ('brand'), ('practitioner') on conflict do nothing;

-- A disqualified contact that was already sent to means the gate failed:
-- everything stops until someone finds out how.
create or replace function private.outreach_disqualified_after_send()
 returns trigger
 language plpgsql
 set search_path to ''
as $function$
begin
  if new.disqualified and not coalesce(old.disqualified, false)
     and exists (select 1 from public.outreach_sends s where s.contact_id = new.id) then
    update public.outreach_settings
       set paused = true,
           paused_reason = format('Gate failure: %s was sent to and is now disqualified (%s). Find out how before resuming.', new.email, new.disqualify_reason),
           paused_at = now(), updated_at = now()
     where id;
  end if;
  return new;
end $function$;

drop trigger if exists outreach_disqualified_after_send_trg on public.outreach_contacts;
create trigger outreach_disqualified_after_send_trg
  after update of disqualified on public.outreach_contacts
  for each row execute function private.outreach_disqualified_after_send();

/*
 * The guard, extended. Bounces and complaints pause everything, as before.
 * Then, per audience, over that audience's most recent sends:
 *   misdirect = (wrong_person + wrong_company) / classified replies, last 25 sends
 *   positive  = (interested + not_now) / classified replies, last 50 sends
 * Neither fires below min_sample_sends sends in the window, or with no
 * classified reply in it (a rate of nothing is not a rate).
 * Returns the global pause reason, if any; segment pauses are read by the queue.
 */
create or replace function public.outreach_guard_check()
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_n int; v_b int; v_c int; s outreach_settings; v_reason text; a text;
  w_n int; w_r int; w_bad int; w_good int; seg text; since timestamptz;
begin
  select * into s from outreach_settings where id;
  if s.paused then return s.paused_reason; end if;

  if exists (select 1 from outreach_contacts c where c.disqualified
               and exists (select 1 from outreach_sends x where x.contact_id = c.id)) then
    v_reason := 'Gate failure: a disqualified contact has been sent to. Find out how before resuming.';
  end if;

  if v_reason is null then
    select count(*), count(bounced_at), count(complained_at) into v_n, v_b, v_c
      from (select bounced_at, complained_at from outreach_sends order by sent_at desc limit 100) r;
    if v_n > 0 then
      if v_c > 0 and (v_c::numeric * 100 / v_n) > s.complaint_pause_pct then
        v_reason := format('Complaint rate %s%% over the last %s sends (limit %s%%).', round(v_c::numeric * 100 / v_n, 2), v_n, s.complaint_pause_pct);
      elsif v_b > 0 and (v_b::numeric * 100 / v_n) > s.bounce_pause_pct then
        v_reason := format('Bounce rate %s%% over the last %s sends (limit %s%%).', round(v_b::numeric * 100 / v_n, 2), v_n, s.bounce_pause_pct);
      end if;
    end if;
  end if;

  if v_reason is not null then
    update outreach_settings set paused = true, paused_reason = v_reason, paused_at = now(), updated_at = now() where id;
    return v_reason;
  end if;

  foreach a in array array['brand', 'practitioner'] loop
    if exists (select 1 from outreach_segment_pauses p where p.audience = a and p.paused) then continue; end if;
    select coalesce(p.resumed_at, '-infinity'::timestamptz) into since from outreach_segment_pauses p where p.audience = a;
    since := coalesce(since, '-infinity'::timestamptz);
    seg := null;

    -- Misdirect, last 25 sends in this audience.
    select count(distinct w.id),
           count(e.reply_class),
           count(*) filter (where e.reply_class in ('wrong_person', 'wrong_company'))
      into w_n, w_r, w_bad
      from (select x.id from outreach_sends x join outreach_contacts c on c.id = x.contact_id
             where c.audience = a and x.sent_at > since order by x.sent_at desc limit 25) w
      left join outreach_events e on e.send_id = w.id and e.type = 'replied';
    if w_n >= s.min_sample_sends and w_r > 0 and (w_bad::numeric * 100 / w_r) > s.misdirect_pause_pct then
      seg := format('Misdirect rate %s%% (%s of %s classified replies) over the last %s %s sends (limit %s%%).',
                    round(w_bad::numeric * 100 / w_r, 1), w_bad, w_r, w_n, a, s.misdirect_pause_pct);
    end if;

    -- Positive, last 50 sends in this audience.
    if seg is null then
      select count(distinct w.id),
             count(e.reply_class),
             count(*) filter (where e.reply_class in ('interested', 'not_now'))
        into w_n, w_r, w_good
        from (select x.id from outreach_sends x join outreach_contacts c on c.id = x.contact_id
               where c.audience = a and x.sent_at > since order by x.sent_at desc limit 50) w
        left join outreach_events e on e.send_id = w.id and e.type = 'replied';
      if w_n >= s.min_sample_sends and w_r > 0 and (w_good::numeric * 100 / w_r) < s.positive_pause_pct then
        seg := format('Positive rate %s%% (%s of %s classified replies) over the last %s %s sends (floor %s%%).',
                      round(w_good::numeric * 100 / w_r, 1), w_good, w_r, w_n, a, s.positive_pause_pct);
      end if;
    end if;

    if seg is not null then
      update outreach_segment_pauses set paused = true, reason = seg, paused_at = now(), updated_at = now() where audience = a;
    end if;
  end loop;

  return null;
end $function$;

