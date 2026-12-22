-- plans_public has failed for every visitor since 28 October.
--
-- It runs with security_invoker = on, which made sense when it read tables
-- the public key could see. On 28 October it was rebuilt to read countries
-- and country_pricing, which 20261023171803 and 20261023173501 had already
-- locked to the service role (correctly: the public key could WRITE to
-- them). `create or replace view` keeps the old reloptions, so every anon
-- read failed with "permission denied for table countries" and the app fell
-- back to its hard-coded plan: Skin Transform at Rs 3,000, every country,
-- no features, and never the free tier.
--
-- The view is the public contract for pricing: active plans, active prices,
-- no placeholder rows, only the columns a price card needs. It reads the
-- locked tables as its owner so the tables themselves stay locked.
alter view public.plans_public set (security_invoker = off);
grant select on public.plans_public to anon, authenticated;
