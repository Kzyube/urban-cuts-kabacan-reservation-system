-- The standalone test cluster has neither Supabase Storage nor pg_cron.
do $$ begin
 if to_regclass('storage.buckets') is not null then
  insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('merchant-private','merchant-private',false,2097152,array['image/png','image/jpeg']) on conflict(id) do nothing;
 end if;
 if current_database()='postgres' and exists(select from pg_available_extensions where name='pg_cron') then
   create extension if not exists pg_cron;
   perform cron.schedule('urban-expiry','* * * * *','select uc.expire_visits()');
 end if;
end $$;
