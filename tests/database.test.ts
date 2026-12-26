import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { provision } from './fixture'
import { addDay, midnight, minute, dayOf } from '../lib/model'
const fixture = await provision()
Object.assign(process.env, fixture.env)
const { db, transaction, plan } = await import('../lib/db')
const { reserve } = await import('../lib/reservations')
const { dashboard, configure } = await import('../lib/admin')
const { choose } = await import('../lib/schedule')
after(async () => {
  await db.end()
  await fixture.drop()
})
const p = await transaction(plan),
  today = dayOf(p.now)
const id = (name: string) => p.team.find((m) => m.name === name)!.id
const owner = { uid: id('Owner') },
  marco = { uid: id('Marco') },
  luis = { uid: id('Luis') },
  anon = { uid: null }
const at = (d: number, m = 600) => new Date(midnight(addDay(today, d)) + m * minute).toISOString()
let seq = 0
const body = (time: string, barber: string = '', service = 'regular', mode = 'hold') => ({
  time,
  barber,
  service,
  mode,
  price: service === 'regular' ? 12000 : 10000,
  deposit: 5000,
  duration: 30,
  cleanup: 0,
  key: randomUUID(),
  name: 'Fixture ' + seq,
  phone: '090' + String(++seq).padStart(8, '0'),
})
async function book(
  b: ReturnType<typeof body> & { reminderEmail?: string },
  who: { uid: string | null } = anon,
) {
  return (await reserve('book', b, who)) as { id: string; token: string }
}
const guest = (v: { token: string }) => ({ uid: null, guest: v.token })
async function paid(v: { id: string; token: string }, ref: string) {
  await reserve('claim', { id: v.id, reference: ref }, guest(v))
  const details = await reserve('reference', { id: v.id }, owner)
  return { id: v.id, ...details, matched: true }
}
async function saved(id: string) {
  return (
    await db`select b.*,coalesce(p.amount,0) as credit from uc.bookings b left join uc.payments p on b.id=p.booking where b.id=${id}`
  )[0]
}
test('competing holds, approval and idempotency on independent connections', async () => {
  const b = body(at(2), luis.uid)
  const request = await book({ ...b, mode: 'request', key: randomUUID() })
  const hold = await book(b)
  await assert.rejects(reserve('approve', { id: request.id }, owner), /no longer free/)
  assert.equal((await book(b)).id, hold.id)
  const b2 = body(at(2, 660), luis.uid),
    other = await book({ ...b2, mode: 'request', key: randomUUID() })
  await reserve('approve', { id: other.id }, owner)
  await assert.rejects(book(b2), /no longer free/)
  assert.equal((await saved(other.id)).credit, 0)
  const time = at(2, 795),
    open = await book(body(time, marco.uid, 'regular', 'request'))
  const results = await Promise.allSettled([
    reserve('approve', { id: open.id }, owner),
    ...Array.from({ length: 8 }, () => book(body(time, marco.uid))),
  ])
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
})
test('last kids chair race between walk-in and checkout', async () => {
  const time = at(3)
  const result = await Promise.allSettled([
    book(body(time, marco.uid, 'kids')),
    reserve('walk', { ...body(time, id('Carlo'), 'kids'), source: 'walk-in' }, owner),
  ])
  assert.equal(result.filter((r) => r.status === 'fulfilled').length, 1)
})
test('overlapping starts compete for one barber while adjacent visits remain available', async () => {
  const results = await Promise.allSettled([
    book(body(at(2, 900), marco.uid)),
    book(body(at(2, 915), marco.uid)),
    book(body(at(2, 900), marco.uid)),
    book(body(at(2, 915), marco.uid)),
  ])
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
  const next = await book(body(at(2, 945), marco.uid))
  assert.equal((await saved(next.id)).barber, marco.uid)
})
test('waitlist entries can be joined once and removed', async () => {
  const customer = { uid: randomUUID() }
  const entry = { day: addDay(today, 8), service: 'regular', barber: '' }
  await reserve('waitjoin', entry, customer)
  await reserve('waitjoin', entry, customer)
  const list = await reserve('waitlist', {}, customer)
  assert.ok('entries' in list && list.entries)
  assert.equal(list.entries.length, 1)
  await reserve('waitleave', { id: list.entries[0].id }, customer)
  const empty = await reserve('waitlist', {}, customer)
  assert.ok('entries' in empty && empty.entries)
  assert.equal(empty.entries.length, 0)
})
test('closing a date alerts opted-in waitlist customers with an alternative', async () => {
  const customer = { uid: randomUUID() },
    closedDay = addDay(today, 4)
  await reserve(
    'waitjoin',
    {
      day: closedDay,
      service: 'regular',
      barber: marco.uid,
      email: 'closure@example.test',
    },
    customer,
  )
  try {
    await configure('hours', { day: closedDay, opens: 540, closes: 1140, closed: true }, owner.uid)
    const list = await reserve('waitlist', {}, customer)
    assert.ok('entries' in list && list.entries)
    assert.equal(list.entries[0].closed, true)
    const notices = await db`select closed_day,alternative_at from uc.waitlist_closure_notices`
    assert.equal(notices.length, 1)
    assert.equal(String(notices[0].closed_day), closedDay)
    assert.ok(dayOf(notices[0].alternative_at) > closedDay)
  } finally {
    await configure(
      'hours',
      { day: closedDay, opens: 540, closes: 1140, closed: true, remove: true },
      owner.uid,
    )
  }
})
test('a cancelled visit creates a matching waitlist alert', async () => {
  const customer = { uid: randomUUID() }
  await reserve('waitjoin', { day: addDay(today, 13), service: 'regular', barber: marco.uid }, customer)
  const visit = await book(body(at(13, 960), marco.uid, 'regular', 'request'))
  await reserve('approve', { id: visit.id }, owner)
  await reserve('cancel', { id: visit.id }, owner)
  const list = await reserve('waitlist', {}, customer)
  assert.ok('alerts' in list && list.alerts)
  assert.equal(list.alerts.length, 1)
  await assert.rejects(book(body(list.alerts[0].starts_at, marco.uid)))
  await reserve('waitdismiss', { id: list.alerts[0].id }, customer)
  const updated = await reserve('waitlist', {}, customer)
  assert.ok('alerts' in updated && updated.alerts)
  assert.equal(updated.alerts.length, 0)
})
test('moving or accepting a proposal offers only genuinely released times', async () => {
  const customer = { uid: randomUUID() }
  const visit = await book(body(at(10, 600), marco.uid, 'regular', 'request'))
  await reserve('approve', { id: visit.id }, owner)
  await reserve('waitjoin', { day: addDay(today, 10), service: 'regular', barber: marco.uid }, customer)
  await reserve('move', { id: visit.id, time: at(10, 615), barber: marco.uid }, guest(visit))
  const alerts = async () => {
    const list = await reserve('waitlist', {}, customer)
    assert.ok('alerts' in list && list.alerts)
    return list.alerts
  }
  assert.equal((await alerts()).length, 0)
  await reserve('propose', { id: visit.id, time: at(10, 780), barber: marco.uid }, owner)
  assert.equal((await alerts()).length, 0)
  await reserve('accept', { id: visit.id }, guest(visit))
  const [offer] = await alerts()
  assert.equal(offer.starts_at, at(10, 615))
  await assert.rejects(
    reserve(
      'slots',
      { day: addDay(today, 10), service: 'regular', barber: marco.uid, offer: offer.id },
      owner,
    ),
  )
  await reserve('waitdismiss', { id: offer.id }, customer)
  await reserve('move', { id: visit.id, time: at(10, 840), barber: marco.uid }, guest(visit))
  assert.equal((await alerts())[0].starts_at, at(10, 780))
  await reserve('waitdismiss', { id: (await alerts())[0].id }, customer)
  await reserve('cancel', { id: visit.id }, owner)
})
test('owner closeout includes declined requests without adding them to the calendar', async () => {
  const visit = await book(body(at(8, 660), marco.uid, 'regular', 'request'))
  await reserve('decline', { id: visit.id, reason: 'Unavailable' }, owner)
  const day = addDay(today, 8)
  const report = await dashboard('admin', { day }, owner.uid)
  assert.ok(report.visits.some((v) => v.id === visit.id && v.state === 'declined'))
  const calendar = await dashboard('calendar', { day }, owner.uid)
  assert.ok(!calendar.visits.some((v) => v.id === visit.id))
})
test('reminders send once for a confirmed upcoming visit and skip cancellations', async () => {
  const { sendDueReminders } = await import('../scripts/reminders.mjs')
  const visit = await book({
    ...body(at(12, 1080), marco.uid, 'regular', 'request'),
    reminderEmail: 'guest@example.test',
  })
  await reserve('approve', { id: visit.id }, owner)
  await db`update uc.bookings set starts_at=now()+interval '2 hours',ends_at=now()+interval '2 hours 30 minutes',blocked_until=now()+interval '2 hours 30 minutes' where id=${visit.id}`
  const messages: string[] = []
  const send = async (item: { to: string }) => {
    messages.push(item.to)
  }
  assert.deepEqual(await sendDueReminders(db, send, visit.id), { sent: 1, failed: 0 })
  assert.deepEqual(await sendDueReminders(db, send), { sent: 0, failed: 0 })
  await reserve('cancel', { id: visit.id }, owner)
  assert.deepEqual(await sendDueReminders(db, send), { sent: 0, failed: 0 })
  assert.deepEqual(messages, ['guest@example.test'])
})
test('verified deposit cancellation tracks refund progress through closure', async () => {
  const visit = await book(body(at(13, 1080), marco.uid))
  await reserve('verify', await paid(visit, 'SIMREFUND123'), owner)
  const before = await dashboard('admin', { day: today }, owner.uid)
  assert.ok('paymentSummary' in before && before.paymentSummary)
  await reserve('cancel', { id: visit.id }, guest(visit))
  const [pending] = await db`select refund_status from uc.cases where booking=${visit.id}`
  assert.equal(pending.refund_status, 'pending')
  await reserve('refund', { id: visit.id, status: 'processing', amount: 5000, reason: 'Started' }, owner)
  await reserve(
    'refund',
    { id: visit.id, status: 'refunded', amount: 5000, reason: 'Completed in GCash' },
    owner,
  )
  const [closed] =
    await db`select refund_status,refund_amount,resolution from uc.cases where booking=${visit.id}`
  assert.equal(closed.refund_status, 'refunded')
  assert.equal(closed.refund_amount, 5000)
  assert.equal(closed.resolution, 'Completed in GCash')
  const after = await dashboard('admin', { day: today }, owner.uid)
  assert.ok('paymentSummary' in after && after.paymentSummary)
  assert.equal(after.paymentSummary.refunded_amount - before.paymentSummary.refunded_amount, 5000)
  assert.equal(after.paymentSummary.verified_amount, before.paymentSummary.verified_amount)
})
test('payment issues retain their category for follow-up', async () => {
  const visit = await book(body(at(13, 1020), marco.uid))
  await paid(visit, 'WRONGAMOUNT123')
  await reserve(
    'flag',
    { id: visit.id, category: 'amount', reason: 'Amount differs from the deposit.' },
    owner,
  )
  const [issue] = await db`select category,reason from uc.cases where booking=${visit.id}`
  assert.equal(issue.category, 'amount')
  assert.equal(issue.reason, 'Amount differs from the deposit.')
})
test('staff can withdraw a proposed schedule change', async () => {
  const visit = await book(body(at(13, 900), marco.uid, 'regular', 'request'))
  await reserve('propose', { id: visit.id, time: at(13, 960), barber: marco.uid }, owner)
  await reserve('withdraw-proposal', { id: visit.id }, owner)
  const row = await saved(visit.id)
  assert.equal(row.proposed_at, null)
  assert.equal(row.state, 'request')
})
test('check-in timestamps and permission-scoped history for linked customers', async () => {
  const customer = { uid: randomUUID() }
  const visit = await book(body(at(13, 840), marco.uid, 'regular', 'request'), customer)
  await reserve('approve', { id: visit.id }, owner)
  await assert.rejects(
    reserve('attendance', { id: visit.id, status: 'checked-in' }, owner),
    /appointment day/,
  )
  assert.equal((await saved(visit.id)).attendance, 'scheduled')
  await db`update uc.bookings set starts_at=now()-interval '28 days',ends_at=now()-interval '28 days'+interval '30 minutes',
    blocked_until=now()-interval '28 days'+interval '30 minutes',chair=3 where id=${visit.id}`
  await reserve('attendance', { id: visit.id, status: 'checked-in' }, owner)
  const first = await saved(visit.id)
  await reserve('attendance', { id: visit.id, status: 'checked-in' }, owner)
  const second = await saved(visit.id)
  assert.equal(first.attendance, 'checked-in')
  assert.ok(first.checked_in_at)
  assert.equal(String(first.checked_in_at), String(second.checked_in_at))
  await reserve('attendance', { id: visit.id, status: 'in-service' }, owner)
  await reserve('attendance', { id: visit.id, status: 'completed' }, owner)
  const completed = await saved(visit.id)
  assert.ok(completed.service_started_at)
  assert.ok(completed.completed_at)
  const current = await book(body(at(13, 840), luis.uid, 'regular', 'request'), customer)
  const query = { id: current.id }
  await reserve('approve', query, owner)
  const history = async (who: { uid: string | null }) =>
    ((await reserve('visit-history', query, who)) as { visits: object[] }).visits
  for (const who of [customer, anon]) await assert.rejects(history(who))
  assert.equal((await history(luis)).length, 0)
  const rows = await history(owner)
  assert.equal(rows.length, 1)
  assert.deepEqual(Object.keys(rows[0]).sort(), ['assigned', 'preference', 'starts_at', 'title'])
  await assert.rejects(reserve('visit-history', { id: visit.id }, luis))
  await reserve('cancel', { id: current.id, reason: 'End history test' }, owner)
})
test('simultaneous queue starts cannot double-seat a barber', async () => {
  const ids: string[] = []
  for (const m of [840, 900]) {
    const { times } = (await reserve(
      'slots',
      { day: addDay(today, 13), barber: marco.uid, service: 'regular' },
      anon,
    )) as { times: string[] }
    const { id } = await book(body(times[0], marco.uid, 'regular', 'request'))
    await reserve('approve', { id }, owner)
    const start = midnight(addDay(today, -36)) + m * minute
    await db`update uc.bookings set starts_at=${new Date(start).toISOString()},ends_at=${new Date(start + 30 * minute).toISOString()},blocked_until=${new Date(start + 30 * minute).toISOString()} where id=${id}`
    await reserve('attendance', { id, status: 'checked-in' }, owner)
    ids.push(id)
  }
  const results = await Promise.allSettled(
    ids.map((id) => reserve('attendance', { id, status: 'in-service' }, owner)),
  )
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
  const first = results.findIndex((r) => r.status === 'fulfilled')
  const conflict = results[1 - first]
  assert.ok(conflict.status === 'rejected' && /still in service/.test(conflict.reason.message))
  await reserve('attendance', { id: ids[first], status: 'completed' }, owner)
  await reserve('attendance', { id: ids[1 - first], status: 'in-service' }, owner)
  await reserve('attendance', { id: ids[1 - first], status: 'completed' }, owner)
})
test('no-show records the decision time and note', async () => {
  const visit = await book(body(at(13, 1110), marco.uid, 'regular', 'request'))
  await reserve('approve', { id: visit.id }, owner)
  await db`update uc.bookings set barber=${luis.uid},preferred=${luis.uid},chair=2,
    starts_at=now()-interval '10 minutes',ends_at=now()+interval '20 minutes',
    blocked_until=now()+interval '20 minutes' where id=${visit.id}`
  await reserve('no-show', { id: visit.id, reason: 'Guest did not arrive' }, owner)
  const row = await saved(visit.id)
  assert.equal(row.state, 'no-show')
  assert.ok(row.no_show_at)
  assert.equal(row.no_show_reason, 'Guest did not arrive')
})
test('three adult chairs plus one kids chair with four qualified barbers', async () => {
  await configure(
    'member',
    { ...p.team.find((m) => m.id === owner.uid), barber: true, skills: ['regular', 'kids'] },
    owner.uid,
  )
  const time = at(4),
    all = await Promise.allSettled(Array.from({ length: 6 }, () => book(body(time))))
  assert.equal(all.filter((r) => r.status === 'fulfilled').length, 3)
  const kid = await book(body(time, '', 'kids'))
  assert.equal((await saved(kid.id)).chair, 4)
  await assert.rejects(book(body(time, '', 'kids')))
  const busy = await db`select distinct barber from uc.bookings where starts_at=${time}`
  assert.equal(busy.length, 4)
  await configure(
    'period',
    { kind: 'leave', staff: owner.uid, starts_at: at(5, 540), ends_at: at(5, 1140) },
    owner.uid,
  )
  await configure(
    'period',
    { kind: 'leave', staff: id('Carlo'), starts_at: at(5, 540), ends_at: at(5, 1140) },
    owner.uid,
  )
  const two = await Promise.allSettled(Array.from({ length: 4 }, () => book(body(at(5)))))
  assert.equal(two.filter((r) => r.status === 'fulfilled').length, 2)
})
test('manual verification, pending balance, duplicate reference, failed and successful moves, cancellation case', async () => {
  const v = await book(body(at(6), marco.uid)),
    data = await paid(v, 'sim 000123')
  const pending = await saved(v.id)
  assert.equal(pending.credit, 0)
  assert.equal(pending.state, 'review')
  await db`update uc.bookings set hold_until=now()-interval '1 hour' where id=${v.id}`
  await assert.rejects(book(body(at(6), marco.uid)))
  await assert.rejects(reserve('verify', { ...data, amount: 100 }, owner))
  await assert.rejects(reserve('verify', { ...data, matched: false }, owner))
  await Promise.all([reserve('verify', data, owner), reserve('verify', data, owner)])
  const verified = await saved(v.id)
  assert.equal(verified.price - verified.credit, 7000)
  const duplicate = await book(body(at(6, 690), marco.uid)),
    claim = await paid(duplicate, 'SIM-000123')
  await assert.rejects(reserve('verify', claim, owner))
  await assert.rejects(reserve('move', { id: v.id, time: at(6, 690), barber: marco.uid }, guest(v)))
  const retained = await saved(v.id)
  assert.equal(retained.credit, 5000)
  assert.equal(new Date(retained.starts_at).toISOString(), at(6))
  await reserve('move', { id: v.id, time: at(7), barber: luis.uid }, guest(v))
  assert.equal((await saved(v.id)).credit, 5000)
  await reserve('cancel', { id: v.id }, guest(v))
  assert.equal((await db`select * from uc.cases where booking=${v.id}`).length, 1)
  await book(body(at(7), luis.uid))
})
test('student and kids pricing, payment expiry and late reconciliation never reclaim a slot', async () => {
  for (const [i, service] of ['student', 'kids'].entries()) {
    const v = await book(body(at(8, 600 + 60 * i), marco.uid, service))
    const data = await paid(v, 'SIM555' + i)
    await reserve('verify', data, owner)
    const r = await saved(v.id)
    assert.equal(r.price - r.credit, 5000)
  }
  const stale = await book(body(at(8, 900), luis.uid))
  const row = await saved(stale.id)
  assert.ok(Math.abs(Date.parse(row.hold_until) - Date.parse(row.created_at) - 600000) < 2000)
  await db`update uc.bookings set hold_until=clock_timestamp()-interval '1 second' where id=${stale.id}`
  const replacement = await book(body(at(8, 900), luis.uid))
  const data = await paid(stale, 'SIMLATE001')
  await assert.rejects(reserve('verify', data, owner))
  assert.equal((await saved(stale.id)).state, 'expired')
  assert.equal((await saved(replacement.id)).state, 'hold')
})
test('settings conflicts roll back, old quotes persist and both exclusions work', async () => {
  const v = await book(body(at(9), marco.uid)),
    row = await saved(v.id)
  await assert.rejects(
    configure('hours', { day: addDay(today, 9), closed: true, opens: 540, closes: 1140 }, owner.uid),
    /conflicts/,
  )
  await assert.rejects(
    configure('chair', { id: row.chair, active: false, kind: 'adult', name: 'Adult 1' }, owner.uid),
  )
  await configure('service', { ...p.services[0], price: 13500, cleanup: 5 }, owner.uid)
  assert.equal((await saved(v.id)).price, 12000)
  await configure('service', { ...p.services[0] }, owner.uid)
  const other = await book(body(at(9, 690), luis.uid))
  for (const [barber, chair] of [
    [marco.uid, 2],
    [luis.uid, row.chair],
  ] as const) {
    await assert.rejects(
      db`update uc.bookings set preferred=null,starts_at=${at(9)},ends_at=${at(9, 630)},blocked_until=${at(9, 630)},barber=${barber},chair=${chair} where id=${other.id}`,
      { code: '23P01' },
    )
  }
  const planNow = await transaction(plan)
  assert.ok(!choose(planNow, p.services[0], Date.parse(at(9)), marco.uid))
})
test('guest links are scoped and replaceable, account history stays private', async () => {
  const person = { uid: randomUUID() },
    stranger = { uid: randomUUID() }
  const v = await book(body(at(10), marco.uid, 'regular', 'request'), person)
  const x = await book(body(at(10, 795), luis.uid, 'regular', 'request'))
  const list = async (who: { uid: string | null; guest?: string }) =>
    ((await reserve('mine', {}, who)) as { visits: { id: string; phone?: string; note?: string }[] })
      .visits
  assert.deepEqual(await list(stranger), [])
  assert.deepEqual(await list({ uid: null, guest: 'invalid' }), [])
  assert.equal((await list(person))[0].id, v.id)
  assert.equal((await list(guest(x)))[0].id, x.id)
  await assert.rejects(reserve('cancel', { id: v.id }, guest(x)))
  await assert.rejects(reserve('link', { id: x.id }, person))
  await reserve('link', { id: x.id }, { ...person, guest: x.token })
  assert.equal((await list(person)).length, 2)
  const replaced = (await reserve(
    'replace',
    { id: x.id, verified: true, key: randomUUID() },
    owner,
  )) as { token: string }
  await assert.rejects(reserve('exchange', { token: x.token }, anon))
  assert.equal((await list(guest(replaced))).length, 1)
  assert.equal((await list(person))[0].phone, undefined)
})
test('barber data minimization, expired lead and owner-only controls', async () => {
  const time = at(11)
  await reserve('walk', { ...body(time, luis.uid), source: 'walk-in' }, luis)
  await reserve('walk', { ...body(time, marco.uid), source: 'phone' }, owner)
  const day = dayOf(time)
  const d = await dashboard('calendar', { day }, luis.uid)
  assert.ok(
    d.visits.length === 1 &&
      d.visits.every((v) => v.barber === luis.uid && !('phone' in v) && !('ending' in v)),
  )
  const foreign = (await dashboard('calendar', { day }, owner.uid)).visits.find(
    (v) => v.barber === marco.uid,
  )!
  for (const action of ['contact', 'notes', 'reference', 'verify', 'approve', 'cancel', 'replace'])
    await assert.rejects(reserve(action, { id: foreign.id }, luis))
  await assert.rejects(reserve('walk', { ...body(at(11, 720), marco.uid), source: 'walk-in' }, luis))
  await assert.rejects(dashboard('requests', {}, luis.uid))
  await assert.rejects(configure('settings', {}, marco.uid))
  await assert.rejects(dashboard('admin', {}, marco.uid))
  await dashboard('requests', {}, marco.uid)
  await db`update uc.periods set starts_at=now()-interval '2 hours',ends_at=now()-interval '1 minute' where kind='lead'`
  await assert.rejects(dashboard('requests', {}, marco.uid))
  await assert.rejects(reserve('verify', { id: foreign.id }, marco))
  const rows =
    await db`select relrowsecurity from pg_class where relnamespace='uc'::regnamespace and relkind='r'`
  assert.ok(rows.length >= 15 && rows.every((x) => x.relrowsecurity))
})
test('late claim can only move with customer consent and still needs verification', async () => {
  const stale = await book(body(at(12, 930), marco.uid))
  await db`update uc.bookings set hold_until=now()-interval '1 second' where id=${stale.id}`
  const slot = await book(body(at(12, 930), marco.uid))
  const data = await paid(stale, 'SIMRECONCILE')
  await reserve('propose', { id: stale.id, time: at(12, 990), barber: luis.uid }, owner)
  assert.equal((await saved(stale.id)).state, 'expired')
  await assert.rejects(reserve('accept', { id: stale.id }, anon))
  await reserve('accept', { id: stale.id }, guest(stale))
  assert.equal((await saved(stale.id)).state, 'review')
  assert.equal((await saved(stale.id)).credit, 0)
  await reserve('verify', data, owner)
  assert.equal((await saved(stale.id)).credit, 5000)
  assert.equal((await saved(slot.id)).state, 'hold')
})
test('owner-only recovery and contact audits, protected checkout and wrong amounts', async () => {
  const v = await book(body(at(12, 660), marco.uid))
  const { code } = await saved(v.id)
  assert.match(code, /^LB-[A-F0-9]{9}$/)
  await assert.rejects(reserve('lookup', { code }, luis))
  assert.equal(((await reserve('lookup', { code }, owner)) as { id: string }).id, v.id)
  const data = await paid(v, 'WRONG1234')
  await assert.rejects(reserve('verify', { ...data, amount: 5000 }, owner))
  await assert.rejects(reserve('release', { id: v.id, reason: '' }, owner))
  assert.equal((await saved(v.id)).state, 'review')
  await reserve('release', { id: v.id, reason: 'No matching payment. Owner follow-up required.' }, owner)
  await reserve('resolve', { id: v.id, reason: 'Recorded manual refund decision.' }, owner)
  await reserve('resolve', { id: v.id, reason: 'Duplicate retry' }, owner)
  const [x] = await db`select * from uc.cases where booking=${v.id}`
  assert.equal(x.resolution, 'Recorded manual refund decision.')
})
test('unattended requests expire, overdue reviews become cases, cutoff and no-show guards apply', async () => {
  const v = await book(body(at(13, 600), marco.uid, 'regular', 'request'))
  const held = await book(body(at(13, 660), marco.uid))
  const payment = await paid(held, 'SIMPAST')
  const confirmed = await book(body(at(13, 780), marco.uid, 'regular', 'request'))
  await reserve('approve', { id: confirmed.id }, owner)
  await assert.rejects(reserve('no-show', { id: confirmed.id }, owner))
  const moveInTest = async (id: string, offset: number) =>
    db`update uc.bookings set starts_at=now()+${offset}*interval '1 minute', ends_at=now()+${offset + 30}*interval '1 minute',blocked_until=now()+${offset + 30}*interval '1 minute',chair=3,barber=${idOfCarlo},preferred=null where id=${id}`
  const idOfCarlo = id('Carlo')
  await moveInTest(v.id, -80)
  await moveInTest(held.id, -40)
  await moveInTest(confirmed.id, 90)
  await transaction(plan)
  assert.equal((await saved(v.id)).state, 'expired')
  await assert.rejects(reserve('verify', payment, owner))
  assert.equal((await saved(held.id)).state, 'expired')
  assert.equal(
    (await db`select * from uc.cases where booking=${held.id} and resolution is null`).length,
    1,
  )
  await assert.rejects(reserve('cancel', { id: confirmed.id }, guest(confirmed)))
  await moveInTest(confirmed.id, -2)
  await reserve('no-show', { id: confirmed.id }, owner)
  assert.equal((await saved(confirmed.id)).state, 'no-show')
})
test('an unprivileged database role cannot bypass the route handlers', async () => {
  await assert.rejects(
    db.begin(async (t) => {
      await t`set local role pg_monitor`
      await t`select * from uc.bookings`
    }),
    { code: '42501' },
  )
  await assert.rejects(
    db.begin(async (t) => {
      await t`set local role pg_monitor`
      await t`update uc.shop set deposits=true`
    }),
    { code: '42501' },
  )
})
test('the application database role has scoped access to the private schema', async () => {
  const runtime = await db.begin(async (t) => {
    await t`set local role urban_runtime`
    const [shop] = await t`select reservations from uc.shop`
    return shop
  })
  assert.equal(typeof runtime.reservations, 'boolean')
  await assert.rejects(
    db.begin(async (t) => {
      await t`set local role urban_runtime`
      await t`update uc.audit set detail='not allowed'`
    }),
    { code: '42501' },
  )
})

