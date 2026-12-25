export default async function maintenance() {
  if (
    process.env.APP_MODE !== 'production' ||
    !process.env.APP_ORIGIN ||
    !process.env.MAINTENANCE_JOB_SECRET
  ) {
    return new Response('Scheduled maintenance is disabled')
  }
  const response = await fetch(process.env.APP_ORIGIN + '/api/maintenance-job', {
    method: 'POST',
    headers: {
      Origin: process.env.APP_ORIGIN,
      'Content-Type': 'application/json',
      'X-LibreBarber': '1',
      Authorization: 'Bearer ' + process.env.MAINTENANCE_JOB_SECRET,
    },
    body: '{}',
    signal: AbortSignal.timeout(30000),
  })
  return new Response(await response.text(), { status: response.status })
}

export const config = { schedule: '*/15 * * * *' }
