import { spawn } from 'node:child_process'
import { provision } from './fixture'
const testDb = await provision()
const child = spawn(
  process.execPath,
  ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '3137'],
  {
    env: { ...testDb.env, APP_ORIGIN: 'http://127.0.0.1:3137', DEMO_OUTBOX: '.local/test-inbox' },
    stdio: 'inherit',
  },
)
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => child.kill('SIGTERM'))
child.on('exit', async (code) => {
  await testDb.drop()
  process.exit(code || 0)
})
