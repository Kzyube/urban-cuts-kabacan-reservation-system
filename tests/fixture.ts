import postgres from 'postgres'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
export async function provision(empty = false) {
  const url = new URL(process.env.DATABASE_URL!)
  if (
    !['localhost', '127.0.0.1'].includes(url.hostname) ||
    !['demo', 'development'].includes(process.env.APP_MODE || '')
  )
    throw Error('Tests require a local database.')
  const control = postgres(url.toString(), { max: 1 }),
    name = 'librebarber_test_' + randomBytes(5).toString('hex')
  await control.unsafe('create database ' + name)
  url.pathname = '/' + name
  const sql = postgres(url.toString(), { max: 1, onnotice: () => {} })
  for (const file of readdirSync('supabase/migrations').sort())
    await sql.unsafe(readFileSync('supabase/migrations/' + file, 'utf8'))
  await sql.end()
  const env = { ...process.env, DATABASE_URL: url.toString(), APP_MODE: 'demo' }
  execFileSync(process.execPath, ['scripts/seed.mjs', ...(empty ? ['--empty'] : [])], { env })
  return {
    env,
    drop: async () => {
      await control.unsafe('drop database ' + name + ' with (force)')
      await control.end()
    },
  }
}
