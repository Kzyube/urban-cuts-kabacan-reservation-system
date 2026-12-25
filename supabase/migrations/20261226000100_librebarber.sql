-- Keep all issued references, receipts and customer links intact.
alter table uc.bookings alter column code set default
  ('LB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 9)));

alter table uc.shop
  alter column address set default 'Studio 04, Sample Plaza (demo)',
  alter column facebook set default 'https://github.com/libresuitex/librebarber/blob/main/SUPPORT.md';

-- Replace only exact stock values on demo or unconfigured installations.
update uc.shop set
  address = case when address = 'RBM Compound, Kabacan Avenue'
    then 'Studio 04, Sample Plaza (demo)' else address end,
  facebook = case when facebook = 'https://www.facebook.com/p/Urban-Cuts-Kabacan-61581443932536/'
    then 'https://github.com/libresuitex/librebarber/blob/main/SUPPORT.md' else facebook end,
  merchant = case when demo and merchant_account = 'simulation' and merchant = 'Urban Cuts • Simulation'
    then 'LibreBarber • Simulation' else merchant end,
  profile = profile - array_remove(array[
    case when profile->>'name' = 'Urban Cuts Kabacan' then 'name' end,
    case when profile->>'location' = 'Kabacan, Philippines' then 'location' end
  ], null)
where demo or not exists (select 1 from uc.staff);
