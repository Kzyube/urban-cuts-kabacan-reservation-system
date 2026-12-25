import { Fragment } from 'react'
import {
  clock,
  midnight,
  minute,
  stateName,
  weekday,
  type Dashboard,
  type Member,
  type Visit,
} from '@/lib/model'

export function VisualCalendar({
  d,
  day,
  team: tracks,
  visits,
  open,
}: {
  d: Dashboard
  day: string
  team: Pick<Member, 'id' | 'name'>[]
  visits: Visit[]
  open: (id: string) => void
}) {
  const base = midnight(day)
  const hours = d.overrides.find((h) => h.day === day) || d.hours.find((h) => h.dow === weekday(day))
  const shown = visits.filter((v) => !['cancelled', 'no-show'].includes(v.state))
  const start = Math.max(
    0,
    Math.floor(
      Math.min(hours?.opens ?? 540, ...shown.map((v) => (Date.parse(v.starts_at) - base) / minute)) / 60,
    ) * 60,
  )
  const end = Math.min(
    1440,
    Math.ceil(
      Math.max(hours?.closes ?? 1140, ...shown.map((v) => (Date.parse(v.ends_at) - base) / minute)) / 60,
    ) * 60,
  )
  const height = Math.max(60, end - start) * 1.25
  const ticks = Array.from({ length: Math.floor((end - start) / 60) + 1 }, (_, i) => start + i * 60)
  return (
    <div className="timeline-scroll" aria-label="Visual appointment calendar">
      <div
        className="timeline-grid"
        style={{
          gridTemplateColumns: '76px repeat(' + Math.max(1, tracks.length) + ', minmax(170px, 1fr))',
        }}
      >
        <div className="timeline-heading">Time</div>
        {tracks.map((m) => (
          <div className="timeline-heading" key={m.id}>
            {m.name}
          </div>
        ))}
        <div className="timeline-axis" style={{ height }}>
          {ticks.map((t) => (
            <span key={t} style={{ top: (t - start) * 1.25 }}>
              {clock(base + t * minute)}
            </span>
          ))}
        </div>
        {tracks.map((m) => (
          <div key={m.id} className="timeline-track" style={{ height }}>
            {ticks.map((t) => (
              <i key={t} style={{ top: (t - start) * 1.25 }} />
            ))}
            {d.periods
              .filter((p) => p.staff === m.id && ['break', 'leave'].includes(p.kind))
              .map((p) => {
                const periodStart = Math.max(Date.parse(p.starts_at), base + start * minute)
                const periodEnd = Math.min(Date.parse(p.ends_at), base + end * minute)
                if (periodEnd <= periodStart) return null
                return (
                  <div
                    key={p.id}
                    className="timeline-unavailable"
                    style={{
                      top: ((periodStart - base - start * minute) / minute) * 1.25,
                      height: Math.max(18, ((periodEnd - periodStart) / minute) * 1.25),
                    }}
                    title={
                      (p.kind === 'break' ? 'Break' : 'Leave') +
                      ' · ' +
                      clock(periodStart) +
                      ' to ' +
                      clock(periodEnd)
                    }
                  >
                    {p.kind === 'break' ? 'Break' : 'Leave'}
                  </div>
                )
              })}
            {shown
              .filter((v) => v.barber === m.id)
              .map((v) => {
                const top = Math.max(
                  0,
                  ((Date.parse(v.starts_at) - base - start * minute) / minute) * 1.25,
                )
                const blockHeight = Math.max(
                  24,
                  ((Date.parse(v.ends_at) - Date.parse(v.starts_at)) / minute) * 1.25,
                )
                const cleanupMinutes = Math.max(
                  0,
                  (Date.parse(v.blocked_until) - Date.parse(v.ends_at)) / minute,
                )
                const cleanup = cleanupMinutes * 1.25
                return (
                  <Fragment key={v.id}>
                    {cleanup > 0 && (
                      <div
                        className="timeline-buffer"
                        style={{ top: top + blockHeight, height: cleanup }}
                        aria-label={
                          clock(v.ends_at) + ' to ' + clock(v.blocked_until) + ' chair cleanup'
                        }
                      />
                    )}
                    <button
                      className={'timeline-visit ' + (v.state === 'confirmed' ? 'confirmed' : '')}
                      style={{ top, height: blockHeight }}
                      onClick={() => open(v.id)}
                      aria-label={
                        v.name +
                        ', ' +
                        clock(v.starts_at) +
                        ', ' +
                        stateName(v) +
                        (cleanup > 0 ? ', ' + cleanupMinutes + ' minute cleanup buffer' : '')
                      }
                    >
                      <b>{v.name}</b>
                      <span>
                        {clock(v.starts_at)} · {v.title}
                      </span>
                    </button>
                  </Fragment>
                )
              })}
          </div>
        ))}
      </div>
      {!!visits.filter((v) => ['cancelled', 'no-show'].includes(v.state)).length && (
        <p className="caption">Cancelled and no-show visits are available in Agenda view.</p>
      )}
      {!!shown.some((v) => v.barber && v.cleanup > 0) && (
        <p className="caption">
          Pale brass blocks show chair cleanup time. The chair stays unavailable during this window.
        </p>
      )}
      {!!d.periods.some((p) => ['break', 'leave'].includes(p.kind)) && (
        <p className="caption">
          Gray blocks show scheduled breaks and leave. New bookings cannot use these times.
        </p>
      )}
    </div>
  )
}
