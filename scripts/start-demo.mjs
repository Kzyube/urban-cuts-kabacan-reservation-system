import { execFileSync, spawn, spawnSync } from 'node:child_process'
import postgres from 'postgres'

const node = process.execPath
const alreadyRunning = spawnSync(node, ['scripts/local.mjs', 'status'], { stdio: 'ignore' }).status === 0
execFileSync(node, ['scripts/local.mjs'], { stdio: 'inherit' })
process.loadEnvFile('.env.local')
const db = postgres(process.env.DATABASE_URL)
try {
  const [row] = await db`select count(*)::int as count from uc.staff`
  if (!row.count)
    execFileSync(
      node,
      [
        '--env-file=.env.local',
        'scripts/seed.mjs',
        ...(process.argv.includes('--empty') ? ['--empty'] : []),
      ],
      { stdio: 'inherit' },
    )
} finally {
  await db.end()
}
function stopDatabase() {
  if (!alreadyRunning) {
    try {
      execFileSync(node, ['scripts/local.mjs', 'stop'], { stdio: 'inherit' })
    } catch {}
  }
}
if (process.argv.includes('--prepare')) {
  if (process.env.DEMO_STOP_AFTER_PREPARE === 'true') stopDatabase()
  process.exit(0)
}
const next = spawn(
  node,
  ['node_modules/next/dist/bin/next', 'dev', '--webpack', '--hostname', '127.0.0.1'],
  {
    stdio: 'inherit',
    env: process.env,
  },
)
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => next.kill(signal))
next.on('exit', (code) => {
  stopDatabase()
  process.exit(code || 0)
})
next.on('error', (error) => {
  console.error(error.message)
  stopDatabase()
  process.exit(1)
})
