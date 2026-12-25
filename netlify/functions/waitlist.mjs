export default async function waitlist() {
  if (process.env.APP_MODE !== 'production' || !process.env.APP_ORIGIN || !process.env.WAITLIST_JOB_SECRET) {
    return new Response('Waitlist automation is disabled')
  }
  const response = await fetch(process.env.APP_ORIGIN + '/api/waitlist-job', {
    method: 'POST',
    headers: {
      Origin: process.env.APP_ORIGIN,
      'Content-Type': 'application/json',
      'X-Urban': '1',
      Authorization: 'Bearer ' + process.env.WAITLIST_JOB_SECRET,
    },
    body: '{}',
    signal: AbortSignal.timeout(10000),
  })
  return new Response(await response.text(), { status: response.status })
}

export const config = { schedule: '*/15 * * * *' }
