import { settings, withDatabase } from './hosting.mjs'
import { restore } from './recover.mjs'

try {
  const [id, flag, target] = process.argv.slice(2)
  const url = settings('.env.restore').RESTORE_DATABASE_URL
  if (!url || flag !== '--into' || !target) throw Error()
  await withDatabase(url, (sql) => restore(sql, id, target))
  console.log('Restored shop. Verify Auth, private files and runtime permissions before reopening.')
} catch {
  console.error(
    'Restore stopped. Check backup ID, migration version, .env.restore and --into <empty database name>.',
  )
  process.exitCode = 1
}
