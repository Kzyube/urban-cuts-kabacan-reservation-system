/** @param {string | null} bookingId */
export async function sendDueReminders(sql, send, bookingId = null) {
  const [{ zone, name, signature, reminder }] =
    await sql`select coalesce(profile->>'zone','Asia/Manila') as zone, coalesce(profile->>'name','Urban Cuts Kabacan') as name, coalesce(profile->>'signature','') as signature,coalesce(profile->>'reminder','') as reminder from uc.shop`
  const candidates = await sql`
    select r.booking from uc.booking_reminders r join uc.bookings b on b.id=r.booking
    where b.state='confirmed' and b.attendance='scheduled'
      and b.starts_at>now() and b.starts_at<=now()+interval '24 hours'
      and r.sent_for is distinct from b.starts_at
      and (${bookingId}::uuid is null or r.booking=${bookingId})
    order by b.starts_at limit 10
  `
  let sent = 0,
    failed = 0
  for (const candidate of candidates) {
    try {
      await sql.begin(async (tx) => {
        const [row] = await tx`
          select r.email,b.id,b.title,b.starts_at from uc.booking_reminders r
          join uc.bookings b on b.id=r.booking
          where r.booking=${candidate.booking} and b.state='confirmed' and b.attendance='scheduled'
            and b.starts_at>now() and b.starts_at<=now()+interval '24 hours'
            and r.sent_for is distinct from b.starts_at
          for update of r,b skip locked
        `
        if (!row) return
        const start = new Date(row.starts_at)
        const label = start.toLocaleString('en-PH', {
          timeZone: zone,
          dateStyle: 'full',
          timeStyle: 'short',
        })
        await send({
          key: 'urban-reminder-' + row.id + '-' + start.toISOString(),
          to: row.email,
          subject: name + ' visit reminder',
          text:
            (reminder
              ? reminder.replace(/\{(shop|service)\}/g, (_, key) =>
                  key === 'shop' ? name : row.title,
                ) + '\n\n'
              : '') +
            'Your ' +
            row.title +
            ' at ' +
            name +
            ' is scheduled for ' +
            label +
            '. Open My bookings to review or change your visit.' +
            '\n\n' +
            signature,
        })
        await tx`update uc.booking_reminders r set sent_for=b.starts_at,attempts=r.attempts+1,
          last_attempt_at=clock_timestamp(),last_error='' from uc.bookings b where r.booking=b.id and b.id=${row.id}`
        sent++
      })
    } catch {
      await sql`update uc.booking_reminders set attempts=attempts+1,last_attempt_at=clock_timestamp(),
        last_error='Delivery failed' where booking=${candidate.booking}`
      failed++
    }
  }
  return { sent, failed }
}

export async function sendDueBookingUpdates(sql, send) {
  const [{ zone, name, signature }] =
    await sql`select coalesce(profile->>'zone','Asia/Manila') as zone, coalesce(profile->>'name','Urban Cuts Kabacan') as name, coalesce(profile->>'signature','') as signature from uc.shop`
  const candidates = await sql`
    select id from uc.booking_updates where sent_at is null and attempts<3
    order by created_at limit 10
  `
  let sent = 0,
    failed = 0
  for (const candidate of candidates) {
    try {
      await sql.begin(async (tx) => {
        const [row] = await tx`
          select u.id,u.kind,u.previous_at,u.next_at,b.title,r.email
          from uc.booking_updates u join uc.bookings b on b.id=u.booking
          join uc.booking_reminders r on r.booking=b.id
          where u.id=${candidate.id} and u.sent_at is null and u.attempts<3
          for update of u skip locked
        `
        if (!row) return
        const label = (value) =>
          new Date(value).toLocaleString('en-PH', {
            timeZone: zone,
            dateStyle: 'full',
            timeStyle: 'short',
          })
        const text =
          row.kind === 'cancelled'
            ? 'Your ' +
              row.title +
              ' visit at ' +
              name +
              ' on ' +
              label(row.previous_at) +
              ' was cancelled. Open My bookings to review the latest status.'
            : 'Your ' +
              row.title +
              ' visit at ' +
              name +
              ' moved from ' +
              label(row.previous_at) +
              ' to ' +
              label(row.next_at) +
              '. Open My bookings to review the new time.'
        await send({
          key: 'urban-booking-update-' + row.id,
          to: row.email,
          subject:
            row.kind === 'cancelled' ? name + ' booking cancelled' : name + ' booking rescheduled',
          text: text + '\n\n' + signature,
        })
        await tx`update uc.booking_updates set sent_at=clock_timestamp(),attempts=attempts+1,last_error='' where id=${row.id}`
        sent++
      })
    } catch {
      await sql`update uc.booking_updates set attempts=attempts+1,last_error='Delivery failed'
        where id=${candidate.id} and sent_at is null`
      failed++
    }
  }
  return { sent, failed }
}
