set search_path=uc,pg_catalog;
alter table bookings add column service_started_at timestamptz, add column completed_at timestamptz;
reset search_path;
