import { money, type Visit } from '@/lib/model'
import { dailyOperations } from '@/lib/staff-ops'

export function DailyOperations({ visits, owner }: { visits: Visit[]; owner: boolean }) {
  const s = dailyOperations(visits)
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
          <div key={label}><span className="caption">{label}</span><b>{value}</b></div>
        ))}
      </div>
      <p className="caption">
        {s.averageMinutes == null ? 'No completed service timers recorded.' :
          'Average service time · ' + s.averageMinutes + ' min across ' + s.timedVisits + ' timed visits.'}
      </p>
      <p className="caption">Service value uses completed visit prices. It does not measure cash collected.</p>
      {owner && <a className="link" href="/staff/settings">Open payment reports</a>}
    </details>
  )
}
