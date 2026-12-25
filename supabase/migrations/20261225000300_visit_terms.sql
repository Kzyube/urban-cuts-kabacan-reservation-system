alter table uc.bookings
  add column change_cutoff integer check(change_cutoff between 0 and 1440),
  add column balance_method text not null default '';
update uc.bookings set change_cutoff=(select cutoff from uc.shop) where change_cutoff is null;