test('business edits are owner-only, validated and reject stale saves', async () => {
  const { shop } = await transaction(plan)
  const update = { revision: shop.revision, changes: { name: 'North Studio' } }
  for (const uid of [null, luis.uid, marco.uid]) await assert.rejects(configure('business', update, uid))
  for (const changes of [{ primary: '#ffffff' }, { name: ' ' }, { approved: true }, { logo: 'bad' }])
    await assert.rejects(configure('business', { ...update, changes }, owner.uid))
  await configure('business', update, owner.uid)
  await assert.rejects(configure('business', update, owner.uid), /another window/)
  await assert.rejects(configure('settings', { revision: shop.revision }, owner.uid), /another window/)
  const saved = await transaction(plan)
  assert.equal(saved.shop.profile.name, 'North Studio')
  await configure(
    'business',
    { revision: saved.shop.revision, changes: { name: shop.profile.name } },
    owner.uid,
  )
})

test('owner data tools isolate imported contacts and keep services hidden until staffed', async () => {
  const { portability } = await import('../lib/portability')
  const contact = { phone: '+639000000123', name: 'Alex Sample' }
  const customer = { operation: 'customers', rows: [contact, contact] }
  for (const operation of ['lookup', 'export', 'customers', 'services', 'forget']) {
    await assert.rejects(portability({ ...customer, operation }, luis.uid), /Access denied/)
  }
  assert.deepEqual(await portability(customer, owner.uid), { added: 1, skipped: 1 })
  assert.deepEqual(await portability({ operation: 'lookup', phone: contact.phone }, owner.uid), {
    name: contact.name,
  })
  const service = { ...p.services[0], id: 'beard-trim', name: 'Beard trim', visible: true }
  await portability({ operation: 'services', rows: [service] }, owner.uid)
  await assert.rejects(configure('service', service, owner.uid), /Assign an active barber/)
  const data = await portability({ operation: 'export' }, owner.uid)
  assert.ok('services' in data && data.services?.some((s) => s.id === service.id && !s.visible))
  assert.doesNotMatch(JSON.stringify(data), /merchant_account|guest_digest|password_hash|session_secret/)
  await portability({ operation: 'forget', phone: contact.phone }, owner.uid)
  await assert.rejects(portability({ operation: 'lookup', phone: contact.phone }, owner.uid))
})

