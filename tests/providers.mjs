// CI-only integration test. Never provision accounts outside the disposable local stack.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { parseEnv } from 'node:util'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { createClient } from '@supabase/supabase-js'
import { privateStore, saveImages, recoverImages } from '../scripts/private-files.mjs'

const local = parseEnv(
  execFileSync('npx', ['--yes', 'supabase@3.7.0', 'status', '-o', 'env'], { encoding: 'utf8' }),
)
assert.equal(process.env.GITHUB_ACTIONS, 'true')
assert.equal(local.API_URL, 'http://127.0.0.1:54321')
assert.equal(new URL(local.DB_URL).hostname, '127.0.0.1')
const env = {
  APP_MODE: 'production',
  SUPABASE_URL: local.API_URL,
  SUPABASE_ANON_KEY: local.ANON_KEY || local.PUBLISHABLE_KEY,
  SUPABASE_SERVICE_ROLE_KEY: local.SERVICE_ROLE_KEY || local.SECRET_KEY,
  DATABASE_URL: local.DB_URL,
}
writeFileSync(
  '.env.host',
  Object.entries(env)
    .map((pair) => pair.join('='))
    .join('\n'),
  { mode: 0o600, flag: 'wx' },
)
execFileSync(process.execPath, ['scripts/providers.mjs', '--init-storage', '--probe'], {
  stdio: 'inherit',
})
const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)
const client = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY)
const email = 'fixture@example.com'
const password = randomBytes(30).toString('hex')
const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
assert.ifError(error)
const login = await client.auth.signInWithPassword({ email, password })
assert.ifError(login.error)
assert.equal(login.data.user.id, data.user.id)
const owner = () =>
  execFileSync(process.execPath, ['scripts/owner.mjs', email, 'Owner'], {
    env: { ...process.env, ...env },
    stdio: 'ignore',
  })
owner()
assert.throws(owner)
const name = randomBytes(32).toString('base64url') + '.png'
const image = await sharp({ create: { width: 2, height: 2, channels: 3, background: 'black' } })
  .png()
  .toBuffer()
const store = await privateStore(env)
assert.ifError((await store.upload(name, image, { contentType: 'image/png' })).error)
assert.ok((await client.storage.from('merchant-private').download(name)).error)
const dir = mkdtempSync(join(tmpdir(), 'merchant-'))
const files = await saveImages(store, dir, [name])
assert.ifError((await store.remove([name])).error)
await recoverImages(store, dir, files)
await recoverImages(store, dir, files)
assert.ifError((await store.remove([name])).error)
assert.ifError((await admin.auth.admin.deleteUser(data.user.id)).error)
console.log('Confirmed login, single owner bootstrap, denied direct access and verified recovery.')
