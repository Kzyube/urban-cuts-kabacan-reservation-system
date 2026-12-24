import { minute, money, type Visit } from '@/lib/model'
import { dailyOperations } from '@/lib/staff-ops'

export function DailyOperations({ visits, owner }: { visits: Visit[]; owner: boolean }) {
  const s = dailyOperations(visits)
  const timed = visits.flatMap((v) => {
    if (v.attendance !== 'completed' || !v.service_started_at || !v.completed_at) return []
    const actual = (Date.parse(v.completed_at) - Date.parse(v.service_started_at)) / minute
    return Number.isFinite(actual) && actual > 0 ? [{ actual, planned: v.duration }] : []
  })
  const plannedAverage = timed.length
    ? Math.round(timed.reduce((total, v) => total + v.planned, 0) / timed.length)
    : null
  const variance =
    plannedAverage == null || s.averageMinutes == null ? null : s.averageMinutes - plannedAverage
  const varianceLabel =
    variance == null
      ? ''
      : variance > 0
        ? variance + ' min over plan'
        : variance < 0
          ? Math.abs(variance) + ' min under plan'
          : 'on plan'
  return (
    <details className="floor-group daily-operations">
      <summary>Daily operations summary</summary>
      <div className="operations-grid">
        {[
          ['Completed', s.completed],
          ['Cancelled', s.cancelled],
          ['No-shows', s.noShows],
          ['Service value', money(s.serviceValue)],
        ].map(([label, value]) => (
          <div key={label}>
            <span className="caption">{label}</span>
            <b>{value}</b>
          </div>
        ))}
      </div>
      <p className="caption">
        {s.averageMinutes == null
          ? 'No completed service timers recorded.'
          : 'Average service time · ' +
            s.averageMinutes +
            ' min actual versus ' +
            plannedAverage +
            ' min planned · ' +
            varianceLabel +
            '.'}
      </p>
      {!!timed.length && (
        <p className="caption">
          {timed.filter((v) => v.actual - v.planned >= 5).length} of {timed.length} timed visits ran at
          least 5 min over plan.
        </p>
      )}
      <p className="caption">
        Service value uses completed visit prices. It does not measure cash collected.
      </p>
      {owner && (
        <a className="link" href="/staff/settings">
          Open payment reports
        </a>
      )}
    </details>
  )
}
