set search_path=uc,pg_catalog;
update waitlist_alerts set expires_at=clock_timestamp();
alter table waitlist_alerts
  add column barber uuid references staff,
  add column chair int references chairs,
  add column blocked_until timestamptz,
  add constraint waitlist_alert_resource_check check (
    (barber is null and chair is null and blocked_until is null) or
    (barber is not null and chair is not null and blocked_until is not null)
  );
reset search_path;
