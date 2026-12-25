set search_path=uc,pg_catalog;
alter table waitlist add column email text not null default '';
alter table waitlist_alerts
  add column notified_at timestamptz,
  add column notification_attempts int not null default 0 check(notification_attempts>=0),
  add column notification_started_at timestamptz,
  add column notification_error text not null default '';
reset search_path;
