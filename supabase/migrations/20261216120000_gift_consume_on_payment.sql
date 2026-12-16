-- Coupons are reserved on the lead at apply time, but uses_count only
-- rises when payment is complete (verified) or a 100% gift is waived.
-- Applying a code, then abandoning Safepay, must not burn the coupon.

create or replace function private.on_gift_code_redeemed()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'private'
as $function$
declare
  g            record;
  v_gift_price numeric;
begin
  if NEW.gift_code_used is null then
    return NEW;
  end if;

  if TG_OP = 'UPDATE' and OLD.gift_code_used is not null
     and lower(OLD.gift_code_used) = lower(NEW.gift_code_used) then
    -- Already attached on this row: re-apply price terms, do not consume.
    select * into g from public.gift_codes where code = OLD.gift_code_used;
    if g.code is null then
      return NEW;
    end if;
    NEW.gift_code_used := g.code;
  else
    if NEW.person_key is not null and exists (
         select 1 from public.leads l
          where l.person_key = NEW.person_key
            and l.gift_code_used is not null
            and l.deleted_at is null
            and l.id <> NEW.id
            and l.payment_status in ('verified', 'waived')) then
      NEW.gift_code_used := null;
      return NEW;
    end if;

    -- Validate only. Do NOT bump uses_count here — that happens on payment.
    select * into g
      from public.gift_codes
     where lower(code) = lower(NEW.gift_code_used)
       and active
       and expires_at > now()
       and uses_count < max_uses;

    if g.code is null then
      NEW.gift_code_used := null;
      return NEW;
    end if;

    if not private.gift_plan_is_offerable(g.grants_plan) then
      NEW.gift_code_used := null;
      return NEW;
    end if;

    NEW.gift_code_used     := g.code;
    NEW.referred_by_person := g.issued_to_person;
  end if;

  NEW.discount_reason := case when g.kind = 'gift' then 'Gifted assessment' else 'Referral' end;

  if g.discount_pct >= 100 then
    NEW.selected_plan := g.grants_plan;
    NEW.list_price    := 0;
    NEW.final_price   := 0;
    NEW.discount_pct  := 100;
  else
    v_gift_price := round(coalesce(NEW.list_price, 0) * (1 - g.discount_pct / 100.0), 2);
    if NEW.final_price is null or v_gift_price < NEW.final_price then
      NEW.final_price  := v_gift_price;
      NEW.discount_pct := g.discount_pct;
    end if;
    if NEW.final_price < 0 then
      NEW.final_price := 0;
    end if;
  end if;

  -- 100% gift: nothing to pay, so consume immediately when we waive.
  if NEW.final_price = 0 and coalesce(NEW.payment_status, 'pending') = 'pending' then
    NEW.payment_status := 'waived';
    update public.gift_codes
       set uses_count = uses_count + 1
     where code = g.code
       and uses_count < max_uses;
  end if;

  return NEW;
end;
$function$;

-- Consume one use when a lead with a coupon becomes verified.
create or replace function private.consume_gift_code_on_payment()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'private'
as $function$
begin
  if NEW.gift_code_used is null then
    return NEW;
  end if;

  if NEW.payment_status = 'verified'
     and (TG_OP = 'INSERT' or coalesce(OLD.payment_status, '') is distinct from 'verified') then
    update public.gift_codes
       set uses_count = uses_count + 1
     where code = NEW.gift_code_used
       and uses_count < max_uses;
  end if;

  return NEW;
end;
$function$;

drop trigger if exists lead_consume_gift_on_payment on public.leads;
create trigger lead_consume_gift_on_payment
  after insert or update of payment_status
  on public.leads
  for each row execute function private.consume_gift_code_on_payment();

-- Rebuild uses_count from completed redemptions only (verified / waived).
-- Pending / abandoned checkouts no longer count as a use.
update public.gift_codes g
   set uses_count = sub.n
  from (
    select gc.code,
           count(l.id)::int as n
      from public.gift_codes gc
      left join public.leads l
        on l.gift_code_used = gc.code
       and l.deleted_at is null
       and l.payment_status in ('verified', 'waived')
     group by gc.code
  ) sub
 where g.code = sub.code
   and g.uses_count is distinct from sub.n;
