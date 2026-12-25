set search_path=uc,pg_catalog;
create table waitlist_closure_notices (
  id uuid primary key default gen_random_uuid(),
  entry uuid not null references waitlist(id) on delete cascade,
  closed_day date not null,
  alternative_at timestamptz not null,
  created_at timestamptz not null default clock_timestamp(),
  sent_at timestamptz,
  attempts int not null default 0 check(attempts>=0),
  last_error text not null default '',
  unique(entry,closed_day)
);
create index waitlist_closure_notices_pending on waitlist_closure_notices(created_at) where sent_at is null;
reset search_path;
