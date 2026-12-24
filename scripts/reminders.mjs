export async function sendDueReminders(sql, send) {
  const candidates = await sql`
    select r.booking from uc.booking_reminders r join uc.bookings b on b.id=r.booking
    where b.state='confirmed' and b.attendance='scheduled'
      and b.starts_at>now() and b.starts_at<=now()+interval '24 hours'
      and r.sent_for is distinct from b.starts_at
    order by b.starts_at limit 10
  `
  let sent = 0, failed = 0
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
        const label = start.toLocaleString('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'full', timeStyle: 'short' })
        await send({
          key: 'urban-reminder-' + row.id + '-' + start.toISOString(),
          to: row.email,
          text: 'Your ' + row.title + ' at Urban Cuts Kabacan is scheduled for ' + label +
            '. Open My bookings to review or change your visit.',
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
