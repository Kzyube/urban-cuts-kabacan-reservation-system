create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;
create schema uc;
set search_path=uc,public,extensions;
revoke all on schema uc from public;

create table shop (
 id int primary key default 1 check(id=1),
 address text not null default 'RBM Compound, Kabacan Avenue',
 facebook text not null default 'https://www.facebook.com/p/Urban-Cuts-Kabacan-61581443932536/',
 directions text not null default '', grid int not null default 15 check(grid between 5 and 60),
 lead int not null default 30 check(lead between 0 and 1440),
 days int not null default 14 check(days between 1 and 60),
 hold int not null default 10 check(hold between 1 and 30),
 review int not null default 15 check(review between 1 and 120),
 cutoff int not null default 120 check(cutoff between 0 and 1440),
 merchant text not null default '', merchant_account text not null default '', qr text not null default '',
 policy text not null default '', approved boolean not null default false,
 reservations boolean not null default false, deposits boolean not null default false,
 demo boolean not null default false);
insert into shop default values;
create table hours (dow int primary key check(dow between 0 and 6), opens int not null, closes int not null, closed boolean default false not null, check(opens>=0 and opens<closes and closes<=1440));
insert into hours select d,540,1140,false from generate_series(0,6)d;
create table overrides (day date primary key, opens int not null, closes int not null, closed boolean not null, check(opens>=0 and opens<closes and closes<=1440));
create table services (id text primary key, name text not null, chair text not null check(chair in ('adult','kids')), price int not null check(price>0), deposit int not null check(deposit>=0 and deposit<=price), duration int not null default 30 check(duration between 5 and 300), cleanup int not null default 0 check(cleanup between 0 and 120), eligibility text not null, visible boolean not null default true);
insert into services(id,name,chair,price,deposit,eligibility) values ('regular','Regular haircut','adult',12000,5000,'Non-students'),('student','Student haircut','adult',10000,5000,'Students'),('kids','Kids’ haircut','kids',10000,5000,'Parent or guardian contact required');
create table chairs (id int primary key check(id between 1 and 4), name text not null unique, kind text not null check(kind in ('adult','kids')), active boolean not null default true);
insert into chairs(id,name,kind) values(1,'Adult 1','adult'),(2,'Adult 2','adult'),(3,'Adult 3','adult'),(4,'Kids 1','kids');
create table customers(id uuid primary key,name text not null default '',phone text not null default '',preference text not null default 'Phone', updated_at timestamptz default now());
create table staff (id uuid primary key,name text not null, owner boolean not null default false, barber boolean not null default true, active boolean not null default true);
create table skills (staff uuid references staff,service text references services,primary key(staff,service));
create table shifts (id uuid primary key default gen_random_uuid(),staff uuid not null references staff,dow int not null check(dow between 0 and 6),starts int not null,ends int not null,check(starts>=0 and starts<ends and ends<=1440),unique(staff,dow));
create table periods (id uuid primary key default gen_random_uuid(),staff uuid references staff,chair int references chairs,kind text not null check(kind in ('lead','coverage','leave','break','closed')),starts_at timestamptz not null,ends_at timestamptz not null,check(starts_at<ends_at),check((kind='closed' and chair is not null and staff is null) or (kind!='closed' and staff is not null and chair is null)));
create table bookings (
 id uuid primary key default gen_random_uuid(), code text not null unique default ('UC-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,9))),
 request_key text unique not null, customer uuid references customers, guest_digest text, guest_expires timestamptz,
 name text not null,phone text not null,source text not null check(source in ('website','walk-in','phone','facebook')),
 service text not null references services, title text not null, price int not null, deposit int not null, duration int not null, cleanup int not null, kind text not null,
 preferred uuid references staff, barber uuid references staff, chair int references chairs,
 starts_at timestamptz not null, ends_at timestamptz not null, blocked_until timestamptz not null,
 state text not null check(state in ('request','hold','review','confirmed','expired','declined','cancelled','no-show')),
 attendance text not null default 'scheduled' check(attendance in ('scheduled','checked-in','in-service','completed')),
 hold_until timestamptz, merchant text, merchant_account text, qr text, policy text, note text not null default '', reason text not null default '',
 proposed_at timestamptz, proposed_barber uuid references staff, contacted_at timestamptz, created_at timestamptz not null default clock_timestamp(),
 check(ends_at=starts_at+duration*interval '1 minute' and blocked_until=ends_at+cleanup*interval '1 minute'),
 check(state not in ('hold','review','confirmed') or (barber is not null and chair is not null and (preferred is null or preferred=barber))),
 check(state!='hold' or hold_until is not null),
 exclude using gist(barber with =,tstzrange(starts_at,blocked_until,'[)') with &&) where(state in ('hold','review','confirmed')),
 exclude using gist(chair with =,tstzrange(starts_at,blocked_until,'[)') with &&) where(state in ('hold','review','confirmed'))
);
create index visits_by_date on bookings(starts_at);
create index visits_by_customer on bookings(customer);
create table claims (booking uuid primary key references bookings,reference text not null,submitted_at timestamptz not null default clock_timestamp(), status text not null check(status in ('checking','exception','verified','released')), issue text not null default '',decision_by uuid references staff, decided_at timestamptz);
create table payments (booking uuid primary key references bookings,merchant_account text not null,reference text not null, amount int not null check(amount>0),received_at timestamptz not null,verified_by uuid not null references staff,verified_at timestamptz not null default clock_timestamp(),unique(merchant_account,reference),check(reference=upper(regexp_replace(reference,'[^A-Za-z0-9]','','g'))));
create table cases (booking uuid primary key references bookings,reason text not null,resolution text,recorded_by uuid references staff,resolved_at timestamptz,created_at timestamptz default clock_timestamp());
create table audit (id bigint generated always as identity primary key,at timestamptz not null default clock_timestamp(), actor uuid,booking uuid references bookings,action text not null, detail text not null default '');
create table limits (key text primary key, hits int not null,expires timestamptz not null);
create table demo_users(id uuid primary key default gen_random_uuid(), email text not null unique,password_hash text not null);
create table sessions(digest text primary key, user_id uuid not null, expires timestamptz not null);
create table simulated_transactions(merchant_account text not null,reference text not null,amount int not null,received_at timestamptz not null,primary key(merchant_account,reference));
create function expire_visits() returns void language plpgsql set search_path=uc,pg_catalog as $$
declare v record;
begin
 perform pg_advisory_xact_lock(721442);
 for v in select * from bookings where (state='hold' and hold_until<=clock_timestamp()) or (state in ('review','request') and starts_at<=clock_timestamp()) order by id for update loop
   update bookings set state='expired' where id=v.id;
   if v.state='review' then
     update claims set status='exception',issue='Visit time passed during review' where booking=v.id;
     insert into cases(booking,reason) values(v.id,'Payment unresolved at visit time') on conflict(booking) do nothing;
   end if;
   insert into audit(booking,action,detail) values(v.id,'expired',v.state);
 end loop;
 delete from limits where expires<now();
 delete from sessions where expires<now();
end $$;
revoke all on all functions in schema uc from public;
do $$ declare t text; begin
 for t in select tablename from pg_tables where schemaname='uc' loop
 execute format('alter table uc.%I enable row level security',t);
 end loop;
 if exists(select from pg_roles where rolname='anon') then
 revoke all on schema uc from anon, authenticated;
 revoke all on all tables in schema uc from anon, authenticated;
 revoke all on all functions in schema uc from anon, authenticated;
 end if;
end $$;
reset search_path;
