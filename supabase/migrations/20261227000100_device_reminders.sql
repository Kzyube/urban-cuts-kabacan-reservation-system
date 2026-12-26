-- Private device addresses are deliberately excluded from portable snapshots.
create table uc.push_devices (
 id uuid primary key default gen_random_uuid(), account uuid not null,
 endpoint text not null unique, keys jsonb not null
);
create index push_by_account on uc.push_devices(account);
create table uc.push_log (
 device uuid references uc.push_devices on delete cascade,
 booking uuid not null, visit_time timestamptz not null,
 primary key(device,booking,visit_time)
);
alter table uc.push_devices enable row level security;
alter table uc.push_log enable row level security;
create policy server_only on uc.push_devices for all to urban_runtime using(true) with check(true);
create policy server_only on uc.push_log for all to urban_runtime using(true) with check(true);
grant select,insert,delete on uc.push_devices,uc.push_log to urban_runtime;
