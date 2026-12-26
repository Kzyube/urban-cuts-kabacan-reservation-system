import { saveBusiness } from './business-settings'
import { z } from 'zod'
import {
  audit,
  db,
  live,
  check,
  daySchema,
  instant,
  invalid,
  plan,
  Problem,
  string,
  transaction,
  uuid,
  visitQuery,
  type Input,
  type Tx,
} from './db'
import { addDay, midnight, minute, dayOf, weekday, type FloorVisit, type Visit } from './model'
import { choose, covered, quote, role, slots } from './schedule'
import { present, publicInfo } from './reservations'
import { barberWorkload } from './staff-ops'
import { sendDueReminders } from '../scripts/reminders.mjs'
export async function dashboard(action: string, b: Input, uid: string | null) {
  return transaction(async (t) => {
    const p = await plan(t),
      r = role(p, uid),
      owner = r === 'owner',
      lead = owner || r === 'lead'
    check(uid && r !== 'customer')
    const day = daySchema.parse(b.day ?? dayOf(p.now, p.shop.profile?.zone)),
      from = new Date(midnight(day, p.shop.profile?.zone)).toISOString(),
      to = new Date(midnight(day, p.shop.profile?.zone) + 86400000).toISOString()
    let visits: Visit[] = [],
      events,
      unresolvedPayments,
      paymentSummary,
      durationTrends,
      reminderLog,
      durationEstimates,
      floor: FloorVisit[] | undefined
    const reminderConfigured =
      process.env.APP_MODE === 'production' &&
      process.env.REMINDERS_ENABLED === 'true' &&
      Boolean(process.env.RESEND_API_KEY && process.env.REMINDER_FROM)
    if (action === 'requests') {
      check(lead)
      visits = await t<
        Visit[]
      >`${visitQuery(t)} where b.state in ('review','request') or x.booking is not null and x.resolution is null order by case b.state when 'review' then 0 when 'request' then 2 else 1 end,coalesce(c.submitted_at,b.created_at)`
    } else if (action === 'calendar') {
      visits = await t<
        Visit[]
      >`${visitQuery(t)} where b.starts_at>=${from} and b.starts_at<${to} and b.state in ('hold','review','confirmed','cancelled','no-show') and (${lead} or b.barber=${uid} and b.state in ('confirmed','cancelled','no-show')) order by b.starts_at`
      const today = dayOf(p.now, p.shop.profile?.zone),
        start = midnight(today, p.shop.profile?.zone),
        end = start + 86400000
      floor = await t<
        FloorVisit[]
      >`select b.id,b.name,b.service,b.title,b.starts_at,b.ends_at,b.attendance,
        b.duration,b.cleanup,b.barber,b.chair,b.source,b.checked_in_at,b.service_started_at,s.name assigned from bookings b left join staff s on s.id=b.barber
        where b.state='confirmed' and b.starts_at>=${new Date(start).toISOString()}
          and b.starts_at<${new Date(end).toISOString()} and (${lead} or b.barber=${uid})
        order by b.starts_at`
      durationEstimates = await t`
        select service,barber,
          round(avg(extract(epoch from (completed_at-service_started_at))/60))::int actual_minutes,
          count(*)::int visits
        from bookings where state='confirmed' and attendance='completed'
          and completed_at>=clock_timestamp()-interval '30 days' and completed_at>service_started_at
          and barber is not null
        group by service,barber having count(*)>=3
      `
    } else if (
      action === 'admin' &&
      (b.section === 'team' || b.section === 'services' || b.section === 'setup')
    ) {
      check(owner)
      events = []
    } else {
      check(owner)
      visits = await t<Visit[]>`${visitQuery(t)} where b.starts_at>=${from} and b.starts_at<${to}
        order by b.starts_at,b.id`
      events =
        await t`select a.at,coalesce(s.name,'Customer or system') as actor,a.action,a.detail,b.code from audit a left join staff s on s.id=a.actor left join bookings b on b.id=a.booking order by a.id desc limit 100`
      const [unresolved] = await t`select count(*)::int as total from cases where resolution is null`
      unresolvedPayments = unresolved.total
      ;[paymentSummary] = await t`
        select
          (select count(*)::int from payments where verified_at>=${from} and verified_at<${to}) verified_count,
          (select coalesce(sum(amount),0)::int from payments where verified_at>=${from} and verified_at<${to}) verified_amount,
          (select count(*)::int from cases where refund_status='refunded' and refund_updated_at>=${from} and refund_updated_at<${to}) refunded_count,
          (select coalesce(sum(refund_amount),0)::int from cases where refund_status='refunded' and refund_updated_at>=${from} and refund_updated_at<${to}) refunded_amount,
          (select count(*)::int from bookings where state='confirmed' and attendance!='completed' and starts_at>=${from} and starts_at<${to}) scheduled_count,
          (select coalesce(sum(b.price-coalesce(p.amount,0)),0)::int from bookings b left join payments p on p.booking=b.id
            where b.state='confirmed' and b.attendance!='completed' and b.starts_at>=${from} and b.starts_at<${to}) scheduled_balance
      `
      durationTrends = await t`
        select b.service,b.title,coalesce(s.name,'Any barber') barber,count(*)::int visits,
          round(avg(b.duration))::int planned_minutes,
          round(avg(extract(epoch from (b.completed_at-b.service_started_at))/60))::int actual_minutes
        from bookings b left join staff s on s.id=b.barber
        where b.state='confirmed' and b.attendance='completed'
          and b.completed_at>=clock_timestamp()-interval '30 days'
          and b.completed_at>b.service_started_at
        group by b.service,b.title,s.name order by b.title,s.name
      `
      reminderLog = await t`
        select r.booking as id,b.title,b.starts_at,r.sent_for,r.attempts,r.last_attempt_at,r.last_error
        from booking_reminders r join bookings b on b.id=r.booking
        where b.starts_at>=clock_timestamp()-interval '30 days'
        order by b.starts_at desc limit 25
      `
    }
    const regionLocked =
      owner && action === 'admin' && b.section === 'setup'
        ? ((await t`select exists(select from bookings) or exists(select from waitlist) as locked`)[0]
            .locked as boolean)
        : undefined
    const today = dayOf(p.now, p.shop.profile?.zone)
    const workload = action === 'calendar' ? barberWorkload(p, today, lead ? undefined : uid) : undefined
    const chairs = p.chairs.map((c) => ({
      ...c,
      busy: p.busy.some(
        (v) =>
          v.chair === c.id && Date.parse(v.starts_at) <= p.now && Date.parse(v.blocked_until) > p.now,
      ),
      active:
        c.active &&
        !p.periods.some(
          (x) => x.chair === c.id && Date.parse(x.starts_at) <= p.now && Date.parse(x.ends_at) > p.now,
        ),
    }))
    return {
      ...publicInfo(p),
      uid,
      role: r,
      chairs,
      visits: visits.map((v) => present(v, lead ? 'lead' : 'barber')),
      floor,
      ...(action === 'calendar'
        ? {
            workload,
            weeklyWorkload: Array.from({ length: 7 }, (_, offset) => {
              const forecastDay = addDay(today, offset)
              const rows =
                offset === 0 && workload
                  ? workload
                  : barberWorkload(p, forecastDay, lead ? undefined : uid)
              return {
                day: forecastDay,
                capacity: rows.reduce((sum, row) => sum + row.capacity, 0),
                reserved: rows.reduce((sum, row) => sum + row.reserved, 0),
                barbers: rows,
              }
            }),
            durationEstimates,
            overrides: p.overrides,
            periods: p.periods.filter(
              (x) =>
                ['break', 'leave'].includes(x.kind) &&
                (lead || x.staff === uid) &&
                Date.parse(x.starts_at) < Date.parse(to) &&
                Date.parse(x.ends_at) > Date.parse(from),
            ),
          }
        : {}),
      ...(owner && action === 'admin'
        ? {
            team: p.team,
            regionLocked,
            shop: { ...p.shop, canUpload: live(), qr: p.shop.qr ? 'configured' : '' },
            overrides: p.overrides,
            shifts: p.shifts,
            periods: p.periods,
            chairs: p.chairs,
            services: p.services,
            events,
            reportDay: day,
            unresolvedPayments,
            paymentSummary,
            durationTrends,
            reminderConfigured,
            reminderLog,
          }
        : {}),
    }
  })
}
export async function retryReminders(uid: string | null, bookingId?: unknown) {
  await transaction(async (t) => {
    await ownerOnly(t, uid)
  })
  const id = bookingId == null ? null : uuid.parse(bookingId)
  check(
    process.env.APP_MODE === 'production' &&
      process.env.REMINDERS_ENABLED === 'true' &&
      process.env.RESEND_API_KEY &&
      process.env.REMINDER_FROM,
    'Email reminders are not configured.',
    409,
  )
  return sendDueReminders(
    db,
    async ({ key, to, subject, text }: { key: string; to: string; subject: string; text: string }) => {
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
      if (!response.ok) throw new Error('Reminder delivery failed')
    },
    id,
  )
}
export async function ownerOnly(t: Tx, uid: string | null) {
  const p = await plan(t)
  check(uid && role(p, uid) === 'owner')
  return p
}
const count = z.number().int().nonnegative().max(1440)
const dow = count.max(6)
const price = z.number().int().nonnegative().max(10000000)
const bool = z.boolean()
const chair = count.min(1).max(4)
const https = z.url({ protocol: /^https$/ }).max(500)
const requireText = string.max(100)
async function schedulePreview(before: Awaited<ReturnType<typeof plan>>, b: Input) {
  const source = z.enum(['hours', 'shift', 'period']).parse(b.source)
  check(
    b.changes && typeof b.changes === 'object' && !Array.isArray(b.changes),
    'Invalid schedule preview.',
    422,
  )
  const changes = b.changes as Input
  const after = {
    ...before,
    hours: [...before.hours],
    overrides: [...before.overrides],
    shifts: [...before.shifts],
    periods: [...before.periods],
  }
  if (source === 'hours') {
    const row = z.object({ opens: count, closes: count, closed: bool }).parse(changes)
    invalid(row.opens < row.closes, 'Closing must be later than opening.')
    if (changes.day) {
      const day = daySchema.parse(changes.day)
      after.overrides = after.overrides.filter((item) => item.day !== day)
      if (changes.remove !== true) after.overrides.push({ ...row, day, dow: weekday(day) })
    } else {
      const dowValue = dow.parse(changes.dow)
      after.hours = after.hours.map((item) => (item.dow === dowValue ? { ...item, ...row } : item))
    }
  } else if (source === 'shift') {
    const row = z.object({ staff: uuid, dow, starts: count, ends: count }).parse(changes)
    invalid(row.starts < row.ends, 'The shift must end after it starts.')
    after.shifts = after.shifts.filter((item) => item.staff !== row.staff || item.dow !== row.dow)
    if (changes.remove !== true) after.shifts.push(row)
  } else {
    if (changes.remove === true)
      after.periods = after.periods.filter((item) => item.id !== uuid.parse(changes.id))
    else {
      const kind = z.enum(['lead', 'coverage', 'break', 'leave', 'closed']).parse(changes.kind)
      const starts_at = instant.parse(changes.starts_at),
        ends_at = instant.parse(changes.ends_at)
      invalid(Date.parse(starts_at) < Date.parse(ends_at), 'End must follow start.')
      after.periods.push({
        id: 'preview',
        kind,
        staff: kind === 'closed' ? '' : uuid.parse(changes.staff),
        chair: kind === 'closed' ? chair.parse(changes.chair) : 0,
        starts_at,
        ends_at,
      })
    }
  }
  const conflicts = before.busy.filter((v) => {
    if (Date.parse(v.blocked_until) <= before.now) return false
    const slotConflict = !choose(after, quote(v), Date.parse(v.starts_at), v.barber, v.id, v.chair)
    const coverageConflict =
      v.state === 'hold' &&
      covered(before, Date.parse(v.hold_until) + before.shop.review * minute) &&
      !covered(after, Date.parse(v.hold_until) + after.shop.review * minute)
    return slotConflict || coverageConflict
  })
  return { conflicts: conflicts.map((v) => ({ id: v.id, starts_at: v.starts_at })) }
}
export async function configure(action: string, b: Input, uid: string | null) {
  return transaction(async (t) => {
    const before = await ownerOnly(t, uid)
    if (action === 'owner-name') {
      const name = string.max(80).parse(b.name)
      const updated =
        await t`update staff set name=${name} where id=${uid} and active and owner and name=${string.max(100).parse(b.previous)} returning id`
      check(updated.length === 1, 'Your name changed in another window. Reload before saving.', 409)
      await audit(t, uid, 'Owner display name updated')
      return {}
    }
    if (action === 'business') return saveBusiness(t, before.shop, b, uid!)
    if (action === 'schedule-preview') return schedulePreview(before, b)
    let detail = ''
    let closureDay: string | null = null
    if (action === 'setup-policy') {
      check(
        b.revision === before.shop.revision,
        'Your settings changed. Reload to see current rules.',
        409,
      )
      const row = z
        .object({
          grid: count.min(5).max(60),
          lead: count,
          days: count.min(1).max(60),
          hold: count.min(1).max(30),
          review: count.min(1).max(120),
          cutoff: count,
          policy: z.string().trim().max(2000),
        })
        .parse(b)
      const cancellation = z
        .string()
        .trim()
        .max(400)
        .parse(b.cancellation)
        .replace(/[\p{Cc}]+/gu, ' ')
      const [stored] = await t`select deposits from shop`
      invalid(
        !stored.deposits || row.policy,
        'Pause deposits in Settings before removing the refund policy.',
      )
      await t`update shop set revision=revision+1,profile=profile || ${t.json({ cancellation })}::jsonb,${t(row)}`
    } else if (action === 'settings') {
      check(
        b.revision === before.shop.revision,
        'Settings changed in another window. Reload before saving.',
        409,
      )
      const row = z
        .object({
          address: requireText,
          facebook: https,
          directions: z.union([https, z.literal('')]),
          grid: count.min(5).max(60),
          lead: count,
          days: count.min(1).max(60),
          hold: count.min(1).max(30),
          review: count.min(1).max(120),
          cutoff: count,
          policy: z.string().trim().max(2000),
          reservations: bool,
          deposits: bool,
          approved: bool,
        })
        .parse(b)
      if (row.reservations)
        invalid(
          before.team.some(
            (m) =>
              m.barber && m.active && m.skills.length && before.shifts.some((x) => x.staff === m.id),
          ) &&
            before.hours.some((h) => !h.closed) &&
            b.validated === true,
          'Verify staff, opening hours and shop details first.',
        )
      if (row.deposits) invalid(before.shop.profile.currency === 'PHP', 'GCash requires PHP pricing.')
      if (row.deposits)
        invalid(
          row.reservations &&
            row.policy &&
            before.shop.qr &&
            before.shop.merchant &&
            (row.approved || before.shop.demo) &&
            before.periods.some((x) => ['coverage', 'lead'].includes(x.kind)),
          'Approve the merchant, policy and coverage before enabling GCash.',
        )
      await t`update shop set revision=revision+1, ${t(row)}`
    } else if (action === 'service') {
      const row = z
        .object({
          name: requireText.max(80).optional(),
          price: price.positive(),
          deposit: price,
          duration: count.min(5).max(300),
          cleanup: count.max(120),
          chair: z.enum(['kids', 'adult']),
          eligibility: requireText,
          visible: bool,
        })
        .parse(b)
      const id = requireText.parse(b.id)
      const original = before.services.find((s) => s.id === id)
      check(original, 'Unknown service.', 404)
      if (!original.visible && row.visible)
        invalid(
          before.team.some((m) => m.barber && m.active && m.skills.includes(id)),
          'Assign an active barber before publishing this service.',
        )
      invalid(
        row.deposit <= row.price && original.chair === row.chair,
        'Check the deposit and required chair type.',
      )
      await t`update services set ${t(row)} where id=${id}`
      detail = id
    } else if (action === 'setup-hours') {
      const week = z.array(z.object({ dow, opens: count, closes: count, closed: bool })).length(7)
      const hours = week.parse(b.hours)
      const previous = week.parse(b.original)
      check(
        before.hours.every(
          (h, i) =>
            previous[i].dow === h.dow &&
            previous[i].opens === h.opens &&
            previous[i].closes === h.closes &&
            previous[i].closed === h.closed,
        ),
        'The weekly schedule changed. Reload and review it.',
        409,
      )
      invalid(
        hours.some((h) => !h.closed),
        'Choose at least one open day.',
      )
      for (const [i, h] of hours.entries()) {
        invalid(i === h.dow && h.opens < h.closes, 'Check each opening and closing time.')
        await t`update hours set opens=${h.opens},closes=${h.closes},closed=${h.closed} where dow=${i}`
      }
    } else if (action === 'hours') {
      const h = z.object({ opens: count, closes: count, closed: bool }).parse(b)
      invalid(h.opens < h.closes, 'Closing must be later than opening.')
      if (b.day) {
        const day = daySchema.parse(b.day)
        if (b.remove) await t`delete from overrides where day=${day}`
        else await t`insert into overrides ${t({ ...h, day })} on conflict(day) do update set ${t(h)}`
        detail = day
        if (h.closed && !b.remove) closureDay = day
      } else await t`update hours set ${t(h)} where dow=${dow.parse(b.dow)}`
    } else if (action === 'chair') {
      const row = z.object({ name: requireText, active: bool, kind: z.enum(['adult', 'kids']) }).parse(b)
      const id = chair.parse(b.id)
      invalid((id === 4) === (row.kind === 'kids'), 'Keep three adult chairs and one kids’ chair.')
      await t`update chairs set ${t(row)} where id=${id}`
      detail = row.name
    } else if (action === 'owner-shifts') {
      const self = before.team.find((m) => m.id === uid)!
      check(
        !self.barber && !self.skills.length && !before.shifts.some((s) => s.staff === uid),
        'Your shifts or skills already exist. Review them before editing.',
        409,
      )
      invalid(
        before.hours.some((h) => !h.closed) && before.services.some((s) => s.visible),
        'Open at least one day and show a service first.',
      )
      await t`update staff set barber=true where id=${uid}`
      await t`insert into skills(staff,service) select ${uid},id from services where visible`
      await t`insert into shifts(staff,dow,starts,ends) select ${uid},dow,opens,closes from hours where not closed`
    } else if (action === 'member') {
      const id = uuid.parse(b.id),
        row = z.object({ name: requireText, active: bool, barber: bool, owner: bool }).parse(b)
      invalid(id !== uid || (row.active && row.owner), 'Another owner must change your own access.')
      check(before.team.some((m) => m.id === id))
      await t`update staff set ${t(row)} where id=${id}`
      await t`delete from skills where staff=${id}`
      for (const service of z
        .array(requireText.refine((id) => before.services.some((s) => s.id === id)))
        .max(before.services.length)
        .parse(b.skills))
        await t`insert into skills values(${id},${service})`
      detail = row.name
    } else if (action === 'shift') {
      const row = z.object({ staff: uuid, dow, starts: count, ends: count }).parse(b)
      if (b.remove) await t`delete from shifts where staff=${row.staff} and dow=${row.dow}`
      else {
        invalid(row.starts < row.ends, 'The shift must end after it starts.')
        await t`insert into shifts ${t(row)} on conflict(staff,dow) do update set starts=excluded.starts,ends=excluded.ends`
      }
    } else if (action === 'period') {
      if (b.remove) await t`delete from periods where id=${uuid.parse(b.id)}`
      else {
        const kind = z.enum(['lead', 'coverage', 'break', 'leave', 'closed']).parse(b.kind)
        const row = {
          kind,
          staff: kind === 'closed' ? null : uuid.parse(b.staff),
          chair: kind === 'closed' ? chair.parse(b.chair) : null,
          starts_at: instant.parse(b.starts_at),
          ends_at: instant.parse(b.ends_at),
        }
        invalid(Date.parse(row.starts_at) < Date.parse(row.ends_at), 'End must follow start.')
        if (kind === 'coverage')
          invalid(
            before.team.some((m) => m.id === row.staff && m.active && m.owner),
            'Assign owner coverage or schedule a shift lead.',
          )
        await t`insert into periods ${t(row)}`
        detail = kind
      }
    } else throw new Problem('Unknown setting.', 404)
    const after = await plan(t)
    for (const v of after.busy.filter((v) => Date.parse(v.blocked_until) > after.now)) {
      const start = Date.parse(v.starts_at)
      check(
        choose(after, quote(v), start, v.barber, v.id, v.chair),
        'This change conflicts with a protected visit on ' +
          dayOf(start, after.shop.profile?.zone) +
          '. Coordinate a move first.',
        409,
      )
      if (v.state === 'hold' && covered(before, Date.parse(v.hold_until) + before.shop.review * minute))
        check(
          covered(after, Date.parse(v.hold_until) + after.shop.review * minute),
          'An active checkout still needs review coverage.',
          409,
        )
    }
    if (closureDay) {
      const entries = await t<{ id: string; service: string; barber: string | null }[]>`
        select id,service,barber from waitlist where day=${closureDay} and email!='' order by created_at
      `
      const lastDay = addDay(dayOf(after.now, after.shop.profile?.zone), after.shop.days)
      for (const entry of entries) {
        const service = after.services.find((item) => item.id === entry.service && item.visible)
        if (!service) continue
        for (let offset = 1; offset < after.shop.days; offset++) {
          const alternativeDay = addDay(closureDay, offset)
          if (alternativeDay >= lastDay) break
          const alternative = slots(after, service, alternativeDay, entry.barber)[0]
          if (!alternative) continue
          await t`insert into waitlist_closure_notices(entry,closed_day,alternative_at)
            values(${entry.id},${closureDay},${alternative}) on conflict(entry,closed_day) do nothing`
          break
        }
      }
    }
    await audit(t, uid, action + ' updated', null, detail)
    if (action === 'settings') return { revision: after.shop.revision }
    return {}
  })
}
