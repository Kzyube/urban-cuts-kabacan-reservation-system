import postgres from 'postgres'
import { createClient } from '@supabase/supabase-js'
const [email, name] = process.argv.slice(2)
if (!email || !name || process.env.APP_MODE === 'demo')
  throw Error(
    'Use npm run owner -- verified@email.example "Display name" against a fresh Supabase project.',
  )
const auth = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY).auth.admin
const { data, error } = await auth.listUsers({ page: 1, perPage: 1000 })
if (error) throw error
const user = data.users.find((u) => u.email === email.toLowerCase() && u.email_confirmed_at)
if (!user) throw Error('A verified Auth account is required.')
const sql = postgres(process.env.DATABASE_URL)
await sql.begin(async (t) => {
  await t`select pg_advisory_xact_lock(721442)`
  if ((await t`select 1 from uc.staff where owner`).length) throw Error('Owner already exists.')
  await t`insert into uc.staff(id,name,owner,barber) values(${user.id},${name},true,false)`
  await t`insert into uc.audit(actor,action) values(${user.id},'First owner bootstrap')`
})
await sql.end()
