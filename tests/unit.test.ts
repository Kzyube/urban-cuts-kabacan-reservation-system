import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  calendar,
  googleCalendar,
  dateLabel,
  dayOf,
  midnight,
  minute,
  normalizePhone,
  type Plan,
  type Service,
  type Visit,
} from '../lib/model'
import { availability, choose, covered, inWindow, nextAvailable, overlaps, slots } from '../lib/schedule'
import { paymentProgress, reviewTiming } from '../lib/payment'
import { depositReceipt } from '../lib/receipt-pdf'
import { PDFDocument } from 'pdf-lib'
import { barberWorkload, dailyOperations, lateMinutes } from '../lib/staff-ops'
const day = '2027-01-09',
  base = midnight(day),
  at = (m: number) => base + m * minute,
  iso = (m: number) => new Date(at(m)).toISOString()
const cut = { id: 'regular', duration: 30, cleanup: 0, chair: 'adult' } as Service
test('closed days offer three live starts within the booking window', () => {
  const p = fixture()
  p.hours.push({ dow: 0, closed: false, opens: 540, closes: 700 })
  p.shifts.push({ ...p.shifts[0], dow: 0 })
  p.hours[0].closed = true
  const result = availability(p, cut, day, 'b')
  assert.deepEqual(result.times, [])
  assert.deepEqual(result.suggestions, [iso(1980), iso(1995), iso(2010)])
  p.shop.days = 1
  assert.deepEqual(availability(p, cut, day, 'b').suggestions, [])
})
test('late arrivals use a five minute grace period and stop at check-in', () => {
  assert.equal(lateMinutes(iso(600), 'scheduled', at(604)), 0)
  assert.equal(lateMinutes(iso(600), 'scheduled', at(605)), 5)
  assert.equal(lateMinutes(iso(600), 'checked-in', at(620)), 0)
  assert.equal(lateMinutes('', 'scheduled', at(620)), 0)
})
test('barber workload subtracts overlapping breaks once', () => {
  const p = fixture()
  p.team[0].name = 'Barber'
  p.periods = [
    { id: '1', staff: 'b', chair: 0, kind: 'break', starts_at: iso(600), ends_at: iso(660) },
    { id: '2', staff: 'b', chair: 0, kind: 'leave', starts_at: iso(630), ends_at: iso(690) },
  ]
  p.busy = [{ barber: 'b', starts_at: iso(720), duration: 30, cleanup: 0 } as Visit]
  assert.deepEqual(barberWorkload(p, day), [{ id: 'b', name: 'Barber', capacity: 510, reserved: 30 }])
})
test('daily operations excludes unfinished visits from value and untimed visits from averages', () => {
  const visits = [
    {
      state: 'confirmed',
      attendance: 'completed',
      price: 12000,
      service_started_at: iso(600),
      completed_at: iso(630),
    },
    { state: 'confirmed', attendance: 'completed', price: 10000 },
    { state: 'confirmed', attendance: 'scheduled', price: 9000 },
    { state: 'cancelled', price: 12000 },
    { state: 'no-show', price: 12000 },
  ] as Visit[]
  assert.deepEqual(dailyOperations(visits), {
    completed: 2,
    cancelled: 1,
    noShows: 1,
    serviceValue: 22000,
    averageMinutes: 30,
    timedVisits: 1,
  })
})
test('payment progress reflects recorded and follow-up states', () => {
  const v = { state: 'hold', claim: '', credit: 0, problem: '', hold_until: iso(600) }
  assert.equal(paymentProgress(v)?.current, 'submit')
  assert.equal(paymentProgress({ ...v, state: 'review', claim: 'checking' })?.current, 'review')
  assert.equal(paymentProgress({ ...v, state: 'confirmed', credit: 5000 })?.current, 'verified')
  assert.equal(paymentProgress({ ...v, claim: 'exception' })?.current, 'followup')
  assert.equal(paymentProgress({ ...v, state: 'expired' })?.current, 'ended')
})
test('review timing handles target boundaries and missing submissions', () => {
  assert.deepEqual(reviewTiming(iso(600), at(609), 10), { elapsed: 9, remaining: 1, overdue: false })
  assert.deepEqual(reviewTiming(iso(600), at(610), 10), { elapsed: 10, remaining: 0, overdue: true })
  assert.equal(reviewTiming('', at(610), 10), null)
})
test('deposit acknowledgment produces a PDF only for recorded deposits', async () => {
  const visit = {
    code: 'LB-TEST12345',
    title: 'Regular haircut',
    starts_at: iso(600),
    verified_at: iso(550),
    price: 12000,
    credit: 5000,
  } as Visit
  const pdf = await PDFDocument.load(await depositReceipt(visit))
  assert.equal(pdf.getPageCount(), 1)
  assert.equal(pdf.getTitle(), 'LibreBarber deposit acknowledgment LB-TEST12345')
  await assert.rejects(depositReceipt({ ...visit, credit: 0 }))
})
function fixture() {
  return {
    now: at(480),
    shop: {
      grid: 15,
      lead: 30,
      days: 14,
      hold: 10,
      review: 15,
      deposits: true,
      qr: 'x',
      merchant: 'm',
      merchant_account: 'm',
      policy: 'p',
    },
    hours: [{ dow: 6, opens: 540, closes: 1140 }],
    overrides: [],
    team: [{ id: 'b', active: true, barber: true, skills: ['regular'] }],
    chairs: [{ id: 1, active: true, kind: 'adult' }],
    periods: [],
    shifts: [{ staff: 'b', dow: 6, starts: 540, ends: 1140 }],
    busy: [],
  } as unknown as Plan
}
test('Philippine time, mobile normalization and advance window', () => {
  assert.equal(dayOf('2027-01-08T16:00:00Z'), day)
  assert.equal(normalizePhone('09 12-345-6789'), '+639123456789')
  assert.equal(normalizePhone('+63912 345 6789'), '+639123456789')
  for (const bad of ['9123456789', '09000', '+638123456789', '+6309123456789'])
    assert.equal(normalizePhone(bad), '')
  const p = fixture()
  assert.ok(inWindow(p, at(510)))
  assert.ok(!inWindow(p, at(509)))
  assert.ok(!inWindow(p, at(14 * 1440)))
})
test('half-open bounds, 1:30 walk-in before 2 PM and closing cleanup', () => {
  const p = fixture()
  p.busy.push({
    barber: 'b',
    chair: 1,
    starts_at: iso(840),
    blocked_until: iso(870),
    id: 'busy',
  } as Visit)
  assert.equal(overlaps(0, 30, 30, 60), false)
  assert.ok(choose(p, cut, at(810), null))
  assert.ok(!choose(p, { ...cut, cleanup: 5 }, at(810), null))
  assert.equal(slots(p, cut, day, null).at(-1), iso(1110))
  assert.equal(slots(p, { ...cut, cleanup: 5 }, day, null).at(-1), iso(1095))
  p.now = at(811)
  assert.equal(slots(p, cut, day, null, true)[0], iso(870))
})
test('closures, breaks, chair state, skills and coverage through review', () => {
  const p = fixture()
  p.overrides = [{ day, dow: 6, closed: true, opens: 0, closes: 0 }]
  assert.deepEqual(slots(p, cut, day, null), [])
  p.overrides = []
  p.periods = [{ staff: 'b', chair: 0, id: 'x', kind: 'break', starts_at: iso(600), ends_at: iso(660) }]
  assert.ok(!choose(p, cut, at(585), null))
  p.chairs[0].active = false
  assert.equal(slots(p, cut, day, null).length, 0)
  p.periods = [{ staff: 'b', chair: 0, id: 'x', kind: 'lead', starts_at: iso(400), ends_at: iso(504) }]
  assert.equal(covered(p), false)
  p.periods[0].ends_at = iso(505)
  assert.equal(covered(p), true)
  p.chairs[0].active = true
  p.team[0].skills = []
  assert.equal(slots(p, cut, day, null).length, 0)
})
test('calendar exports only the appointment', () => {
  const text = calendar({
    id: 'booking',
    starts_at: iso(840),
    ends_at: iso(870),
    name: 'Private',
    phone: '09000000000',
    guest_digest: 'token',
    claim: 'SECRET',
  } as Visit)
  assert.match(text, /DTSTART:20270109T060000Z/)
  assert.doesNotMatch(text, /Private|SECRET|token|09000/)
})
test('barber preview finds the first available grid time', () => {
  const p = fixture()
  assert.equal(nextAvailable(p, cut, 'b'), iso(540))
  p.busy.push({
    barber: 'b',
    chair: 1,
    starts_at: iso(540),
    blocked_until: iso(570),
    id: 'busy',
  } as Visit)
  assert.equal(nextAvailable(p, cut, 'b'), iso(570))
  assert.equal(nextAvailable(p, cut, 'missing'), null)
})

