set search_path=uc,pg_catalog;
alter table bookings add column checked_in_at timestamptz;
reset search_path;
