import { dayOf, minute, midnight, weekday, addDay, type Plan, type Visit, type Service } from './model'
export const overlaps = (a: number, b: number, c: number, d: number) => a < d && c < b
export const hoursFor = (p: Plan, day: string) =>
  p.overrides.find((o) => o.day === day) ?? p.hours.find((h) => h.dow === weekday(day))!
export function role(p: Plan, id: string | null) {
  const s = p.team.find((m) => m.id === id && m.active)
  if (!s) return 'customer'
  if (s.owner) return 'owner'
  if (
    p.periods.some(
      (e) =>
        e.kind === 'lead' &&
        e.staff === id &&
        Date.parse(e.starts_at) <= p.now &&
        p.now < Date.parse(e.ends_at),
    ) &&
    !unavailable(p, s.id, p.now, p.now + 1)
  )
    return 'lead'
  return s.barber ? 'barber' : 'customer'
}
function unavailable(p: Plan, staff: string, start: number, end: number) {
  return p.periods.some(
    (r) =>
      r.staff === staff &&
      ['leave', 'break'].includes(r.kind) &&
      overlaps(start, end, Date.parse(r.starts_at), Date.parse(r.ends_at)),
  )
}
export function covered(p: Plan, until = p.now + (p.shop.hold + p.shop.review) * minute) {
  const s = p.shop
  return Boolean(
    (!s.profile || s.profile.currency === 'PHP') &&
    s.deposits &&
    s.merchant &&
    s.merchant_account &&
    s.qr &&
    s.policy &&
    p.periods.some(
      (e) =>
        ['coverage', 'lead'].includes(e.kind) &&
        Date.parse(e.starts_at) <= p.now &&
        Date.parse(e.ends_at) >= until &&
        p.team.some((m) => m.active && m.id === e.staff && (m.owner || e.kind === 'lead')) &&
        !unavailable(p, e.staff, p.now, until),
    ),
  )
}
export const quote = (v: Visit): Service => ({
  id: v.service,
  name: v.title,
  chair: v.kind,
  price: v.price,
  deposit: v.deposit,
  duration: v.duration,
  cleanup: v.cleanup,
  visible: true,
  eligibility: '',
})
export function choose(
  p: Plan,
  s: Service,
  start: number,
  preferred: string | null,
  skip?: string,
  chairId?: number,
  skipOffer?: string,
  availabilityOnly = false,
) {
  const day = dayOf(start, p.shop.profile?.zone),
    base = midnight(day, p.shop.profile?.zone),
    hour = hoursFor(p, day),
    end = start + (s.duration + s.cleanup) * minute
  if (!hour || hour.closed || start < base + hour.opens * minute || end > base + hour.closes * minute)
    return
  const busy = p.busy.filter(
    (v) => v.id !== skip && overlaps(start, end, Date.parse(v.starts_at), Date.parse(v.blocked_until)),
  )
  const chair = p.chairs.find(
    (c) =>
      c.active &&
      (!chairId || c.id === chairId) &&
      c.kind === s.chair &&
      !busy.some((v) => v.chair === c.id) &&
      !(p.waitlistHolds || []).some(
        (h) =>
          h.id !== skipOffer &&
          h.chair === c.id &&
          overlaps(start, end, Date.parse(h.starts_at), Date.parse(h.blocked_until)),
      ) &&
      !p.periods.some(
        (r) => r.chair === c.id && overlaps(start, end, Date.parse(r.starts_at), Date.parse(r.ends_at)),
      ),
  )
  if (!chair) return
  const workload = (id: string) => {
    const shift = p.shifts.find((x) => x.staff === id && x.dow === weekday(day))
    const capacityStart = Math.max(hour.opens, shift?.starts ?? 0)
    const capacityEnd = Math.min(hour.closes, shift?.ends ?? 0)
    const breaks = p.periods
      .filter((r) => r.staff === id && ['leave', 'break'].includes(r.kind))
      .map(
        (r) =>
          [
            Math.max(capacityStart, (Date.parse(r.starts_at) - base) / minute),
            Math.min(capacityEnd, (Date.parse(r.ends_at) - base) / minute),
          ] as const,
      )
      .filter(([a, b]) => b > a)
      .sort((a, b) => a[0] - b[0])
    let blocked = 0
    let cursor = capacityStart
    for (const [a, b] of breaks) {
      blocked += Math.max(0, b - Math.max(a, cursor))
      cursor = Math.max(cursor, b)
    }
    const capacity = Math.max(0, capacityEnd - capacityStart - blocked)
    const reservedBookings = p.busy.reduce(
      (n, v) =>
        n +
        (v.id !== skip && v.barber === id && dayOf(v.starts_at, p.shop.profile?.zone) === day
          ? v.duration + v.cleanup
          : 0),
      0,
    )
    const reservedOffers = (p.waitlistHolds || []).reduce(
      (n, h) =>
        n +
        (h.id !== skipOffer && h.barber === id && dayOf(h.starts_at, p.shop.profile?.zone) === day
          ? (Date.parse(h.blocked_until) - Date.parse(h.starts_at)) / minute
          : 0),
      0,
    )
    const reserved = reservedBookings + reservedOffers
    return { reserved, capacity, utilization: capacity ? reserved / capacity : Number.POSITIVE_INFINITY }
  }
  const eligible = p.team.filter(
    (b) =>
      b.active &&
      b.barber &&
      (!preferred || b.id === preferred) &&
      b.skills.includes(s.id) &&
      p.shifts.some(
        (x) =>
          x.staff === b.id &&
          x.dow === weekday(day) &&
          start >= base + x.starts * minute &&
          end <= base + x.ends * minute,
      ) &&
      !unavailable(p, b.id, start, end) &&
      !busy.some((v) => v.barber === b.id) &&
      !(p.waitlistHolds || []).some(
        (h) =>
          h.id !== skipOffer &&
          h.barber === b.id &&
          overlaps(start, end, Date.parse(h.starts_at), Date.parse(h.blocked_until)),
      ),
  )
  // Slot lists only need feasibility. Rank candidates when committing an allocation.
  if (availabilityOnly || eligible.length <= 1) {
    return eligible[0] ? { barber: eligible[0].id, chair: chair.id } : undefined
  }
  const ranked = eligible.map((member) => ({ member, load: workload(member.id) }))
  const barber = ranked.sort(({ member: a, load: aLoad }, { member: b, load: bLoad }) => {
    return (
      aLoad.utilization - bLoad.utilization ||
      aLoad.reserved - bLoad.reserved ||
      a.name.localeCompare(b.name) ||
      a.id.localeCompare(b.id)
    )
  })[0].member
  if (barber) return { barber: barber.id, chair: chair.id }
}
export function inWindow(p: Plan, start: number, walk = false) {
  const base = midnight(dayOf(p.now, p.shop.profile?.zone), p.shop.profile?.zone)
  return (
    start >= p.now + (walk ? 0 : p.shop.lead * minute) &&
    start < base + p.shop.days * 86400000 &&
    ((start - base) % 86400000) % (minute * (walk ? 1 : p.shop.grid)) === 0
  )
}
export function slots(
  p: Plan,
  s: Service,
  day: string,
  preferred: string | null,
  walk = false,
  skip?: string,
  skipOffer?: string,
  limit = Infinity,
) {
  const hour = hoursFor(p, day),
    times: string[] = []
  if (!hour || hour.closed) return times
  const mid = midnight(day, p.shop.profile?.zone),
    first = Math.max(hour.opens, Math.ceil((p.now - mid) / minute))
  const grid = p.shop.grid
  let i = walk ? first : Math.ceil(first / grid) * grid
  while (i + s.duration + s.cleanup <= hour.closes) {
    const start = mid + i * minute
    if (inWindow(p, start, walk) && choose(p, s, start, preferred, skip, undefined, skipOffer, true)) {
      times.push(new Date(start).toISOString())
      if (times.length >= limit) break
    }
    // Walk-ins can take the earliest free minute, then return to regular starts.
    i = walk && !times.length ? i + 1 : (Math.floor(i / grid) + 1) * grid
  }
  return times
}
export function availability(
  p: Plan,
  s: Service,
  day: string,
  preferred: string | null,
  walk = false,
  skip?: string,
  skipOffer?: string,
) {
  const times = slots(p, s, day, preferred, walk, skip, skipOffer)
  let next = ''
  const suggestions: string[] = []
  const suggest = !!skip || (!walk && times.length === 0)
  if (day >= dayOf(p.now, p.shop.profile?.zone)) {
    for (
      let d = addDay(day, 1);
      d < addDay(dayOf(p.now, p.shop.profile?.zone), p.shop.days);
      d = addDay(d, 1)
    ) {
      const future = slots(
        p,
        s,
        d,
        preferred,
        walk,
        skip,
        skipOffer,
        suggest ? 3 - suggestions.length : 1,
      )
      if (!future.length) continue
      if (!next) next = d
      if (suggest) suggestions.push(...future.slice(0, 3 - suggestions.length))
      if (!skip || suggestions.length >= 3) break
    }
  }
  return { times, closed: hoursFor(p, day)?.closed ?? true, next, suggestions }
}
export function nextAvailable(p: Plan, s: Service, barber: string, days = 7) {
  const today = dayOf(p.now, p.shop.profile?.zone)
  for (let d = 0; d < Math.min(days, p.shop.days); d++) {
    const [first] = slots(p, s, addDay(today, d), barber, false, undefined, undefined, 1)
    if (first) return first
  }
  return null
}