test('shop dates and slots use the configured offset, including half-hour zones', () => {
  assert.equal(dayOf('2027-01-08T16:00:00Z', 'Asia/Kolkata'), '2027-01-08')
  assert.equal(new Date(midnight(day, 'Asia/Kolkata')).toISOString(), '2027-01-08T18:30:00.000Z')
  const plan = fixture()
  plan.shop.profile = { ...plan.shop.profile, zone: 'UTC' }
  assert.equal(slots(plan, cut, day, 'b')[0], day + 'T09:00:00.000Z')
})

test('branded calendar files escape punctuation and keep customer data private', async () => {
  const { profile } = await import('../lib/business')
  const shop = profile({ name: 'Cuts, Inc.', inclusion: 'Wash; dry' })
  const event = calendar({ id: 'visit', starts_at: iso(600), ends_at: iso(630) } as Visit, shop)
  assert.ok(event.includes('SUMMARY:Haircut at Cuts\\, Inc.'))
  assert.ok(event.includes('DESCRIPTION:Wash\\; dry'))
  assert.ok(!event.includes('LibreBarber'))
})

test('calendar days stay local while instants convert to shop time', () => {
  assert.equal(dateLabel('2026-12-25', false, 'America/Phoenix'), 'Friday, December 25, 2026')
  assert.equal(dateLabel('2026-12-25T00:00:00Z', true, 'America/Phoenix'), 'Thu, Dec 24')
})

