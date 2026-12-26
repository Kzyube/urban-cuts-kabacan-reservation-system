import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

export function migrations() {
  const dir = 'supabase/migrations'
  return readdirSync(dir)
    .filter((file) => file.endsWith('.sql'))
    .sort()
    .map((name) => {
      const body = readFileSync(join(dir, name), 'utf8').replaceAll('\r\n', '\n')
      return { name, body, checksum: createHash('sha256').update(body).digest('hex') }
    })
}

export async function migrate(tx, { password, emptyOnly = false, plan = false } = {}) {
  await tx`select pg_advisory_xact_lock(721442)`
  const [state] = await tx`select to_regnamespace('uc') is not null as installed,
    to_regclass('librebarber_ops.migrations') is not null as tracked`
  if (state.installed && emptyOnly) throw Error('Restore requires an empty destination.')
  if (state.installed !== state.tracked)
    throw Error('Untracked installation. Use its original migration tool.')
  const files = migrations()
  const rows = state.tracked
    ? await tx`select name,checksum from librebarber_ops.migrations order by name`
    : []
  if (rows.some((row, i) => files[i]?.name !== row.name || files[i]?.checksum !== row.checksum))
    throw Error('Changed or missing migration. Use the matching checkout.')
  const pending = files.slice(rows.length)
  if (plan) return pending.map((f) => f.name)
  if (!state.tracked) {
    await tx`create schema librebarber_ops`
    await tx`create table librebarber_ops.migrations(name text primary key, checksum text not null, applied_at timestamptz default now())`
  }
  for (const file of pending) {
    await tx.unsafe(file.body)
    await tx`insert into librebarber_ops.migrations(name,checksum) values(${file.name},${file.checksum})`
  }
  // Only provision a new Compose cluster, never rotate an existing login.
  if (password && !state.installed) {
    if (!/^[a-f0-9]{64}$/.test(password)) throw Error('Invalid generated password.')
    if ((await tx`select rolcanlogin from pg_roles where rolname='urban_runtime'`)[0].rolcanlogin)
      throw Error('Runtime login already exists.')
    await tx.unsafe("alter role urban_runtime login password '" + password + "'")
  }
  return pending.map((f) => f.name)
}
