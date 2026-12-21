-- A dedicated application role for a Supabase project. It cannot sign in
-- until an operator sets credentials. Never grant membership to API roles.
do $$ declare t text;
begin
 if exists(select 1 from pg_roles where rolname='authenticator') then
   if not exists(select 1 from pg_roles where rolname='urban_runtime') then
     create role urban_runtime nologin noinherit;
   end if;
   grant usage on schema uc to urban_runtime;
   grant usage on all sequences in schema uc to urban_runtime;
   grant execute on function uc.expire_visits() to urban_runtime;
   grant select, insert on uc.audit,uc.payments,uc.simulated_transactions to urban_runtime;
   grant select, insert, update on uc.customers,uc.bookings,uc.shop,uc.chairs,uc.services,uc.hours,uc.claims,uc.cases,uc.staff to urban_runtime;
   grant select, insert, update, delete on uc.shifts,uc.skills,uc.periods,uc.overrides,uc.limits,uc.sessions to urban_runtime;
   for t in select tablename from pg_tables where schemaname='uc' and tablename <> 'demo_users' loop
     execute format('create policy server_only on uc.%I for all to urban_runtime using (true) with check (true)',t);
   end loop;
 end if;
end $$;
