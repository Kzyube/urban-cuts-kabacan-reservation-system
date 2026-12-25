-- Existing shops retain the original defaults until the owner saves a profile.
alter table uc.shop
  add column profile jsonb not null default '{}' check (jsonb_typeof(profile) = 'object'),
  add column revision integer not null default 0;
