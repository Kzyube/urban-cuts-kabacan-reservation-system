import { db } from './db'
import { clock, dateLabel } from './model'

type Offer = {
  id: string
  starts_at: string
  expires_at: string
  service: string
  barber: string | null
  title: string
  email: string
}

export async function sendDueWaitlistOffers() {
  const configured = process.env.APP_MODE === 'production' && process.env.REMINDERS_ENABLED === 'true' &&
    Boolean(process.env.RESEND_API_KEY && process.env.REMINDER_FROM && process.env.APP_ORIGIN)
  if (!configured) return { enabled: false, sent: 0, failed: 0 }
  const candidates = await db<Pick<Offer, 'id'>[]>`
    select a.id from uc.waitlist_alerts a join uc.waitlist w on w.id=a.entry
    where w.email!='' and a.expires_at>clock_timestamp() and a.notified_at is null
      and a.notification_attempts<3
      and (a.notification_started_at is null or a.notification_started_at<clock_timestamp()-interval '2 minutes')
    order by a.created_at limit 10
  `
  let sent = 0, failed = 0
  for (const candidate of candidates) {
    const [offer] = await db<Offer[]>`
      update uc.waitlist_alerts a set notification_attempts=a.notification_attempts+1,
        notification_started_at=clock_timestamp(),notification_error=''
      from uc.waitlist w join uc.services s on s.id=w.service
      where a.entry=w.id and a.id=${candidate.id} and w.email!='' and a.expires_at>clock_timestamp()
        and a.notified_at is null and a.notification_attempts<3
        and (a.notification_started_at is null or a.notification_started_at<clock_timestamp()-interval '2 minutes')
      returning a.id,a.starts_at,a.expires_at,w.service,a.barber,s.name as title,w.email
    `
    if (!offer) continue
    const url = new URL('/book', process.env.APP_ORIGIN)
    url.searchParams.set('service', offer.service)
    url.searchParams.set('barber', offer.barber || '')
    url.searchParams.set('time', offer.starts_at)
    url.searchParams.set('offer', offer.id)
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + process.env.RESEND_API_KEY,
          'Content-Type': 'application/json',
          'Idempotency-Key': 'urban-waitlist-' + offer.id,
        },
        body: JSON.stringify({
          from: process.env.REMINDER_FROM,
          to: [offer.email],
          subject: 'A haircut time opened at Urban Cuts Kabacan',
          text: 'A time opened for ' + offer.title + ' on ' + dateLabel(offer.starts_at) +
            ' at ' + clock(offer.starts_at) + '. Book by ' + dateLabel(offer.expires_at) +
            ' at ' + clock(offer.expires_at) + ': ' + url.toString(),
        }),
        signal: AbortSignal.timeout(8000),
      })
      if (!response.ok) throw new Error('Waitlist email delivery failed')
      await db`update uc.waitlist_alerts set notified_at=clock_timestamp(),notification_started_at=null,
        notification_error='' where id=${offer.id}`
      sent++
    } catch {
      await db`update uc.waitlist_alerts set notification_started_at=null,notification_error='Delivery failed'
        where id=${offer.id}`
      failed++
    }
  }
  return { enabled: true, sent, failed }
}
