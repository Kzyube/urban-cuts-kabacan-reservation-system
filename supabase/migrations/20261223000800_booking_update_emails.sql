set search_path=uc,pg_catalog;
create table booking_updates (
  id uuid primary key default gen_random_uuid(),
  booking uuid not null references bookings(id) on delete cascade,
  kind text not null check(kind in ('rescheduled','cancelled')),
  previous_at timestamptz not null,
  next_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  sent_at timestamptz,
  attempts int not null default 0 check(attempts>=0),
  last_error text not null default '',
  check((kind='cancelled' and next_at is null) or (kind='rescheduled' and next_at is not null))
);
create index booking_updates_pending on booking_updates(created_at) where sent_at is null;
reset search_path;
