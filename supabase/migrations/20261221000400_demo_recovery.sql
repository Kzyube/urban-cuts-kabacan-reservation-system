-- Local outbox only. This table stays empty in all hosted modes.
create table uc.demo_recovery (
 digest text primary key, user_id uuid not null references uc.demo_users(id), expires timestamptz not null
);
alter table uc.demo_recovery enable row level security;
revoke all on uc.demo_recovery from public;
