import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { root } from './snapshot.mjs'
import { settings } from './hosting.mjs'
import { privateStore, recoverImages } from './private-files.mjs'
try {
  const [id, flag, origin] = process.argv.slice(2)
  const env = settings('.env.restore')
  if (!/^\d{13}-[a-f0-9-]{36}$/.test(id) || flag !== '--to' || !origin || env.SUPABASE_URL !== origin)
    throw Error()
  const dir = join(root, id)
  const manifest = JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8'))
  await recoverImages(await privateStore(env), dir, manifest.images)
  console.log('Verified private merchant images. Existing objects were preserved.')
} catch {
  console.error(
    'Check backup, .env.restore, private bucket and --to <destination Supabase URL>. Matching files can be retried.',
  )
  process.exitCode = 1
}
