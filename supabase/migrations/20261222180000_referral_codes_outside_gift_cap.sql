-- Handover 87 §4: report emails carry a "free Skin Starter for a friend"
-- referral code (kind 'referral', lib/referrals/starterShare.ts).
--
-- The monthly cap is a limit on staff-issued gifts: each one is a free PAID
-- assessment out of a single practitioner's week. A referral code grants the
-- free plan, whose load is bounded by its own window and its 48 hour
-- turnaround, and one is minted automatically per report. Counted against
-- the cap, they would have used up December's last two gift slots after two
-- reports, and been refused outright whenever the gift programme is off.
-- Referral codes now skip the cap and are not counted towards it. Gift and
-- promo codes behave exactly as before.
create or replace function private.gift_codes_issue_cap()
 returns trigger
 language plpgsql
 set search_path to ''
as $function$
declare s record; used int;
begin
  if new.kind = 'referral' then
    return new;
  end if;

  select gift_programme_enabled, gift_codes_per_month into s
    from public.pricing_settings where id;

  if s.gift_programme_enabled is false then
    raise exception
      'The gift programme is switched off. Turn it on in studio settings (pricing_settings.gift_programme_enabled) before issuing codes.'
      using errcode = '23514';
  end if;

  if s.gift_codes_per_month is null then
    return new;                                 -- unlimited
  end if;

  select count(*) into used from public.gift_codes
   where created_at >= date_trunc('month', now())
     and kind <> 'referral';

  if used >= s.gift_codes_per_month then
    raise exception
      'Monthly gift code limit reached (% of % issued this month). Raise or clear the monthly cap in studio settings.',
      used, s.gift_codes_per_month using errcode = '23505';
  end if;
  return new;
end;
$function$;
