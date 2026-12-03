-- Handover 78: bank-transfer proof is uploaded on the signed /pay page, not
-- sent on WhatsApp. One `payments` row per upload (the table existed, empty,
-- with `screenshot_path` for exactly this), status 'pending' until the
-- studio verifies the transfer.

-- Private bucket. Files are reached only through short signed URLs minted
-- for studio members who can verify payments. Images and PDF, 4 MB (Vercel caps request bodies at 4.5 MB).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs', 'payment-proofs', false, 4194304,
        array['image/jpeg','image/png','image/webp','image/heic','application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- The price list has six regions (PKR, USD, GBP, AED, INR, NGN); the old
-- check allowed five and would refuse an INR or NGN upload. Any ISO 4217
-- shape, as card_payments already does.
alter table public.payments drop constraint if exists payments_currency_check;
alter table public.payments add constraint payments_currency_check check (currency ~ '^[A-Z]{3}$');
