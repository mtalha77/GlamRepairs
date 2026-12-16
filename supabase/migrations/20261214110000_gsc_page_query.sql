-- Handover 81 Part 5: page x query x country from Search Console, for the
-- keyword-to-URL map. gsc_query_daily has no page column, so which URL
-- earns which query could not be answered from the database before this.
--
-- A rolling snapshot, not a history: each run replaces the whole table with
-- the last N days (default 90) aggregated by page, query and country.

create table if not exists public.gsc_page_query (
  page text not null,
  query text not null,
  country text not null,
  clicks integer not null default 0,
  impressions integer not null default 0,
  ctr double precision not null default 0,
  position double precision not null default 0,
  window_from date not null,
  window_to date not null,
  synced_at timestamptz not null default now(),
  primary key (page, query, country)
);

alter table public.gsc_page_query enable row level security;

alter table public.gsc_sync_log drop constraint if exists gsc_sync_log_kind_check;
alter table public.gsc_sync_log add constraint gsc_sync_log_kind_check
  check (kind = any (array['totals', 'queries', 'pages', 'index', 'page_query']));

comment on table public.gsc_page_query is
  'Handover 81 Part 5. Search Console page x query x country over the last N days, replaced on each ?mode=pagequery run.';
