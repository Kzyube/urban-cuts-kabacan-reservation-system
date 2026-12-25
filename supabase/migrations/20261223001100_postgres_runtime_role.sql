do $$ declare t text;
begin
  if not exists(select 1 from pg_roles where rolname='urban_runtime') then
    create role urban_runtime nologin noinherit;
  end if;

  grant usage on schema uc to urban_runtime;
  grant usage on all sequences in schema uc to urban_runtime;
  grant execute on function uc.expire_visits() to urban_runtime;
  grant select,insert on uc.audit,uc.payments,uc.simulated_transactions to urban_runtime;
  grant select,insert,update on uc.customers,uc.bookings,uc.shop,uc.chairs,uc.services,uc.hours,
    uc.claims,uc.cases,uc.staff to urban_runtime;
  grant select,insert,update,delete on uc.shifts,uc.skills,uc.periods,uc.overrides,uc.limits,uc.sessions,
    uc.waitlist,uc.waitlist_alerts,uc.booking_reminders,uc.booking_updates,uc.waitlist_closure_notices to urban_runtime;

  for t in select tablename from pg_tables
    where schemaname='uc' and tablename not in ('demo_users','demo_recovery') loop
    if not exists(select 1 from pg_policies where schemaname='uc' and tablename=t and policyname='server_only') then
      execute format('create policy server_only on uc.%I for all to urban_runtime using (true) with check (true)',t);
    end if;
  end loop;
end $$;