test('fresh shop setup shifts schedules, requires price acknowledgement and disables GCash', async () => {
  const { saveBusiness } = await import('../lib/business-settings')
  const { default: postgres } = await import('postgres')
  const empty = await provision(true)
  const sql = postgres(empty.env.DATABASE_URL, { max: 1 })
  try {
    const changes = { zone: 'Asia/Kolkata', currency: 'INR', language: 'fil' }
    const apply = (confirmPrices: boolean) =>
      sql.begin(async (tx) => {
        const t = tx as unknown as import('../lib/db').Tx
        await t`set local search_path=uc,pg_catalog`
        const snapshot = await plan(t)
        const owner = snapshot.team.find((m) => m.owner)!
        await saveBusiness(t, snapshot.shop, { revision: 0, changes, confirmPrices }, owner.id)
      })
    await assert.rejects(apply(false), /reviewed all prices/)
    const [lead] = await sql`select starts_at from uc.periods where kind='lead'`
    await apply(true)
    const [updated] = await sql`select starts_at from uc.periods where kind='lead'`
    assert.deepEqual(updated.starts_at, lead.starts_at)
    const [shop] = await sql`select profile, deposits, revision from uc.shop`
    assert.equal(shop.profile.currency, 'INR')
    assert.equal(shop.profile.zone, changes.zone)
    assert.equal(shop.deposits, false)
    assert.equal(shop.revision, 1)
    const [period] =
      await sql`select to_char(starts_at at time zone 'Asia/Kolkata','HH24:MI') as local_time from uc.periods where kind='break' limit 1`
    assert.equal(period.local_time, '12:00')
    const existing = await transaction(plan)
    await assert.rejects(
      configure(
        'business',
        { revision: existing.shop.revision, changes, confirmPrices: true },
        owner.uid,
      ),
      /first booking/,
    )
  } finally {
    await sql.end()
    await empty.drop()
  }
})

