set search_path=uc,pg_catalog;
create table waitlist_alerts (
  id uuid primary key default gen_random_uuid(),
  entry uuid not null references waitlist(id) on delete cascade,
  starts_at timestamptz not null,
  created_at timestamptz not null default clock_timestamp(),
  unique(entry,starts_at)
);
reset search_path;
