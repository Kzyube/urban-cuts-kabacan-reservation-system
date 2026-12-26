import { pushReminders } from './push'
import { db } from './db'
import { promoteExpiredWaitlists } from './reservations'
import { sendDueWaitlistClosureNotices, sendDueWaitlistOffers } from './waitlist-notices'
import { sendDueBookingUpdates, sendDueReminders } from '../scripts/reminders.mjs'

type Email = { key: string; to: string; subject?: string; text: string }
const emailConfigured = () =>
  process.env.APP_MODE === 'production' &&
  process.env.REMINDERS_ENABLED === 'true' &&
  Boolean(process.env.RESEND_API_KEY && process.env.REMINDER_FROM)

async function sendEmail({ key, to, subject, text }: Email) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + process.env.RESEND_API_KEY,
      'Content-Type': 'application/json',
      'Idempotency-Key': key,
    },
    body: JSON.stringify({ from: process.env.REMINDER_FROM, to: [to], subject, text }),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error('Email delivery failed')
}

export async function runMaintenance() {
  const promoted = await promoteExpiredWaitlists()
  const push = await pushReminders()
  const offers = await sendDueWaitlistOffers()
  const closures = await sendDueWaitlistClosureNotices()
  if (!emailConfigured())
    return {
      promoted,
      push,
      offers,
      closures,
      reminders: { enabled: false, sent: 0, failed: 0 },
      updates: { enabled: false, sent: 0, failed: 0 },
    }
  return {
    promoted,
    push,
    offers,
    closures,
    reminders: { enabled: true, ...(await sendDueReminders(db, sendEmail)) },
    updates: { enabled: true, ...(await sendDueBookingUpdates(db, sendEmail)) },
  }
}