test('independent rate upserts keep one shared limit under concurrency', async () => {
  const { rate } = await import('../lib/db')
  const key = randomUUID()
  const attempts = await Promise.allSettled(Array.from({ length: 10 }, () => rate(db, key, 4, 60)))
  assert.equal(attempts.filter((x) => x.status === 'fulfilled').length, 4)
  for (const result of attempts)
    if (result.status === 'rejected') assert.equal(result.reason.status, 429)
})

test('catalog reads complete during a locked booking transaction without exposing bookings', async () => {
  await transaction(async (t) => {
    await t`set local idle_in_transaction_session_timeout = '5s'`
    const c = await reserve('catalog', {}, anon)
    assert.ok('role' in c && c.role === 'customer')
    assert.ok(!('busy' in c) && !('visits' in c))
  })
})

test('light owner panels skip reports and retain owner permission checks', async () => {
  for (const section of ['team', 'services']) {
    const result = await dashboard('admin', { section }, owner.uid)
    assert.deepEqual(result.visits, [])
    assert.equal(result.paymentSummary, undefined)
    await assert.rejects(dashboard('admin', { section }, luis.uid))
  }
})

test('legacy booking codes remain available only to the owner', async () => {
  const v = await book(body(at(13, 900), marco.uid))
  const code = 'UC-TEST12345'
  await db`update uc.bookings set code=${code} where id=${v.id}`
  await assert.rejects(reserve('lookup', { code }, luis))
  const found = (await reserve('lookup', { code: code.toLowerCase() }, owner)) as { id: string }
  assert.equal(found.id, v.id)
})

