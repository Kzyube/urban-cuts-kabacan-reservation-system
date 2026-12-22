set search_path=uc,pg_catalog;
create table booking_reminders (
  booking uuid primary key references bookings(id) on delete cascade,
  email text not null,
  sent_for timestamptz
);
reset search_path;
