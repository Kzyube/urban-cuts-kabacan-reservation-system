set search_path=uc,pg_catalog;
create table waitlist (
  id uuid primary key default gen_random_uuid(),
  customer uuid not null references customers(id),
  service text not null references services(id),
  barber uuid references staff(id),
  day date not null,
  created_at timestamptz not null default clock_timestamp(),
  unique(customer,service,day)
);
create index waitlist_day_service on waitlist(day,service);
reset search_path;
