create table uc.shop_images (
  kind text primary key check (kind in ('logo','hero')),
  id uuid unique not null,
  content bytea not null
);
alter table uc.shop_images enable row level security;
grant select, insert, update, delete on uc.shop_images to urban_runtime;
create policy server_only on uc.shop_images for all to urban_runtime using (true) with check (true);
