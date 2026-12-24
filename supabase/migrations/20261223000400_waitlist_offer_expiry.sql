set search_path=uc,pg_catalog;
alter table waitlist_alerts
  add column expires_at timestamptz not null default (clock_timestamp() + interval '30 minutes');
reset search_path;
