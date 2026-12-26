import { createClient } from '@supabase/supabase-js'
import { randomBytes } from 'node:crypto'
import sharp from 'sharp'
import { settings } from './hosting.mjs'
import { privateStore } from './private-files.mjs'

async function verify() {
  const env = settings()
  const url = new URL(env.SUPABASE_URL)
  if (
    url.origin !== env.SUPABASE_URL ||
    (url.protocol !== 'https:' && !['127.0.0.1', 'localhost'].includes(url.hostname))
  )
    throw Error()
  const options = { auth: { persistSession: false, autoRefreshToken: false } }
  const admin = createClient(url.origin, env.SUPABASE_SERVICE_ROLE_KEY, options)
  const anon = createClient(url.origin, env.SUPABASE_ANON_KEY, options)
  const health = await fetch(url.origin + '/auth/v1/settings', {
    headers: { apikey: env.SUPABASE_ANON_KEY },
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  })
  if (
    !health.ok ||
    (await admin.auth.admin.listUsers({ page: 1, perPage: 1 })).error ||
    !(await anon.auth.admin.listUsers({ page: 1, perPage: 1 })).error
  )
    throw Error()
  console.log('Supabase Auth reachable. Administrative access is restricted.')
  const bucket = 'merchant-private'
  if (process.argv.includes('--init-storage')) {
    const { data, error } = await admin.storage.listBuckets()
    if (error) throw error
    if (!data.some((b) => b.name === bucket)) {
      const result = await admin.storage.createBucket(bucket, {
        public: false,
        fileSizeLimit: 2097152,
        allowedMimeTypes: ['image/png', 'image/jpeg'],
      })
      if (result.error) throw result.error
    }
  }
  const store = await privateStore(env)
  console.log('Private merchant bucket verified.')
  if (!process.argv.includes('--probe')) return
  const name = randomBytes(32).toString('base64url') + '.png'
  const file = await sharp({ create: { width: 1, height: 1, channels: 3, background: 'white' } })
    .png()
    .toBuffer()
  if ((await store.upload(name, file, { contentType: 'image/png', upsert: false })).error) throw Error()
  try {
    const { data } = await store.download(name)
    if (!data || !file.equals(Buffer.from(await data.arrayBuffer()))) throw Error()
    const denied = await anon.storage.from(bucket).download(name)
    if (!denied.error || denied.data) throw Error()
  } finally {
    if ((await store.remove([name])).error) throw Error()
  }
  console.log('Synthetic image verified and removed. Anonymous download denied.')
}
verify().catch(() => {
  console.error('Provider check failed. Review Auth keys, private bucket settings and Storage policies.')
  process.exitCode = 1
})
