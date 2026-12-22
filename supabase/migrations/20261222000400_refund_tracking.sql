set search_path=uc,pg_catalog;
alter table cases
  add column refund_status text check(refund_status in ('pending','processing','refunded','no-refund')),
  add column refund_amount int check(refund_amount >= 0),
  add column refund_updated_at timestamptz;
update cases x set refund_status='pending',refund_updated_at=clock_timestamp()
from payments p where p.booking=x.booking and x.resolution is null;
reset search_path;