test('push reminders isolate accounts, deduplicate concurrent jobs and drop expired devices', async () => {
  const { endpoint, pushPreferences, deliverReminders } = await import('../lib/push')
  const address = 'https://fcm.googleapis.com/fcm/send/fixture'
  assert.equal(endpoint.safeParse('https://example.org/not-a-provider').success, false)
  await assert.rejects(pushPreferences(null, { command: 'status' }))
  const customer = { uid: randomUUID() }
  const visit = await book(body(at(12, 750), marco.uid, 'regular', 'request'), customer)
  const keys = { auth: 'x'.repeat(22), p256dh: 'y'.repeat(87) }
  await db`insert into uc.push_devices(account,endpoint,keys) values(${customer.uid},${address},${db.json(keys)})`
  await pushPreferences(randomUUID(), { command: 'remove', endpoint: address })
  assert.equal(
    (await pushPreferences(customer.uid, { command: 'status', endpoint: address })).enabled,
    true,
  )
  const send = async () => {
    delivered++
  }
  let delivered = 0
  const run = () => deliverReminders(send, at(12, 705))
  await run()
  assert.equal(delivered, 0)
  await reserve('approve', { id: visit.id }, owner)
  await Promise.all([run(), run()])
  assert.equal(delivered, 1)
  await db`delete from uc.push_log`
  await deliverReminders(
    async () => {
      throw { statusCode: 410 }
    },
    at(12, 705),
  )
  assert.equal(
    (await pushPreferences(customer.uid, { command: 'status', endpoint: address })).enabled,
    false,
  )
})

