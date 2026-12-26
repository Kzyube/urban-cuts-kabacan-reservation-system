import { z } from 'zod'
import {
  audit,
  catalogSnapshot,
  check,
  daySchema,
  digest,
  instant,
  invalid,
  one,
  plan,
  Problem,
  rate,
  secret,
  string,
  transaction,
  uuid,
  visitQuery,
  type Input,
  type Tx,
} from './db'
import { paymentChoices } from './business'
import {
  addDay,
  dayOf,
  midnight,
  minute,
  normalizePhone,
  type Visit,
  type Plan,
  type Service,
} from './model'
import {
  availability,
  choose,
  covered,
  hoursFor,
  inWindow,
  nextAvailable,
  quote,
  role,
} from './schedule'
import { issueTypes } from './payment'
export type Identity = { uid: string | null; guest?: string; ip?: string }
export function canManage(v: Visit, who: Identity, now: number) {
  return Boolean(
    (who.uid && who.uid === v.customer) ||
    (who.guest &&
      v.guest_digest &&
      digest(who.guest) === v.guest_digest &&
      Date.parse(v.guest_expires) > now),
  )
}
export function present(v: Visit, scope: 'customer' | 'lead' | 'barber') {
  const data = {
    id: v.id,
    code: v.code,
    linked: Boolean(v.customer),
    name: v.name,
    service: v.service,
    title: v.title,
    price: v.price,
    deposit: v.deposit,
    duration: v.duration,
    cleanup: v.cleanup,
    kind: v.kind,
    preferred: v.preferred,
    barber: v.barber,
    chair: v.chair,
    starts_at: v.starts_at,
    ends_at: v.ends_at,
    blocked_until: v.blocked_until,
    state: v.state,
    attendance: v.attendance,
    checked_in_at: v.checked_in_at,
    service_started_at: v.service_started_at,
    completed_at: v.completed_at,
    assigned: v.assigned,
    preference: v.preference,
  }
  if (scope === 'barber')
    return {
      ...data,
      source: v.source,
      note: v.note,
      no_show_at: v.no_show_at,
      no_show_reason: v.no_show_reason,
    }
  const common = {
    ...data,
    balance_method: v.balance_method,
    change_cutoff: v.change_cutoff,
    reason: v.reason,
    credit: v.credit,
    verified_at: v.verified_at,
    refund_status: v.refund_status,
    refund_amount: v.refund_amount,
    refund_updated_at: v.refund_updated_at,
    claim: v.claim,
    submitted_at: v.submitted_at,
    proposed_at: v.proposed_at,
    proposed_barber: v.proposed_barber,
    proposal: v.proposal,
    hold_until: v.hold_until,
  }
  if (scope === 'customer')
    return {
      ...common,

      merchant: v.state === 'hold' ? v.merchant : '',
      policy: v.policy,
      problem: !!v.problem && !v.resolution ? 'Payment follow-up open' : '',
    }
  return {
    ...common,
    source: v.source,
    no_show_at: v.no_show_at,
    no_show_reason: v.no_show_reason,
    note: v.note,
    issue: v.issue,
    case_category: v.case_category,
    ending: v.ending,
    contacted_at: v.contacted_at,
    problem: v.problem,
    resolution: v.resolution,
    created_at: v.created_at,
  }
}
export function publicInfo(p: Plan) {
  const {
    address,
    facebook,
    directions,
    grid,
    lead,
    days,
    hold,
    review,
    cutoff,
    policy,
    reservations,
    demo,
  } = p.shop
  return {
    shop: {
      profile: p.shop.profile,
      revision: p.shop.revision,
      deposits: p.shop.deposits,
      address,
      facebook,
      directions,
      grid,
      lead,
      days,
      hold,
      review,
      cutoff,
      policy,
      reservations,
      demo,
    },
    hours: p.hours,
    services: p.services.filter((s) => s.visible),
    team: p.team
      .filter((m) => m.active && m.barber)
      .map(({ id, name, skills }) => ({ id, name, skills })),
    gcash: covered(p),
    today: dayOf(p.now, p.shop.profile?.zone),
    now: p.now,
  }
}
const iso = (n: number) => new Date(n).toISOString()
const reference = z
  .string()
  .trim()
  .toUpperCase()
  .transform((x) => x.replace(/[ -]/g, ''))
  .pipe(z.string().regex(/^[A-Z0-9]{4,40}$/))
