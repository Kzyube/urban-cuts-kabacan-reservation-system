// Works with cron, systemd timers, Task Scheduler or a host's scheduled command.
const { APP_ORIGIN: origin, MAINTENANCE_JOB_SECRET: key } = process.env
try {
  const url = new URL(origin)
  if (
    !key ||
    key.length < 32 ||
    url.origin !== origin ||
    !(
      url.protocol === 'https:' ||
      (url.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(url.hostname))
    )
  )
    throw Error()
  const result = await fetch(origin + '/api/maintenance-job', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
      'X-LibreBarber': '1',
      Authorization: 'Bearer ' + key,
    },
    body: '{}',
  })
  if (!result.ok) throw Error()
  const data = await result.json()
  if (!data.reminders || Object.values(data).some((v) => v?.failed > 0)) throw Error()
  console.log('Maintenance completed.')
} catch {
  console.error('Maintenance failed. Check the origin, scheduler key, network and delivery logs.')
  process.exitCode = 1
}
