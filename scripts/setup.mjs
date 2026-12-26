import { randomBytes } from 'node:crypto'
import { existsSync, writeFileSync } from 'node:fs'

const external = process.argv.includes('--external')
const secret = () => randomBytes(32).toString('hex')
const options = { mode: 0o600, flag: 'wx' }
if (existsSync('.env.host') || existsSync('.env.install'))
  throw Error('Existing hosting configuration preserved. Edit the two files in place.')

const database = external ? '' : 'postgresql://urban_runtime:' + secret() + '@db:5432/librebarber'
writeFileSync(
  '.env.install',
  external ? 'MIGRATION_DATABASE_URL=\n' : 'POSTGRES_PASSWORD=' + secret() + '\n',
  options,
)
writeFileSync(
  '.env.host',
  [
    '# Server only. Set the public HTTPS origin before opening access.',
    'APP_MODE=production',
    'APP_ORIGIN=http://127.0.0.1:3000',
    'DATABASE_URL=' + database,
    'SESSION_SECRET=' + secret(),
    'MAINTENANCE_JOB_SECRET=' + secret(),
    'SUPABASE_URL=',
    'SUPABASE_ANON_KEY=',
    'SUPABASE_SERVICE_ROLE_KEY=',
    'ALLOW_LIVE_RESERVATIONS=false',
    'ALLOW_LIVE_GCASH=false',
    'REMINDERS_ENABLED=false',
    '',
  ].join('\n'),
  options,
)
console.log('Created .env.install (operator only) and .env.host (server only).')
console.log(
  'Fill in Supabase credentials' +
    (external ? ' and both database URLs' : '') +
    ', then run npm run doctor.',
)
