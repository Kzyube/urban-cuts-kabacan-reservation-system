import postgres from 'postgres'
import { sendDueReminders } from '../../scripts/reminders.mjs'

export default async function reminders() {
  if (process.env.APP_MODE !== 'production' || process.env.REMINDERS_ENABLED !== 'true' ||
      !process.env.RESEND_API_KEY || !process.env.REMINDER_FROM) {
    return new Response('Reminders disabled')
  }
  const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false })
  try {
    const result = await sendDueReminders(sql, async ({ key, to, text }) => {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + process.env.RESEND_API_KEY,
          'Content-Type': 'application/json',
          'Idempotency-Key': key,
        },
        body: JSON.stringify({ from: process.env.REMINDER_FROM, to: [to], subject: 'Urban Cuts visit reminder', text }),
        signal: AbortSignal.timeout(8000),
      })
      if (!response.ok) throw new Error('Reminder delivery failed')
    })
    return Response.json(result, { status: result.failed ? 503 : 200 })
  } finally {
    await sql.end()
  }
}
export const config = { schedule: '*/15 * * * *' }