test('preview and booking restart a 25 minute interval every shop day', () => {
  const p = fixture()
  p.shop.grid = 25
  p.now -= 86400000
  assert.equal(slots(p, cut, day, 'b')[0], iso(550))
  assert.equal(nextAvailable(p, cut, 'b'), iso(550))
  assert.equal(inWindow(p, at(560)), false)
})

test('calendar imports keep legacy appointment IDs and use LibreBarber for new visits', () => {
  const v = { id: 'visit', starts_at: iso(600), ends_at: iso(630) } as Visit
  assert.match(calendar({ ...v, code: 'LB-123456789' }), /UID:visit@librebarber/)
  assert.match(calendar({ ...v, code: 'UC-123456789' }), /UID:visit@urban-cuts/)
})
test('calendar exports use UTC and omit private visit details', () => {
  const v = {
    starts_at: iso(600),
    ends_at: iso(630),
    name: 'Private customer',
    code: 'LB-PRIVATE',
  } as Visit
  const url = new URL(googleCalendar(v, 'A & B', 'Main, West'))
  assert.equal(url.searchParams.get('dates'), '20270109T020000Z/20270109T023000Z')
  assert.equal(url.searchParams.get('text'), 'Haircut at A & B')
  assert.doesNotMatch(url.href, /PRIVATE|customer/)
  assert.ok(calendar(v, undefined, 'Main, West').includes('LOCATION:Main\\, West'))
})
