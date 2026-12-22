set search_path=uc,pg_catalog;
alter table cases add column category text not null default 'other'
  check(category in ('amount','not-found','duplicate','late','refund','other'));
update cases set category='refund' where refund_status is not null;
reset search_path;