const barberId = (b: unknown) => (b ? uuid.parse(b) : null)
const remindersEnabled = () =>
  process.env.APP_MODE === 'demo' ||
  (process.env.APP_MODE === 'production' &&
    process.env.REMINDERS_ENABLED === 'true' &&
    Boolean(process.env.RESEND_API_KEY && process.env.REMINDER_FROM))
function findService(p: Plan, id: unknown) {
  const s = p.services.find((s) => s.id === id && s.visible)
  check(s, 'This haircut is unavailable. Choose another.', 409)
  return s
}
function allocate(
  p: Plan,
  s: Service,
  start: number,
  pref: string | null,
  skip?: string,
  skipOffer?: string,
) {
  const assignment = choose(p, s, start, pref, skip, undefined, skipOffer)
  check(assignment, 'That time is no longer free. Choose a different time or barber.', 409)
  return assignment
}
function timing(s: Service, start: number) {
  return {
    starts_at: iso(start),
    ends_at: iso(start + s.duration * minute),
    blocked_until: iso(start + (s.duration + s.cleanup) * minute),
  }
}
export async function create(t: Tx, p: Plan, b: Input, who: Identity, walk: boolean) {
  const reminderEmail =
    !walk && b.reminderEmail ? z.email().max(254).parse(b.reminderEmail).toLowerCase() : ''
  check(!reminderEmail || remindersEnabled(), 'Email reminders are unavailable.', 409)
  const key = uuid.parse(b.key),
    mode = walk ? 'walk' : z.enum(['hold', 'request']).parse(b.mode)
  const token = secret('visit:' + key)
  const fingerprint = digest(
    JSON.stringify([
      key,
      who.uid,
      mode,
      b.service,
      b.barber,
      b.time,
      b.name,
      b.phone,
      b.offer,
      ...(b.method ? [b.method] : []),
      ...(reminderEmail ? [reminderEmail] : []),
    ]),
  )
  const [previous] = await t`select id,guest_digest from bookings where request_key=${digest(key)}`
  if (previous) {
    check(
      previous.guest_digest === digest(token + fingerprint),
      'This request has changed. Please start again.',
      409,
    )
    return { id: previous.id, token: token + fingerprint }
  }
  check(
    (b.currency ?? 'PHP') === p.shop.profile.currency &&
      (b.zone ?? 'Asia/Manila') === p.shop.profile.zone,
    'Shop settings changed. Reload to review prices and times.',
    409,
  )
  check(walk || p.shop.reservations, 'Online reservations are paused.', 409)
  const start = Date.parse(instant.parse(b.time)),
    s = findService(p, b.service),
    pref = barberId(b.barber)
  let offerEntry: string | null = null,
    offerId: string | null = null
  if (b.offer) {
    check(who.uid, 'Sign in again to use this waitlist offer.', 403)
    offerId = uuid.parse(b.offer)
    const [offer] = await t`select w.id as entry from waitlist_alerts a join waitlist w on w.id=a.entry
      where a.id=${offerId} and w.customer=${who.uid} and a.starts_at=${iso(start)} and a.barber=${pref}
        and a.expires_at>${iso(p.now)} and w.service=${s.id} and (w.barber is null or w.barber=${pref})
      for update of a`
    check(offer, 'This waitlist offer has expired or is no longer available.', 409)
    offerEntry = offer.entry
  }
  check(inWindow(p, start, walk), 'This time is outside the booking window. Choose a new time.', 409)
  if (!walk)
    check(
      b.price === s.price &&
        b.duration === s.duration &&
        b.deposit === s.deposit &&
        b.cleanup === s.cleanup,
      'The service details changed. Refresh and review the new price and duration.',
      409,
    )
  const assignment = allocate(p, s, start, pref, undefined, offerId || undefined)
  const name = string.max(80).parse(b.name),
    phone = normalizePhone(
      z
        .string()
        .max(32)
        .parse(b.phone ?? ''),
    )
  invalid(
    phone || (walk && !b.phone),
    'Enter a mobile number with country code or a Philippine 09 number.',
  )
  if (!walk) await rate(t, 'book:' + phone, 6, 1800)
  const hold = mode === 'hold'
  if (hold)
    check(
      s.deposit > 0 && covered(p) && start > p.now + p.shop.hold * minute,
      'GCash review is unavailable. You can request without a deposit.',
      409,
    )
  if (who.uid && !walk)
    await t`insert into customers(id,name,phone) values(${who.uid},${name},${phone}) on conflict(id) do nothing`
  const methods = paymentChoices(p.shop.profile.payment)
  const method = b.method === undefined ? methods[0] : string.parse(b.method)
  check(
    methods.includes(method) && (b.revision === undefined || b.revision === p.shop.revision),
    'Shop policies changed. Refresh to review the new terms.',
    409,
  )
  const row = {
    balance_method: walk ? '' : method,
    change_cutoff: p.shop.cutoff,
    ...timing(s, start),
    name,
    phone,
    service: s.id,
    title: s.name,
    price: s.price,
    duration: s.duration,
    cleanup: s.cleanup,
    deposit: s.deposit,
    kind: s.chair,
    preferred: pref,
    barber: mode === 'request' ? null : assignment.barber,
    chair: mode === 'request' ? null : assignment.chair,
    state: walk ? 'confirmed' : mode,
    attendance:
      walk &&
      b.source === 'walk-in' &&
      b.arrived === true &&
      dayOf(start, p.shop.profile?.zone) === dayOf(p.now, p.shop.profile?.zone)
        ? 'checked-in'
        : 'scheduled',
    checked_in_at:
      walk &&
      b.source === 'walk-in' &&
      b.arrived === true &&
      dayOf(start, p.shop.profile?.zone) === dayOf(p.now, p.shop.profile?.zone)
        ? iso(p.now)
        : null,
    source: walk ? z.enum(['walk-in', 'phone', 'facebook']).parse(b.source) : 'website',
    customer: walk ? null : who.uid,
    request_key: digest(key),
    guest_digest: digest(token + fingerprint),
    guest_expires: iso(start + 90 * 86400000),
    hold_until: hold ? iso(p.now + p.shop.hold * minute) : null,
    merchant: hold ? p.shop.merchant : null,
    merchant_account: hold ? p.shop.merchant_account : null,
    qr: hold ? p.shop.qr : null,
    policy: [p.shop.policy, p.shop.profile.cancellation].filter(Boolean).join(' '),
  }
  const [{ id }] = await t`insert into bookings ${t(row)} returning id`
  if (offerEntry) {
    await t`delete from waitlist_alerts where id=${uuid.parse(b.offer)}`
    await t`delete from waitlist where id=${offerEntry} and customer=${who.uid}`
  }
  if (reminderEmail) await t`insert into booking_reminders(booking,email) values(${id},${reminderEmail})`
  await audit(t, who.uid, mode, id)
  return { id, token: walk ? undefined : token + fingerprint }
}
async function openCase(
  t: Tx,
  v: Visit,
  reason: string,
  category: (typeof issueTypes)[number] = 'other',
) {
  const refund = v.credit > 0 ? 'pending' : null
  await t`insert into cases(booking,reason,category,refund_status,refund_updated_at)
    values(${v.id},${reason},${category},${refund},case when ${refund}::text is not null then clock_timestamp() end)
    on conflict(booking) do update set reason=excluded.reason,resolution=null,resolved_at=null,recorded_by=null,
      category=excluded.category,refund_status=excluded.refund_status,refund_amount=null,refund_updated_at=excluded.refund_updated_at`
}
async function queueBookingUpdate(t: Tx, v: Visit, kind: 'rescheduled' | 'cancelled', next?: string) {
  const [contact] = await t`select email from booking_reminders where booking=${v.id}`
  if (!contact) return
  await t`insert into booking_updates(booking,kind,previous_at,next_at)
    values(${v.id},${kind},${v.starts_at},${kind === 'rescheduled' ? (next ?? null) : null})`
}
async function offerNextWaitlist(t: Tx, p: Plan, start: number, skip?: string) {
  if (!inWindow(p, start)) return false
  const [active] =
    await t`select id from waitlist_alerts where starts_at=${iso(start)} and expires_at>${iso(p.now)} limit 1`
  if (active) return false
  const entries =
    await t`select id,service,barber from waitlist where day=${dayOf(start, p.shop.profile?.zone)} order by created_at,id`
  for (const entry of entries) {
    const [offered] =
      await t`select id from waitlist_alerts where entry=${entry.id} and starts_at=${iso(start)} limit 1`
    if (offered) continue
    const service = p.services.find((s) => s.id === entry.service && s.visible)
    const assignment = service ? choose(p, service, start, entry.barber, skip) : undefined
    if (service && assignment) {
      const blockedUntil = iso(start + (service.duration + service.cleanup) * minute)
      const [offer] =
        await t`insert into waitlist_alerts(entry,starts_at,expires_at,barber,chair,blocked_until)
        values(${entry.id},${iso(start)},clock_timestamp()+interval '30 minutes',${assignment.barber},${assignment.chair},${blockedUntil})
        on conflict do nothing returning id`
      if (!offer) continue
      p.waitlistHolds ??= []
      p.waitlistHolds.push({
        id: offer.id,
        barber: assignment.barber,
        chair: assignment.chair,
        starts_at: iso(start),
        blocked_until: blockedUntil,
      })
      return true
    }
  }
  return false
}
export async function promoteExpiredWaitlists() {
  return transaction(async (t) => {
    const p = await plan(t)
    const expired = await t`select distinct starts_at from waitlist_alerts
      where expires_at<=${iso(p.now)} and starts_at>${iso(p.now)}`
    let promoted = 0
    for (const offer of expired)
      if (await offerNextWaitlist(t, p, Date.parse(offer.starts_at))) promoted++
    return { promoted }
  })
}
async function claim(t: Tx, p: Plan, v: Visit, b: Input, who: Identity) {
  const ref = reference.parse(b.reference)
  const [prior] = await t`select reference from claims where booking=${v.id}`
  if (prior) {
    check(prior.reference === ref, 'A reference was already submitted. Contact the shop for help.', 409)
    return
  }
  check(
    v.merchant_account && ['hold', 'expired', 'cancelled'].includes(v.state),
    'This visit has no GCash checkout.',
    409,
  )
  await rate(t, 'claims:' + v.phone, 6, 1800)
  const duplicate =
    (
      await t`select 1 from claims c join bookings b on b.id=c.booking where b.merchant_account=${v.merchant_account} and c.reference=${ref} and c.status!='released' limit 1`
    ).length > 0
  const timely = v.state === 'hold' && Date.parse(v.hold_until) > p.now
  const issue = !timely ? 'Late payment report' : duplicate ? 'Possible duplicate reference' : ''
  await t`insert into claims(booking,reference,status,issue) values(${v.id},${ref},${issue ? 'exception' : 'checking'},${issue})`
  if (timely) await t`update bookings set state='review' where id=${v.id}`
  if (issue) await openCase(t, v, issue, !timely ? 'late' : 'duplicate')
  if (p.shop.demo && !duplicate && !ref.startsWith('MISS'))
    await t`insert into simulated_transactions values('simulation',${ref},${ref.startsWith('WRONG') ? 100 : v.deposit},clock_timestamp()) on conflict do nothing`
  await audit(t, who.uid, 'payment reported', v.id, issue)
}
async function verify(t: Tx, p: Plan, v: Visit, b: Input, uid: string) {
  if (v.credit) return
  const ref = reference.parse(b.reference),
    amount = z.number().int().positive().parse(b.amount),
    received = Date.parse(instant.parse(b.received))
  const [c] = await t`select * from claims where booking=${v.id}`
  check(
    v.state === 'review' && p.now < Date.parse(v.starts_at) && c,
    'This case needs reconciliation. No slot was taken.',
    409,
  )
  invalid(
    b.matched === true &&
      c.reference === ref &&
      amount === v.deposit &&
      received <= p.now &&
      received >= Date.parse(v.created_at) - minute,
    'Check the successful transaction, amount, reference and time.',
  )
  if (p.shop.demo) {
    const [sim] =
      await t`select * from simulated_transactions where reference=${ref} and merchant_account='simulation'`
    invalid(
      sim && sim.amount === amount && Math.abs(Date.parse(sim.received_at) - received) < minute,
      'No matching successful simulated transaction. Flag this case.',
    )
  }
  const inserted =
    await t`insert into payments values(${v.id},${v.merchant_account},${ref},${amount},${iso(received)},${uid},clock_timestamp()) on conflict do nothing returning booking`
  check(inserted.length, 'Transaction already credited. Flag the duplicate for reconciliation.', 409)
  await t`update claims set status='verified',decision_by=${uid},decided_at=clock_timestamp() where booking=${v.id}`
  await t`update bookings set state='confirmed' where id=${v.id}`
  await t`update cases set resolution='Verified',recorded_by=${uid},resolved_at=clock_timestamp() where booking=${v.id}`
  await audit(t, uid, 'deposit verified', v.id)
}
export async function reserve(action: string, b: Input, who: Identity) {
  if (action === 'catalog') {
    return catalogSnapshot(async (t, p) => {
      const { uid } = who
      const [profile] = uid ? await t`select name,phone,preference from customers where id=${uid}` : []
      return {
        ...publicInfo(p),
        role: role(p, uid),
        user: !!uid,
        uid,
        profile,
        reminders: remindersEnabled(),
      }
    })
  }
  return transaction(async (t) => {
    const p = await plan(t),
      { uid } = who,
      r = role(p, uid),
      lead = r === 'owner' || r === 'lead',
      staff = lead || r === 'barber'
    if (action === 'barberpreview') {
      const service = findService(p, b.service)
      return {
        previews: p.team
          .filter((m) => m.active && m.barber && m.skills.includes(service.id))
          .map((m) => ({ id: m.id, next: nextAvailable(p, service, m.id) })),
      }
    }
    if (action === 'waitlist') {
      check(uid, 'Sign in to view your waitlist.')
      const expired =
        await t`select distinct starts_at from waitlist_alerts where expires_at<=${iso(p.now)} and starts_at>${iso(p.now)}`
      for (const item of expired) await offerNextWaitlist(t, p, Date.parse(item.starts_at))
      return {
        entries: (
          await t<
            { id: string; day: string; service: string; title: string; barber: string | null }[]
          >`select w.id,w.day,w.service,s.name as title,b.name as barber from waitlist w join services s on s.id=w.service left join staff b on b.id=w.barber where w.customer=${uid} and w.day>=${dayOf(p.now, p.shop.profile?.zone)} order by w.day,w.created_at`
        ).map((entry) => ({
          ...entry,
          closed: hoursFor(p, entry.day)?.closed ?? true,
        })),
        alerts:
          await t`select a.id,a.starts_at,a.expires_at,w.service,a.barber,s.name as title from waitlist_alerts a join waitlist w on w.id=a.entry join services s on s.id=w.service where w.customer=${uid} and a.starts_at>${new Date(p.now).toISOString()} and a.expires_at>${new Date(p.now).toISOString()} order by a.starts_at`,
      }
    }
    if (action === 'waitdismiss') {
      check(uid, 'Sign in to manage your waitlist.')
      const [offer] =
        await t`select a.id,a.starts_at from waitlist_alerts a join waitlist w on w.id=a.entry where a.id=${uuid.parse(b.id)} and w.customer=${uid} for update of a`
      check(offer, 'This waitlist offer is no longer available.', 404)
      await t`update waitlist_alerts set expires_at=${iso(p.now)} where id=${uuid.parse(b.id)}`
      p.waitlistHolds = (p.waitlistHolds || []).filter((hold) => hold.id !== offer.id)
      await offerNextWaitlist(t, p, Date.parse(offer.starts_at))
      return {}
    }
    if (action === 'waitjoin') {
      check(uid, 'Sign in to join the waitlist.')
      check(p.shop.reservations, 'Online reservations are paused.', 409)
      const day = daySchema.parse(b.day),
        service = findService(p, b.service),
        barber = barberId(b.barber)
      check(
        day >= dayOf(p.now, p.shop.profile?.zone) &&
          day < addDay(dayOf(p.now, p.shop.profile?.zone), p.shop.days),
        'Choose a date in the booking window.',
        409,
      )
      check(
        !barber ||
          p.team.some((m) => m.id === barber && m.active && m.barber && m.skills.includes(service.id)),
        'Choose an available barber.',
        409,
      )
      const email = b.email ? z.email().max(254).parse(b.email).toLowerCase() : ''
      await t`insert into customers(id) values(${uid}) on conflict do nothing`
      await t`insert into waitlist(customer,service,barber,day,email) values(${uid},${service.id},${barber},${day},${email})
        on conflict(customer,service,day) do update set email=case when excluded.email='' then waitlist.email else excluded.email end`
      return {}
    }
    if (action === 'waitleave') {
      check(uid, 'Sign in to manage your waitlist.')
      const offered =
        await t`select a.id,a.starts_at from waitlist_alerts a join waitlist w on w.id=a.entry where w.id=${uuid.parse(b.id)} and w.customer=${uid} and a.expires_at>${iso(p.now)}`
      await t`delete from waitlist where id=${uuid.parse(b.id)} and customer=${uid}`
      for (const item of offered) {
        p.waitlistHolds = (p.waitlistHolds || []).filter((hold) => hold.id !== item.id)
        await offerNextWaitlist(t, p, Date.parse(item.starts_at))
      }
      return {}
    }
    if (action === 'exchange') {
      const token = string.parse(b.token)
      const [v] =
        await t`select id from bookings where guest_digest=${digest(token)} and guest_expires>clock_timestamp()`
      check(v, 'This link is invalid or has expired.', 403)
      return { id: v.id, token }
    }
    if (action === 'lookup') {
      check(r === 'owner')
      const code = z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^(?:LB|UC)-[A-Z0-9]{9}$/)
        .parse(b.code)
      const [visit] = await t<Visit[]>`${visitQuery(t)} where b.code=${code}`
      check(visit, 'No visit found for this booking reference.', 404)
      await audit(t, uid, 'Owner recovery lookup', visit.id)
      return present(visit, 'lead')
    }
    if (action === 'mine') {
      const rows = await t<
        Visit[]
      >`${visitQuery(t)} where (b.customer=${uid} or b.guest_digest=${digest(who.guest || '')} and b.guest_expires>now()) order by starts_at desc`
      const guest = rows.find(
        (v) => who.guest && v.guest_digest === digest(who.guest) && Date.parse(v.guest_expires) > p.now,
      )
      return {
        visits: rows.map((v) => present(v, 'customer')),
        now: p.now,
        guestId: guest?.id,
        privateToken: guest ? who.guest : undefined,
      }
    }
    if (action === 'slots') {
      const walk = b.walk === true
      if (walk) check(staff)
      const v = b.id ? await one(t, b.id) : null
      if (v) check(lead || canManage(v, who, p.now))
      const offerId = b.offer ? uuid.parse(b.offer) : undefined
      if (offerId) {
        check(uid, 'Sign in to use this waitlist offer.')
        const [offer] = await t`select a.id from waitlist_alerts a join waitlist w on w.id=a.entry
          where a.id=${offerId} and w.customer=${uid} and a.expires_at>${iso(p.now)}`
        check(offer, 'This waitlist offer has expired or is no longer available.', 409)
      }
      const pref = walk && r === 'barber' ? uid : barberId(b.barber),
        day = daySchema.parse(b.day)
      return {
        ...availability(p, v ? quote(v) : findService(p, b.service), day, pref, walk, v?.id, offerId),
        day,
        now: p.now,
        gcash: covered(p),
      }
    }
    if (action === 'book') return create(t, p, b, who, false)
    if (action === 'walk') {
      check(staff && (lead || b.barber === uid))
      return create(t, p, b, who, true)
    }
    const v = await one(t, b.id),
      mine = canManage(v, who, p.now)
    const start = Date.parse(v.starts_at),
      editable =
        v.attendance === 'scheduled' && start - p.now >= (v.change_cutoff ?? p.shop.cutoff) * minute
    if (action === 'visit-history') {
      check(staff && uid && v.state === 'confirmed' && v.customer && (lead || v.barber === uid))
      const visits = await t`select b.title,b.starts_at,s.name as assigned,p.name as preference
from bookings b left join staff s on s.id=b.barber left join staff p on p.id=b.preferred
where b.customer=${v.customer} and b.id<>${v.id} and b.state='confirmed' and b.attendance='completed' and b.starts_at<${v.starts_at}
and (${lead} or b.barber=${uid}) order by b.starts_at desc limit 5`
      await audit(t, uid, 'Service history viewed', v.id)
      return { visits }
    }
    if (action === 'claim') {
      check(mine)
      await claim(t, p, v, b, who)
      return {}
    }
    if (action === 'link') {
      check(uid && mine && !v.customer)
      await t`insert into customers(id) values(${uid}) on conflict do nothing`
      await t`update bookings set customer=${uid} where id=${v.id}`
    } else if (action === 'replace') {
      check(r === 'owner' && b.verified === true)
      const token = secret('replace:' + uuid.parse(b.key) + v.id)
      await t`update bookings set guest_digest=${digest(token)},guest_expires=now()+interval '90 days' where id=${v.id}`
      await audit(t, uid, 'private link replaced after contact check', v.id)
      return { token }
    } else if (action === 'move' || action === 'accept' || action === 'propose') {
      const proposal = action === 'propose',
        accept = action === 'accept'
      check(proposal ? lead : mine)
      const reconciliation =
        v.state === 'expired' && v.claim === 'exception' && !!v.problem && !v.resolution
      check(
        (v.state === 'confirmed' && (editable || proposal || accept) && v.attendance === 'scheduled') ||
          v.state === 'request' ||
          (reconciliation && (proposal || accept)),
        'This visit cannot be changed online. Contact the shop.',
        409,
      )
      const time = accept ? Date.parse(v.proposed_at) : Date.parse(instant.parse(b.time)),
        pref = accept ? v.proposed_barber : barberId(b.barber)
      check(inWindow(p, time), 'Choose a time inside the booking window.', 409)
      const s = quote(v),
        assigned = allocate(p, s, time, pref, v.id)
      if (proposal)
        await t`update bookings set proposed_at=${iso(time)},proposed_barber=${pref} where id=${v.id}`
      else {
        const confirmed = accept || v.state === 'confirmed'
        const row = {
          ...timing(s, time),
          preferred: pref,
          barber: confirmed ? assigned.barber : null,
          chair: confirmed ? assigned.chair : null,
          state: reconciliation ? 'review' : confirmed ? 'confirmed' : 'request',
          proposed_at: null,
          proposed_barber: null,
        }
        await t`update bookings set ${t(row)} where id=${v.id}`
        if (v.state === 'confirmed' && (start !== time || v.barber !== assigned.barber)) {
          // Recheck the released time against the new allocation, including partial overlaps.
          const moved = p.busy.find((visit) => visit.id === v.id)
          if (moved) Object.assign(moved, row)
          await offerNextWaitlist(t, p, start)
        }
        if (action === 'move' || accept) await queueBookingUpdate(t, v, 'rescheduled', iso(time))
      }
    } else if (action === 'cancel' || action === 'no-show') {
      const operator = staff && (lead || v.barber === uid)
      check(operator || (mine && action === 'cancel'))
      if (v.state === 'cancelled') return {}
      if (action === 'no-show')
        check(
          operator && v.state === 'confirmed' && v.attendance === 'scheduled' && p.now >= start,
          'Only an unchecked visit past its start can be marked a no-show.',
          409,
        )
      else
        check(
          ['confirmed', 'request', 'hold'].includes(v.state) &&
            ['scheduled', 'checked-in'].includes(v.attendance) &&
            (operator || editable || v.state !== 'confirmed'),
          'Contact the shop to change this visit.',
          409,
        )
      if (action === 'no-show')
        await t`update bookings set state='no-show',no_show_at=clock_timestamp(),
          no_show_reason=${b.reason ? string.parse(b.reason) : 'Marked by staff'} where id=${v.id}`
      else await t`update bookings set state='cancelled' where id=${v.id}`
      if (action === 'cancel') await queueBookingUpdate(t, v, 'cancelled')
      if (v.state === 'confirmed' || v.state === 'hold') await offerNextWaitlist(t, p, start, v.id)
      if (v.credit) await openCase(t, v, action + ' after verified payment', 'refund')
    } else if (action === 'attendance' || action === 'notes') {
      check(staff && (lead || v.barber === uid) && v.state === 'confirmed')
      if (action === 'notes')
        await t`update bookings set note=${z.string().max(1000).parse(b.note)} where id=${v.id}`
      else {
        const next = z.enum(['checked-in', 'in-service', 'completed']).parse(b.status)
        if (v.attendance === next) return {}
        const zone = p.shop.profile?.zone
        check(dayOf(start, zone) <= dayOf(p.now, zone), 'Attendance opens on the appointment day.', 409)
        check(
          ['scheduled', 'checked-in', 'in-service'].indexOf(v.attendance) ===
            ['checked-in', 'in-service', 'completed'].indexOf(next),
          'Refresh this visit before changing its status.',
          409,
        )
        if (next === 'checked-in')
          await t`update bookings set attendance=${next},checked_in_at=clock_timestamp() where id=${v.id}`
        else if (next === 'in-service') {
          // The transaction lock serializes starts even when two desks act on the same queue.
          const dayStart = midnight(dayOf(start, zone), zone)
          const [busy] =
            await t`select id from bookings where state='confirmed' and attendance='in-service'
and starts_at>=${iso(dayStart)} and starts_at<${iso(dayStart + 86400000)}
and (chair=${v.chair} or barber=${v.barber}) limit 1`
          check(!busy, 'This barber or chair is still in service. Finish the current visit first.', 409)
          await t`update bookings set attendance=${next},service_started_at=clock_timestamp() where id=${v.id}`
        } else
          await t`update bookings set attendance=${next},completed_at=clock_timestamp() where id=${v.id}`
      }
    } else {
      check(lead && uid)
      if (action === 'contact') {
        const [profile] = await t`select preference from customers where id=${v.customer}`
        await audit(t, uid, 'Customer contact viewed', v.id)
        return { phone: v.phone, preference: profile?.preference || 'Phone' }
      }
      if (action === 'withdraw-proposal') {
        check(v.proposed_at, 'There is no pending proposal.', 409)
        await t`update bookings set proposed_at=null,proposed_barber=null where id=${v.id}`
      } else if (action === 'reached')
        await t`update bookings set contacted_at=clock_timestamp() where id=${v.id}`
      else if (action === 'reference') {
        const [c] =
          await t`select c.reference,s.amount,s.received_at from claims c left join simulated_transactions s on s.reference=c.reference and s.merchant_account=${v.merchant_account} where booking=${v.id}`
        check(c)
        return { reference: c.reference, amount: c.amount, received: c.received_at }
      } else if (action === 'verify') {
        await verify(t, p, v, b, uid)
        return {}
      } else if (action === 'approve') {
        if (v.state === 'confirmed') return {}
        check(!v.proposed_at, 'Wait for the customer to accept the proposed change.', 409)
        check(v.state === 'request' && start > p.now, 'This request is no longer open.', 409)
        const assigned = allocate(p, quote(v), start, v.preferred)
        await t`update bookings set ${t(assigned)},state='confirmed',proposed_at=null,proposed_barber=null where id=${v.id}`
      } else if (action === 'decline') {
        check(v.state === 'request')
        await t`update bookings set state='declined',reason=${string.parse(b.reason)} where id=${v.id}`
      } else if (action === 'flag' || action === 'release') {
        check(!v.resolution && v.claim && ['checking', 'exception'].includes(v.claim))
        const reason = string.parse(b.reason),
          release = action === 'release'
        if (release && v.state === 'review')
          await t`update bookings set state='declined',reason='Payment needs follow-up. Please contact the shop.' where id=${v.id}`
        await t`update claims set issue=${reason},status=${release ? 'released' : 'exception'},decision_by=${uid},decided_at=clock_timestamp() where booking=${v.id}`
        await openCase(t, v, reason, z.enum(issueTypes).parse(b.category ?? 'other'))
      } else if (action === 'refund') {
        check(r === 'owner' && v.problem && v.credit > 0 && v.state !== 'review')
        check(!v.resolution, 'This follow-up is already closed.', 409)
        const status = z.enum(['processing', 'refunded', 'no-refund']).parse(b.status),
          amount = z.number().int().min(0).max(v.credit).parse(b.amount),
          reason = string.parse(b.reason)
        invalid(status === 'no-refund' ? amount === 0 : amount > 0, 'Enter a valid refund amount.')
        const closed = status !== 'processing'
        await t`update cases set refund_status=${status},refund_amount=${amount},refund_updated_at=clock_timestamp(),
          resolution=${closed ? reason : null},resolved_at=case when ${closed} then clock_timestamp() end,
          recorded_by=${uid} where booking=${v.id}`
      } else if (action === 'resolve') {
        check(r === 'owner' && v.problem && v.state !== 'review' && !v.credit)
        if (v.resolution) return {}
        await t`update cases set resolution=${string.parse(b.reason)},recorded_by=${uid},resolved_at=clock_timestamp() where booking=${v.id}`
      } else throw new Problem('Unknown operation.', 404)
    }
    await audit(t, uid, action, v.id, b.reason ? string.parse(b.reason) : '')
    return {}
  })
}
