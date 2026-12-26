import { settings, problems, localDatabase, withDatabase } from './hosting.mjs'
try {
  const env = settings()
  const issues = problems(env, process.argv.includes('--public'))
  if (issues.length) {
    for (const issue of issues) console.error('• ' + issue)
    process.exitCode = 1
  } else {
    console.log('Hosting settings look complete. Provider access is checked separately.')
    if (process.argv.includes('--database')) {
      const [row] = await withDatabase(
        localDatabase(env.DATABASE_URL),
        (sql) =>
          sql`select current_user='urban_runtime' as restricted, demo, exists(select from uc.staff where owner and active) as owner from uc.shop`,
      )
      if (!row?.restricted || row.demo) throw Error()
      console.log('Restricted database connection verified.')
      if (!row.owner) {
        console.error('Create the first owner with npm run owner:setup.')
        process.exitCode = 1
      }
    }
  }
} catch {
  console.error(
    'Check .env.host, database connectivity, role and migrations. Run npm run setup for a new installation.',
  )
  process.exitCode = 1
}
