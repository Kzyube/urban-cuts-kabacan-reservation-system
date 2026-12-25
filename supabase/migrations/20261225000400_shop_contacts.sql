-- Imported contacts are independent of authenticated customer accounts.
create table uc.shop_contacts (
  phone text primary key,
  name text not null check (char_length(name) between 1 and 80)
);
alter table uc.shop_contacts enable row level security;
grant select, insert, delete on uc.shop_contacts to urban_runtime;
create policy server_only on uc.shop_contacts for all to urban_runtime using (true) with check (true);
