import { privateStore, saveImages } from './private-files.mjs'
import { settings } from './hosting.mjs'
import { createHash, randomUUID } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { migrations } from './migrations.mjs'

export const version = () => migrations().map(({ name, checksum }) => ({ name, checksum }))
export const root = join('.local', 'backups')
export async function tables(tx) {
  // Derive the COPY order from foreign keys, never from the archive.
  const rows = await tx`select c.relname as name, array(
    select p.relname::text from pg_constraint fk join pg_class p on p.oid=fk.confrelid
    where fk.conrelid=c.oid and fk.contype='f'
  ) as parents from pg_class c where c.relnamespace='uc'::regnamespace and c.relkind='r'
  and c.relname not in ('sessions','demo_recovery','limits','push_log','push_devices') order by c.relname collate "C"`
  const order = []
  while (rows.length) {
    const index = rows.findIndex((row) => row.parents.every((name) => order.includes(name)))
    if (index < 0 || !/^[a-z_]+$/.test(rows[index].name)) throw Error('Unexpected schema.')
    order.push(rows.splice(index, 1)[0].name)
  }
  if (!order.includes('shop')) throw Error('Missing shop.')
  return order
}
export async function transfer(input, output) {
  const hash = createHash('sha256')
  await pipeline(
    input,
    new Transform({
      transform(chunk, encoding, next) {
        hash.update(chunk)
        next(null, chunk)
      },
    }),
    output,
  )
  return hash.digest('hex')
}
export async function backup(sql) {
  const id = Date.now() + '-' + randomUUID()
  const directory = join(root, id)
  await mkdir(root, { recursive: true, mode: 0o700 })
  await mkdir(directory, { mode: 0o700 })
  try {
    const manifest = { format: 1, created: new Date().toISOString(), migrations: version(), tables: {} }
    await sql.begin('isolation level repeatable read read only', async (tx) => {
      const history = await tx`select name,checksum from librebarber_ops.migrations order by name`
      if (JSON.stringify(history) !== JSON.stringify(manifest.migrations))
        throw Error('Check migrations.')
      await tx`set local timezone='UTC'`
      await tx`set local datestyle='ISO, YMD'`
      const refs = await tx`select qr from uc.shop union select qr from uc.bookings`
      const names = refs.map((row) => row.qr).filter((name) => name && name !== 'simulation')
      manifest.images = names.length
        ? await saveImages(await privateStore(settings()), directory, names)
        : {}
      for (const name of await tables(tx)) {
        const input = await tx.unsafe('copy uc.' + name + ' to stdout').readable()
        const output = createWriteStream(join(directory, name + '.copy'), { mode: 0o600, flags: 'wx' })
        manifest.tables[name] = await transfer(input, output)
      }
    })
    await writeFile(join(directory, 'manifest.json'), JSON.stringify(manifest, null, 2), {
      mode: 0o600,
      flag: 'wx',
    })
    return id
  } catch (error) {
    await rm(directory, { recursive: true, force: true })
    throw error
  }
}
