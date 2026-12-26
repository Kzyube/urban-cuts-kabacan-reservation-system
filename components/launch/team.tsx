import { Team } from '../owner'
import type { StageProps } from './stages'
import { api, useAction } from '../ui'
export function Staffing({ d, refresh, next }: StageProps) {
  const action = useAction()
  const working = d.team.filter(
    (m) => m.active && m.barber && m.skills.length && d.shifts.some((s) => s.staff === m.id),
  )
  const solo =
    !d.team.some((m) => m.id === d.uid && (m.barber || m.skills.length)) &&
    !d.shifts.some((s) => s.staff === d.uid)
  return (
    <>
      <p>
        Choose who cuts hair, the services they offer and when they work. Each barber needs at least one
        shift and an available chair.
      </p>
      {solo && (
        <details className="panel">
          <summary>I cut hair at this shop</summary>
          <div className="stack">
            <p>
              Make yourself available for all visible services during your current opening hours. You can
              adjust individual shifts below.
            </p>
            <button
              className="btn"
              disabled={action.busy}
              onClick={() =>
                void action.run(async () => {
                  await api('owner-shifts')
                  await refresh()
                })
              }
            >
              Use my shop hours
            </button>
            {action.feedback}
          </div>
        </details>
      )}
      <p role="status">
        {working.length} scheduled barbers · {d.chairs.filter((c) => c.active).length} active chairs
      </p>
      <Team d={d} refresh={refresh} guided />
      <button className="btn" onClick={next}>
        Continue to payments
      </button>
    </>
  )
}
