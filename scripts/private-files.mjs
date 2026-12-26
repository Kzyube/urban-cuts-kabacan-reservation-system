import { createClient } from '@supabase/supabase-js'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

const bucket = 'merchant-private'
const digest = (file) => createHash('sha256').update(file).digest('hex')
function validate(name, bytes) {
  if (!/^[\w-]{43}\.png$/.test(name)) throw Error('Invalid private object name.')
  if (bytes && (bytes.length > 2097152 || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a'))
    throw Error('Invalid merchant image.')
}
export async function privateStore(env) {
  const client = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data } = await client.storage.getBucket(bucket)
  if (data?.public !== false) throw Error('Require a private merchant bucket.')
  return client.storage.from(bucket)
}
async function download(store, name) {
  const { data, error } = await store.download(name)
  if (error || !data) throw Error('Private download failed.')
  const bytes = Buffer.from(await data.arrayBuffer())
  validate(name, bytes)
  return bytes
}
export async function saveImages(store, dir, names) {
  const saved = {}
  for (const name of names) {
    validate(name)
    const file = await download(store, name)
    await writeFile(join(dir, name), file, { mode: 0o600, flag: 'wx' })
    saved[name] = digest(file)
  }
  return saved
}
export async function recoverImages(store, dir, files) {
  for (const [name, checksum] of Object.entries(files)) {
    validate(name)
    const bytes = await readFile(join(dir, name))
    validate(name, bytes)
    if (digest(bytes) !== checksum) throw Error('Damaged merchant image.')
    const { data: exists, error } = await store.exists(name)
    if (error && error.code !== 'NoSuchKey' && error.status !== 404)
      throw Error('Cannot check existing object.')
    if (!exists) {
      const result = await store.upload(name, bytes, { contentType: 'image/png', upsert: false })
      if (result.error) throw Error('Private upload failed.')
    }
    if (digest(await download(store, name)) !== checksum) throw Error('Private file mismatch.')
  }
}
