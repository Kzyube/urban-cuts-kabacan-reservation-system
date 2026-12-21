import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { resolve } from 'node:path'
import postgres from 'postgres'
const platform = process.platform === 'win32' ? 'windows' : process.platform
const target = platform + '-' + process.arch
const supported = ['linux-x64', 'linux-arm64', 'windows-x64', 'darwin-x64', 'darwin-arm64']
if (!supported.includes(target)) throw Error('This demo supports 64-bit Windows, macOS and Linux.')
const { pg_ctl, initdb } = await import('@embedded-postgres/' + target)
const data = resolve('.local/postgres'),
  port = 55439
mkdirSync('.local', { recursive: true, mode: 0o700 })
if (process.argv[2] === 'stop') {
  execFileSync(pg_ctl, ['-D', data, 'stop', '-m', 'fast'], { stdio: 'inherit' })
  process.exit()
}
if (!existsSync('.env.local')) {
  const pw = randomBytes(24).toString('hex')
  writeFileSync(
    '.env.local',
    `APP_MODE=demo
APP_ORIGIN=http://127.0.0.1:3000
DATABASE_URL=postgresql://postgres:${pw}@127.0.0.1:${port}/postgres
SESSION_SECRET=${randomBytes(32).toString('hex')}
`,
    { mode: 0o600 },
  )
}
process.loadEnvFile('.env.local')
const url = new URL(process.env.DATABASE_URL)
if (url.hostname !== '127.0.0.1' || url.port !== String(port) || process.env.APP_MODE !== 'demo')
  throw Error('Keep a separate .env.local for this standalone demo.')
if (!existsSync(data)) {
  writeFileSync('.local/pgpass', url.password, { mode: 0o600 })
  execFileSync(
    initdb,
    [
      '-D',
      data,
      '-U',
      'postgres',
      '-A',
      'scram-sha-256',
      '--pwfile=.local/pgpass',
      '--locale=C',
      '-E',
      'UTF8',
    ],
    { stdio: 'inherit' },
  )
}
if (!existsSync(data + '/postmaster.pid'))
  execFileSync(
    pg_ctl,
    [
      '-D',
      data,
      '-l',
      resolve('.local/postgres.log'),
      '-o',
      `-p ${port} -h 127.0.0.1 -c log_min_error_statement=panic`,
      'start',
      '-w',
    ],
    { stdio: 'inherit' },
  )
const sql = postgres(process.env.DATABASE_URL, { onnotice: () => {} })
await sql`create table if not exists demo_migrations(name text primary key)`
for (const file of readdirSync('supabase/migrations').sort()) {
  if (!(await sql`select 1 from demo_migrations where name=${file}`).length)
    await sql.begin(async (tx) => {
      await tx.unsafe(readFileSync('supabase/migrations/' + file, 'utf8'))
      await tx`insert into demo_migrations values(${file})`
    })
}
await sql.end()
console.log('Ready on 127.0.0.1:' + port)
