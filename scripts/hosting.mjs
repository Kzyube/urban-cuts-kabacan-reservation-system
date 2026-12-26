import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import postgres from 'postgres'

export function settings(file = '.env.host') {
  return parseEnv(readFileSync(file, 'utf8'))
}
export function localDatabase(value) {
  const url = new URL(value)
  if (url.hostname === 'db' && url.port === '5432' && url.pathname === '/librebarber') {
    url.hostname = '127.0.0.1'
    url.port = '55432'
  }
  return url.href
}
export function operatorUrl() {
  const env = settings('.env.install')
  if (env.MIGRATION_DATABASE_URL) return env.MIGRATION_DATABASE_URL
  if (!/^[a-f0-9]{64}$/.test(env.POSTGRES_PASSWORD || '')) throw Error('Check .env.install')
  return 'postgresql://postgres:' + env.POSTGRES_PASSWORD + '@127.0.0.1:55432/librebarber'
}
export async function withDatabase(url, run) {
  const db = postgres(url, { max: 1, connect_timeout: 5, prepare: false, onnotice: () => {} })
  try {
    return await run(db)
  } finally {
    await db.end({ timeout: 5 })
  }
}
export function problems(env, publicHost = false) {
  const errors = []
  if (env.APP_MODE !== 'production')
    errors.push('Use APP_MODE=production for a host with demo mode disabled.')
  for (const name of ['APP_ORIGIN', 'SUPABASE_URL']) {
    try {
      const url = new URL(env[name])
      const local = ['localhost', '127.0.0.1'].includes(url.hostname)
      if (
        env[name] !== url.origin ||
        !(url.protocol === 'https:' || (!publicHost && local && url.protocol === 'http:'))
      )
        throw Error()
    } catch {
      errors.push(
        'Set ' +
          name +
          ' to an HTTPS origin without a path or trailing slash. Local tests can use HTTP.',
      )
    }
  }
  try {
    const url = new URL(env.DATABASE_URL)
    if (
      !['postgres:', 'postgresql:'].includes(url.protocol) ||
      url.username.split('.')[0] !== 'urban_runtime' ||
      !url.password ||
      url.pathname.length < 2
    )
      throw Error()
    if (
      !['127.0.0.1', 'localhost', 'db'].includes(url.hostname) &&
      !['require', 'verify-ca', 'verify-full'].includes(url.searchParams.get('sslmode'))
    )
      errors.push('Configure TLS for the remote database.')
  } catch {
    errors.push('Set DATABASE_URL to a restricted urban_runtime connection.')
  }
  for (const key of [
    'SUPABASE_ANON_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
    'SESSION_SECRET',
    'MAINTENANCE_JOB_SECRET',
  ])
    if ((env[key]?.trim().length || 0) < 32) errors.push('Set a complete ' + key + '.')
  if (
    env.SESSION_SECRET === env.MAINTENANCE_JOB_SECRET ||
    env.SUPABASE_ANON_KEY === env.SUPABASE_SERVICE_ROLE_KEY
  )
    errors.push('Use a different key for each purpose.')
  if (env.ALLOW_LIVE_GCASH === 'true' && env.ALLOW_LIVE_RESERVATIONS !== 'true')
    errors.push('Keep live payments off while bookings are disabled.')
  if (env.REMINDERS_ENABLED === 'true' && (!env.RESEND_API_KEY || !env.REMINDER_FROM))
    errors.push('Configure the email sender or disable reminders.')
  return errors
}
