do $$ declare t text;
begin
  for t in select tablename from pg_tables where schemaname='uc' loop
    execute format('alter table uc.%I enable row level security',t);
  end loop;

  if exists(select 1 from pg_roles where rolname='urban_runtime') then
    grant select,insert,update,delete on uc.waitlist,uc.waitlist_alerts,uc.booking_reminders,
      uc.booking_updates,uc.waitlist_closure_notices to urban_runtime;
    for t in select tablename from pg_tables where schemaname='uc' and tablename<>'demo_users' loop
      if not exists(select 1 from pg_policies where schemaname='uc' and tablename=t and policyname='server_only') then
        execute format('create policy server_only on uc.%I for all to urban_runtime using (true) with check (true)',t);
      end if;
    end loop;
  end if;
end $$;