test('owner practice exercises booking writes while paused and rolls all of them back', async () => {
  const { practice } = await import('../lib/setup-preview')
  await assert.rejects(practice({ service: 'regular' }, null), /Access denied/)
  await assert.rejects(practice({ service: 'regular' }, luis.uid), /Access denied/)
  const [{ reservations }] = await db`select reservations from uc.shop`
  try {
    await db`update uc.shop set reservations=false`
    const [{ n }] = await db`select count(*) n from uc.bookings`
    const trial = await practice({ service: 'regular' }, owner.uid)
    assert.ok(trial.proof && trial.time)
    const [check] = await db`select count(*) n from uc.bookings`
    assert.equal(check.n, n)
    const [shop] = await db`select reservations from uc.shop`
    assert.equal(shop.reservations, false)
  } finally {
    await db`update uc.shop set reservations=${reservations}`
  }
})

test('setup checks ownership, protects stale schedules and requires a current practice booking to open', async () => {
  const { launch } = await import('../lib/launch')
  const { practice } = await import('../lib/setup-preview')
  for (const uid of [null, marco.uid, luis.uid, randomUUID()]) {
    await assert.rejects(launch({ open: true, confirmed: true }, uid), /Access denied/)
    for (const action of ['owner-name', 'owner-shifts', 'setup-policy', 'setup-hours'])
      await assert.rejects(configure(action, {}, uid), /Access denied/)
  }
  const before = await transaction(plan)
  const original = before.hours
  const invalid = original.map((h) => ({ ...h, closed: true }))
  await assert.rejects(configure('setup-hours', { hours: invalid, original }, owner.uid), /open day/)
  await assert.rejects(
    configure('setup-hours', { hours: original, original: invalid }, owner.uid),
    /schedule changed/,
  )
  assert.deepEqual((await transaction(plan)).hours, original)
  const { reservations, deposits, approved } = before.shop
  try {
    await db`update uc.shop set reservations=false,deposits=false`
    const open = { open: true, confirmed: true }
    await assert.rejects(launch(open, owner.uid), /practice/)
    const trial = await practice({ service: 'regular' }, owner.uid)
    await db`update uc.shop set revision=revision+1`
    await assert.rejects(launch({ ...open, proof: trial.proof }, owner.uid), /practice/)
    const { proof } = await practice({ service: 'regular' }, owner.uid)
    await assert.rejects(launch({ open: true, proof }, owner.uid), /Confirm/)
    await assert.rejects(launch({ ...open, proof, deposits: true }, owner.uid), /GCash/)
    const results = await Promise.allSettled([
      launch({ ...open, proof }, owner.uid),
      launch({ ...open, proof }, owner.uid),
    ])
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1, JSON.stringify(results))
    const { shop } = await transaction(plan)
    assert.equal(shop.reservations, true)
    assert.equal(shop.deposits, false)
  } finally {
    await db`update uc.shop set reservations=${reservations},deposits=${deposits},approved=${approved}`
  }
})

