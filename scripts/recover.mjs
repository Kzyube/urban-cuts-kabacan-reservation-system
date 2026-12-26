import { createHash } from 'node:crypto'
import { pipeline } from 'node:stream/promises'
import { createReadStream } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { migrate } from './migrations.mjs'
import { root, tables, transfer, version } from './snapshot.mjs'

export async function restore(sql, id, target) {
  if (!/^\d{13}-[a-f0-9-]{36}$/.test(id)) throw Error('Invalid backup ID.')
  const dir = join(root, id)
  const manifest = JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8'))
  if (manifest.format !== 1 || JSON.stringify(manifest.migrations) !== JSON.stringify(version()))
    throw Error('Use the same migration version as the backup.')
  await sql.begin(async (tx) => {
    const [{ name }] = await tx`select current_database() as name`
    if (!target || name !== target) throw Error('Check destination name.')
    await migrate(tx, { emptyOnly: true })
    const order = await tables(tx)
    if (JSON.stringify(order) !== JSON.stringify(Object.keys(manifest.tables)))
      throw Error('Unexpected table list.')
    // Reject unreadable or corrupt streams before entering PostgreSQL COPY mode.
    for (const table of order) {
      const hash = createHash('sha256')
      await pipeline(createReadStream(join(dir, table + '.copy')), hash)
      if (hash.digest('hex') !== manifest.tables[table]) throw Error('Damaged backup.')
    }
    // Only defaults created above can exist here. An occupied shop is rejected before DDL.
    await tx.unsafe('truncate uc.demo_recovery,' + order.map((name) => 'uc.' + name).join(','))
    for (const table of order) {
      const output = await tx.unsafe('copy uc.' + table + ' from stdin').writable()
      const digest = await transfer(createReadStream(join(dir, table + '.copy')), output)
      if (digest !== manifest.tables[table]) throw Error('Damaged backup.')
    }
    await tx`select setval('uc.audit_id_seq',coalesce(max(id),0)+1,false) from uc.audit`
    if ((await tx`select * from uc.shop`).length !== 1) throw Error('Missing shop.')
  })
}
