set search_path=uc,pg_catalog;
alter table booking_reminders
  add column attempts int not null default 0 check(attempts>=0),
  add column last_attempt_at timestamptz,
  add column last_error text not null default '';
reset search_path;