test('solo owners can copy shop hours once without changing other staff accounts', async () => {
  const solo = randomUUID()
  await db`insert into uc.staff(id,name,owner,barber) values(${solo},'New Owner',true,false)`
  const before = await transaction(plan)
  await configure('owner-name', { previous: 'New Owner', name: 'Shop Owner', id: luis.uid }, solo)
  await assert.rejects(
    configure('owner-name', { previous: 'New Owner', name: 'Stale name' }, solo),
    /another window/,
  )
  await configure('owner-shifts', {}, solo)
  const after = await transaction(plan)
  const member = after.team.find((m) => m.id === solo)!
  assert.equal(member.name, 'Shop Owner')
  assert.ok(member.barber && member.owner)
  assert.deepEqual(member.skills, [...before.services.filter((s) => s.visible).map((s) => s.id)].sort())
  assert.deepEqual(
    after.shifts.filter((s) => s.staff === solo).map((s) => [s.dow, s.starts, s.ends]),
    before.hours.filter((h) => !h.closed).map((h) => [h.dow, h.opens, h.closes]),
  )
  assert.deepEqual(
    after.team.filter((m) => m.id !== solo),
    before.team.filter((m) => m.id !== solo),
  )
  await assert.rejects(configure('owner-shifts', {}, solo), /already exist/)
})

test('setup policies preserve booking switches and reject stale or invalid deadlines', async () => {
  const { shop } = await transaction(plan)
  const body = {
    ...shop,
    cancellation: 'Call the shop.',
    reservations: !shop.reservations,
    deposits: !shop.deposits,
  }
  await assert.rejects(configure('setup-policy', { ...body, days: 0 }, owner.uid))
  await configure('setup-policy', body, owner.uid)
  const { shop: saved } = await transaction(plan)
  assert.equal(saved.reservations, shop.reservations)
  assert.equal(saved.deposits, shop.deposits)
  assert.equal(saved.profile.cancellation, body.cancellation)
  await assert.rejects(configure('setup-policy', body, owner.uid), /settings changed/)
})
