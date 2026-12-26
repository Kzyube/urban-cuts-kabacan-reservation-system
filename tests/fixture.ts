import postgres from 'postgres'
import { execFileSync } from 'node:child_process'
import { migrate } from '../scripts/migrations.mjs'
import { recoveryFixture } from './restore-fixture.mjs'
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
  const recover = process.argv.includes('--restored')
  const drop = async () => {
    try {
      if (recover) await control.unsafe('drop database if exists ' + name + '_restore with (force)')
      await control.unsafe('drop database ' + name + ' with (force)')
    } finally {
      await control.end()
    }
  }
  try {
    const sql = postgres(url.toString(), { max: 1, onnotice: () => {} })
    try {
      await sql.begin((tx) => migrate(tx))
    } finally {
      await sql.end()
    }
    const env = { ...process.env, DATABASE_URL: url.toString(), APP_MODE: 'demo' }
    execFileSync(process.execPath, ['scripts/seed.mjs', ...(empty ? ['--empty'] : [])], { env })
    if (recover) {
      await recoveryFixture(control, url, name)
      env.DATABASE_URL = url.href
    }
    return { env, drop }
  } catch (error) {
    await drop()
    throw error
  }
}
