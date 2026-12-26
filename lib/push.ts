import { z } from 'zod'
import { sendNotification, type PushSubscription } from 'web-push'
import { check, db, live, type Input } from './db'

export const endpoint = z
  .string()
  .max(1500)
  .refine((value) => {
    try {
      const u = new URL(value)
      const host = u.hostname
      return (
        u.protocol === 'https:' &&
        !u.port &&
        !u.username &&
        !u.password &&
        !u.hash &&
        u.pathname.length > 1 &&
        (['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'].includes(
          host,
        ) ||
          host.endsWith('.notify.windows.com'))
      )
    } catch {
      return false
    }
  })
const device = z.object({
  endpoint,
  keys: z.object({ auth: z.string().regex(/^[\w-]{22}$/), p256dh: z.string().regex(/^[\w-]{87}$/) }),
})
function config() {
  const {
    VAPID_PUBLIC_KEY: publicKey,
    VAPID_PRIVATE_KEY: privateKey,
    VAPID_SUBJECT: subject,
  } = process.env
  return live() && process.env.PUSH_ENABLED === 'true' && publicKey && privateKey && subject
    ? { publicKey, privateKey, subject }
    : null
}
export async function pushPreferences(uid: string | null, b: Input) {
  check(uid, 'Sign in to manage reminders.', 401)
  const options = config()
  if (b.command === 'status') {
    const registered =
      b.endpoint &&
      (
        await db`select 1 from uc.push_devices where account=${uid} and endpoint=${endpoint.parse(b.endpoint)}`
      ).length
    return { key: options?.publicKey || '', enabled: !!registered }
  }
  if (b.command === 'remove') {
    await db`delete from uc.push_devices where account=${uid} and endpoint=${endpoint.parse(b.endpoint)}`
    return {}
  }
  check(options && b.command === 'subscribe', 'Reminders are disabled.')
  const item = device.parse(b.subscription)
  await db.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext(${uid}))`
    await tx`delete from uc.push_devices where account=${uid} and endpoint=${item.endpoint}`
    const [count] = await tx`select count(*)::int n from uc.push_devices where account=${uid}`
    check(count.n < 6, 'Remove another device first.', 409)
    await tx`insert into uc.push_devices(account,endpoint,keys) values(${uid},${item.endpoint},${tx.json(item.keys)})`
  })
  return {}
}

export async function deliverReminders(
  send: (item: PushSubscription) => Promise<unknown>,
  now = new Date().toISOString(),
) {
  // Concurrent schedulers claim each confirmed visit once per device and start time.
  const rows = await db`with claimed as (
 insert into uc.push_log(device,booking,visit_time)
 select d.id,b.id,b.starts_at from uc.bookings b join uc.push_devices d on b.customer=d.account
 where b.state='confirmed' and b.attendance='scheduled' and b.starts_at>${now}::timestamptz and b.starts_at<=${now}::timestamptz+interval '1 hour'
 and not exists(select from uc.push_log l where (l.device,l.booking,l.visit_time)=(d.id,b.id,b.starts_at))
 order by b.starts_at limit 12 on conflict do nothing returning *
 ) select c.device,c.booking,c.visit_time::text as visit_time,d.endpoint,d.keys from claimed c join uc.push_devices d on c.device=d.id`
  let failed = 0
  await Promise.all(
    rows.map(async (row) => {
      try {
        await send(device.parse(row))
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode
        if (code === 410 || code === 404) await db`delete from uc.push_devices where id=${row.device}`
        else {
          failed++
          await db`delete from uc.push_log where device=${row.device} and booking=${row.booking} and visit_time=${row.visit_time}`
        }
      }
    }),
  )
  return { attempted: rows.length, failed }
}
export async function pushReminders() {
  const vapidDetails = config()
  if (!vapidDetails) return { attempted: 0, failed: 0 }
  return deliverReminders((item) =>
    sendNotification(item, 'visit', { vapidDetails, TTL: 300, timeout: 6000 }),
  )
}
