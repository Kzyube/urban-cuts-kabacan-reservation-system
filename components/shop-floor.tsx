import { clock, dateLabel, minute, type Dashboard, type FloorVisit } from '@/lib/model'
import { useState } from 'react'
import { api, useAction } from './ui'
import { ServiceTimer } from './service-timer'
import { lateMinutes } from '@/lib/staff-ops'

export function ShopFloor({
  d,
  open,
  refresh,
}: {
  d: Dashboard
  open: (id: string) => void
  refresh: () => Promise<void>
}) {
  const action = useAction()
  const [confirm, setConfirm] = useState('')
  function advance(id: string, status: 'checked-in' | 'in-service' | 'completed') {
    void action.run(async () => {
      await api('attendance', { id, status })
      setConfirm('')
      await refresh()
    })
  }
  const visits = d.floor || []
  const service = visits.filter((v) => v.attendance === 'in-service')
  const waiting = visits
    .filter((v) => v.attendance === 'checked-in')
    .sort(
      (a, b) => Date.parse(a.checked_in_at || a.starts_at) - Date.parse(b.checked_in_at || b.starts_at),
    )
  const walkIns = waiting.filter((v) => v.source === 'walk-in')
  const positions = new Map<string, number>()
  const counts = new Map<string, number>()
  const chairFreeAt = new Map<number, number>()
  const estimatedDuration = (v: FloorVisit) =>
    d.durationEstimates?.find(
      (estimate) =>
        estimate.service === v.service && estimate.barber === v.barber && estimate.visits >= 3,
    )?.actual_minutes ?? v.duration
  const barberFreeAt = new Map<string, number>()
  for (const v of service) {
    if (!v.barber) continue
    const started = Date.parse(v.service_started_at || v.starts_at)
    const free = Math.max(d.now, started + (estimatedDuration(v) + v.cleanup) * minute)
    barberFreeAt.set(v.barber, Math.max(free, barberFreeAt.get(v.barber) ?? 0))
    chairFreeAt.set(v.chair, Math.max(free, chairFreeAt.get(v.chair) ?? 0))
  }
  const estimatedWait = new Map<string, number>()
  for (const v of waiting) {
    if (!v.barber) continue
    const position = (counts.get(v.barber) ?? 0) + 1
    counts.set(v.barber, position)
    positions.set(v.id, position)
    const available = Math.max(d.now, barberFreeAt.get(v.barber) ?? 0, chairFreeAt.get(v.chair) ?? 0)
    estimatedWait.set(v.id, Math.ceil((available - d.now) / minute))
    const end = available + (estimatedDuration(v) + v.cleanup) * minute
    barberFreeAt.set(v.barber, end)
    chairFreeAt.set(v.chair, end)
  }
  const next = visits
    .filter((v) => v.attendance === 'scheduled' && Date.parse(v.starts_at) >= d.now)
    .slice(0, 3)
  const arrivals = visits.filter(
    (v) => v.attendance === 'scheduled' && Math.abs(Date.parse(v.starts_at) - d.now) <= 60 * 60000,
  )
  const late = visits.filter((v) => lateMinutes(v.starts_at, v.attendance, d.now) > 0)
  const group = (title: string, rows: FloorVisit[], empty: string) => (
    <div className="floor-group">
      <h3>
        {title} <span>{rows.length}</span>
      </h3>
      {rows.length ? (
        rows.map((v) => (
          <div key={v.id} className="stack smallgap">
            <button className="floor-visit" onClick={() => open(v.id)}>
              <b>{v.name}</b>
              <span>
                {clock(v.starts_at)} · {v.assigned || v.title}
              </span>
              {positions.has(v.id) && (
                <span className="caption">
                  {positions.get(v.id) === 1
                    ? 'Next for ' + v.assigned
                    : 'In line · #' + positions.get(v.id)}{' '}
                  · ~{estimatedWait.get(v.id)} min
                </span>
              )}
              {v.attendance === 'in-service' && (
                <ServiceTimer
                  started={v.service_started_at}
                  planned={(Date.parse(v.ends_at) - Date.parse(v.starts_at)) / minute}
                />
              )}
            </button>
            {v.attendance === 'checked-in' && (
              <button
                className="btn small secondary"
                disabled={action.busy}
                aria-label={'Start service for ' + v.name}
                onClick={() => advance(v.id, 'in-service')}
              >
                Start service
              </button>
            )}
            {v.attendance === 'in-service' &&
              (confirm === v.id ? (
                <div className="row flex-wrap">
                  <button
                    className="btn small"
                    disabled={action.busy}
                    onClick={() => advance(v.id, 'completed')}
                  >
                    Finish {v.name}’s visit
                  </button>
                  <button className="link" disabled={action.busy} onClick={() => setConfirm('')}>
                    Keep open
                  </button>
                </div>
              ) : (
                <button
                  className="btn small secondary"
                  disabled={action.busy}
                  aria-label={'Complete visit for ' + v.name}
                  onClick={() => setConfirm(v.id)}
                >
                  Complete visit
                </button>
              ))}
          </div>
        ))
      ) : (
        <p className="caption">{empty}</p>
      )}
    </div>
  )
  return (
    <section className="shop-floor stack smallgap" aria-label="Live shop overview">
      <div className="row flex-wrap">
        <h2>Shop floor</h2>
        <span className="caption" role="status">
          {waiting.length} waiting · {service.length} in service · Updated {clock(d.now)}
        </span>
      </div>
      <h3>Chairs right now</h3>
      <div className="chairs">
        {d.chairs.map((c) => {
          const occupant = service.find((v) => v.chair === c.id)
          return (
            <div key={c.id} className={c.active && !c.busy ? 'success' : 'info'}>
              <b>{c.name}</b>
              <div>
                ● {!c.active ? 'Closed' : occupant ? 'In service' : c.busy ? 'Booked' : 'Available'}
              </div>
              {occupant && <span className="caption">{occupant.name}</span>}
            </div>
          )
        })}
      </div>
      {action.feedback}
      <div className="floor-groups">
        {group('In service', service, 'No active services.')}
        {group('Waiting', waiting, 'No checked-in guests waiting.')}
        {group('Coming up', next, 'No more scheduled visits today.')}
      </div>
      <div className="floor-group">
        <h3>
          Walk-in queue <span>{walkIns.length}</span>
        </h3>
        <p className="caption">Wait estimates use recent barber and haircut times when available.</p>
        {walkIns.length ? (
          walkIns.map((v, i) => (
            <button key={v.id} className="floor-visit" onClick={() => open(v.id)}>
              <b>
                {i + 1}. {v.name}
              </b>
              <span>
                {v.title} · Planned {clock(v.starts_at)}
              </span>
              <span className="caption">Estimated wait · {estimatedWait.get(v.id) ?? 0} min</span>
            </button>
          ))
        ) : (
          <p className="caption">No walk-ins are waiting.</p>
        )}
      </div>
      <div className="floor-group">
        <h3>Quick check-in</h3>
        {arrivals.length ? (
          arrivals.map((v) => (
            <div key={v.id} className="row flex-wrap">
              <button className="floor-visit" onClick={() => open(v.id)}>
                <b>{v.name}</b>
                <span>
                  {clock(v.starts_at)} · {v.title}
                </span>
              </button>
              <button
                className="btn secondary small"
                disabled={action.busy}
                aria-label={'Check in ' + v.name}
                onClick={() => advance(v.id, 'checked-in')}
              >
                Check in
              </button>
            </div>
          ))
        ) : (
          <p className="caption">No arrivals expected within an hour.</p>
        )}
      </div>
      {!!late.length && (
        <div className="floor-group">
          <h3>Late arrivals</h3>
          {late.map((v) => (
            <button key={v.id} className="floor-visit late-visit" onClick={() => open(v.id)}>
              <b>{v.name}</b>
              <span>
                {lateMinutes(v.starts_at, v.attendance, d.now)} min late · {clock(v.starts_at)}
              </span>
            </button>
          ))}
        </div>
      )}
      <div className="floor-group">
        <h3>Barber workload today</h3>
        {(d.workload || []).map((m) => {
          const percent = m.capacity ? Math.min(100, Math.round((m.reserved / m.capacity) * 100)) : 0
          return (
            <div className="workload-row" key={m.id}>
              <div className="row flex-wrap">
                <b>{m.name}</b>
                <span className="caption">
                  {m.capacity
                    ? m.reserved + ' / ' + m.capacity + ' min reserved'
                    : 'No scheduled capacity'}
                </span>
              </div>
              {!!m.capacity && (
                <div
                  className="workload-track"
                  role="progressbar"
                  aria-label={m.name + ' reserved capacity'}
                  aria-valuenow={percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <i style={{ width: percent + '%' }} />
                </div>
              )}
            </div>
          )
        })}
      </div>
      <details className="floor-group">
        <summary>Next seven days capacity</summary>
        <p className="caption">Reserved time compared with available barber shift time.</p>
        {(d.weeklyWorkload || []).map((day) => {
          const percent = day.capacity
            ? Math.min(100, Math.round((day.reserved / day.capacity) * 100))
            : 0
          return (
            <div className="workload-row" key={day.day}>
              <div className="row flex-wrap">
                <b>{dateLabel(day.day, true)}</b>
                <span className="caption">
                  {day.capacity
                    ? day.reserved + ' / ' + day.capacity + ' min reserved'
                    : 'No scheduled barber capacity'}
                </span>
              </div>
              {!!day.capacity && (
                <div
                  className="workload-track"
                  role="progressbar"
                  aria-label={dateLabel(day.day, true) + ' reserved capacity'}
                  aria-valuenow={percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <i style={{ width: percent + '%' }} />
                </div>
              )}
              {day.barbers.map((barber) => {
                const load = barber.capacity
                  ? Math.min(100, Math.round((barber.reserved / barber.capacity) * 100))
                  : 0
                return (
                  <div className="workload-row" key={barber.id}>
                    <div className="row flex-wrap">
                      <span>{barber.name}</span>
                      <span className="caption">
                        {barber.capacity ? barber.reserved + ' / ' + barber.capacity + ' min' : 'Off'}
                      </span>
                    </div>
                    {!!barber.capacity && (
                      <div
                        className="workload-track"
                        role="progressbar"
                        aria-label={barber.name + ' capacity on ' + dateLabel(day.day, true)}
                        aria-valuenow={load}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <i style={{ width: load + '%' }} />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )
        })}
      </details>
    </section>
  )
}
