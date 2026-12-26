import { operatorUrl, settings, withDatabase } from './hosting.mjs'
import { migrate } from './migrations.mjs'

try {
  const plan = process.argv.includes('--plan')
  const password = settings('.env.install').POSTGRES_PASSWORD
    ? new URL(settings().DATABASE_URL).password
    : undefined
  const files = await withDatabase(operatorUrl(), (sql) =>
    sql.begin((tx) => migrate(tx, { password, plan })),
  )
  console.log(plan ? 'Pending migrations' : 'Applied migrations', files.length)
  for (const file of files) console.log(file)
} catch (error) {
  console.error(
    'Migration stopped.',
    error.code ||
      (error.constructor === Error && !error.message.includes('://')
        ? error.message
        : 'Check settings and migration history.'),
  )
  process.exitCode = 1
}
