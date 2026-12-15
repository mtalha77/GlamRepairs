-- Outreach import spec: why_them (personal_line) is one or two sentences.
alter table public.outreach_contacts
  add constraint personal_line_length check (personal_line is null or length(personal_line) <= 400);
