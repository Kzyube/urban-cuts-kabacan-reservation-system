set search_path=uc,pg_catalog;
alter table bookings add column no_show_at timestamptz, add column no_show_reason text not null default '';
reset search_path;
