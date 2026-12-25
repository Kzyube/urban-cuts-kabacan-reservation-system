import { dayOf, midnight, minute, weekday, type Plan, type Visit } from './model'
import { hoursFor } from './schedule'

export function lateMinutes(starts: string, attendance: string, now: number) {
  if (attendance !== 'scheduled') return 0
  const elapsed = Math.floor((now - Date.parse(starts)) / minute)
  return Number.isFinite(elapsed) && elapsed >= 5 ? elapsed : 0
}

export function barberWorkload(p: Plan, day: string, only?: string) {
  const hours = hoursFor(p, day),
    base = midnight(day, p.shop.profile?.zone)
  return p.team
    .filter((m) => m.active && m.barber && (!only || m.id === only))
    .map((m) => {
      const shift = p.shifts.find((s) => s.staff === m.id && s.dow === weekday(day))
      const start = Math.max(shift?.starts ?? 0, hours?.opens ?? 0)
      const end = Math.min(shift?.ends ?? 0, hours?.closes ?? 0)
      const breaks = p.periods
        .filter((r) => r.staff === m.id && ['break', 'leave'].includes(r.kind))
        .map(
          (r) =>
            [
              Math.max(start, (Date.parse(r.starts_at) - base) / minute),
              Math.min(end, (Date.parse(r.ends_at) - base) / minute),
            ] as const,
        )
        .filter(([a, b]) => b > a)
        .sort((a, b) => a[0] - b[0])
      let blocked = 0,
        cursor = start
      for (const [a, b] of breaks) {
        blocked += Math.max(0, b - Math.max(a, cursor))
        cursor = Math.max(cursor, b)
      }
      const capacity = hours && !hours.closed ? Math.max(0, end - start - blocked) : 0
      const reserved = p.busy
        .filter((v) => v.barber === m.id && dayOf(v.starts_at, p.shop.profile?.zone) === day)
        .reduce((n, v) => n + v.duration + v.cleanup, 0)
      return { id: m.id, name: m.name, capacity: Math.round(capacity), reserved }
    })
}

export function dailyOperations(visits: Visit[]) {
  const completed = visits.filter((v) => v.state === 'confirmed' && v.attendance === 'completed')
  const durations = completed.flatMap((v) => {
    const elapsed = (Date.parse(v.completed_at || '') - Date.parse(v.service_started_at || '')) / minute
    return Number.isFinite(elapsed) && elapsed > 0 ? [elapsed] : []
  })
  return {
    completed: completed.length,
    cancelled: visits.filter((v) => v.state === 'cancelled').length,
    noShows: visits.filter((v) => v.state === 'no-show').length,
    serviceValue: completed.reduce((sum, v) => sum + v.price, 0),
    averageMinutes: durations.length
      ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
      : null,
    timedVisits: durations.length,
  }
}
