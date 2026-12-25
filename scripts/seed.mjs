import postgres from 'postgres'
import { scryptSync, randomBytes } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
const local = (s) => ['127.0.0.1', 'localhost'].includes(new URL(s).hostname)
const demo = process.env.APP_MODE === 'demo'
if (
  !local(process.env.DATABASE_URL) ||
  !(demo || (process.env.APP_MODE === 'development' && local(process.env.SUPABASE_URL)))
)
  throw Error('Fictional fixtures require local development.')
const sql = postgres(process.env.DATABASE_URL)
const auth = demo
  ? null
  : createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY).auth.admin
const password = 'LibreBarber!2026'
await sql.begin(async (t) => {
  await t`set local search_path=uc,public`
  await t`select pg_advisory_xact_lock(721442)`
  if ((await t`select 1 from staff`).length)
    throw Error('Seed expects a fresh development database. Existing staff preserved.')
  await t`update shop set demo=true,merchant='LibreBarber • Simulation',merchant_account='simulation',qr='simulation',policy='For this demo, staff review cancellations and refunds individually. No money moves.',reservations=true,deposits=true`
  const ids = []
  for (const [index, name] of ['Marco', 'Luis', 'Carlo', 'Owner', 'Customer'].entries()) {
    const email = name.toLowerCase() + '@example.test'
    let id
    if (demo) {
      const salt = randomBytes(16).toString('hex')
      const hash = salt + ':' + scryptSync(password, salt, 32).toString('hex')
      ;[{ id }] =
        await t`insert into demo_users(email,password_hash) values(${email},${hash}) returning id`
    } else {
      const { data, error } = await auth.createUser({ email, password, email_confirm: true })
      if (error) throw error
      id = data.user.id
    }
    ids.push(id)
    if (index === 4) {
      await t`insert into customers(id,name) values(${id},'Alex')`
      continue
    }
    await t`insert into staff(id,name,owner,barber) values(${id},${name},${index === 3},${index !== 3})`
    await t`insert into skills select ${id},id from services where ${index}!=3 and (${index}!=1 or id!='kids')`
    await t`insert into shifts(staff,dow,starts,ends) select ${id},d,${index === 1 ? 600 : 540},${index === 2 ? 1080 : 1140} from generate_series(0,6)d`
  }
  await t`set local time zone 'Asia/Manila'`
  await t`insert into periods(staff,kind,starts_at,ends_at) values
 (${ids[2]},'leave',current_date,current_date+1),
 (${ids[0]},'lead',now()-interval '15 minutes',now()+interval '8 hours'),
 (${ids[3]},'coverage',current_date,current_date+15)`
  await t`insert into periods(staff,kind,starts_at,ends_at) select ${ids[1]},'break',current_date+d+time '12:00',current_date+d+time '13:00' from generate_series(0,13)d`
  if (demo && process.argv.includes('--empty')) return
  const fixtures = [
    ['Mika Torres', 'review', 'regular', 14, 0],
    ['Ira Flores', 'request', 'student', 15, 1],
    ['Leo Tan', 'request', 'kids', 16, 2],
    ['Alex', 'confirmed', 'student', 11, 0],
    ['Rafi', 'confirmed', 'regular', 13, 1],
    ['Teo', 'confirmed', 'kids', 16, 0],
  ]
  for (const [name, state, service, hour, barber] of fixtures) {
    const [{ id }] =
      await t`insert into bookings(request_key,customer,name,phone,source,service,title,price,deposit,duration,cleanup,kind,barber,chair,starts_at,ends_at,blocked_until,state,merchant_account)
 select gen_random_uuid()::text,${name === 'Alex' ? ids[4] : null},${name},'+639000000000','website',id,name,price,deposit,duration,cleanup,chair,${state === 'request' ? null : ids[barber]},${state === 'request' ? null : service === 'kids' ? 4 : barber + 1},d,d+interval '30 min',d+interval '30 min',${state},'simulation' from services cross join (select current_date+1+${hour}*interval '1 hour' as d) x where id=${service} returning id`
    if (state === 'review') {
      await t`insert into claims(booking,reference,status) values(${id},'SIM4821','checking')`
      await t`insert into simulated_transactions values('simulation','SIM4821',5000,now())`
    }
  }
  await t`insert into bookings(request_key,name,phone,source,service,title,price,deposit,duration,cleanup,kind,barber,chair,starts_at,ends_at,blocked_until,state)
 select gen_random_uuid()::text,'Dani','','walk-in','regular','Regular haircut',12000,5000,30,0,'adult',${ids[0]},1,d,d+interval '30 min',d+interval '30 min','confirmed' from (select greatest(current_date+time '09:00',date_trunc('hour',now())+interval '1 hour') d) x where d::time between time '09:00' and time '18:30' and d::date=current_date`
})
await sql.end()
console.log('Fictional fixtures created.')
