import { createInterface } from 'node:readline/promises'
import { createClient } from '@supabase/supabase-js'
import { localDatabase, settings, withDatabase } from './hosting.mjs'
import { z } from 'zod'

const guided = process.argv.includes('--guided')
async function input() {
  if (!guided) return process.argv.slice(2)
  const ui = createInterface({ input: process.stdin, output: process.stdout })
  try {
    console.log('Sign up first and verify your email. This grants full shop access once.')
    const email = await ui.question('Verified account email? ')
    const name = await ui.question('Owner display name? ')
    if ((await ui.question('Grant owner access to ' + email + '? Type YES to continue. ')) !== 'YES')
      return []
    return [email, name]
  } finally {
    ui.close()
  }
}
async function bootstrap() {
  const env = guided ? settings() : process.env
  if (!['development', 'production'].includes(env.APP_MODE)) throw Error()
  const [raw, name] = await input()
  const email = z.email().parse(raw?.trim()).toLowerCase()
  const display = z.string().trim().min(1).max(100).parse(name)
  const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth.admin
  let page = 1,
    user
  while (page) {
    const { data, error } = await admin.listUsers({ page, perPage: 200 })
    if (error) throw error
    user = data.users.find((u) => u.email?.toLowerCase() === email)
    if (user) break
    page = data.nextPage
  }
  if (!user?.email_confirmed_at || user.deleted_at) throw Error()
  await withDatabase(guided ? localDatabase(env.DATABASE_URL) : env.DATABASE_URL, (sql) =>
    sql.begin(async (t) => {
      await t`select pg_advisory_xact_lock(721442)`
      if (
        (await t`select 1 from uc.staff where owner`).length ||
        (await t`select demo from uc.shop`)[0]?.demo !== false
      )
        throw Error()
      await t`insert into uc.staff(id,name,owner,barber) values(${user.id},${display},true,false)`
      await t`insert into uc.audit(actor,action) values(${user.id},'First owner bootstrap')`
    }),
  )
  console.log('Owner created. Sign in at /staff/login and open Settings.')
}
bootstrap().catch(() => {
  console.error(
    'Owner setup failed or cancelled. Check the verified account, provider keys, migrations and existing owner.',
  )
  process.exitCode = 1
})
