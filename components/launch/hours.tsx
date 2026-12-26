import { useState } from 'react'
import { api, useAction } from '../ui'
import type { StageProps } from './stages'
const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const time = (n: number) => [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, '0')).join(':')
const minutes = (v: string) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3))
export function Week({ d, refresh, next }: StageProps) {
  const [original] = useState(d.hours)
  const [week, set] = useState(() =>
    original.map((h) => ({ ...h, opens: time(h.opens), closes: time(h.closes) })),
  )
  const action = useAction()
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        void action.run(async () => {
          const hours = week.map((h) => ({ ...h, opens: minutes(h.opens), closes: minutes(h.closes) }))
          for (const h of hours)
            if (h.opens >= h.closes) throw Error('Choose a later closing time on ' + days[h.dow] + '.')
          await api('setup-hours', { hours, original })
          await refresh()
          next()
        })
      }}
    >
      <p>
        Set your usual week in {d.shop.profile.zone.replaceAll('_', ' ')} time. Uncheck a day to close.
        Special dates in Settings take priority.
      </p>
      {week.map(({ dow, opens, closes, closed }) => {
        const update = (patch: Partial<(typeof week)[number]>) =>
          set(week.map((h) => (h.dow === dow ? { ...h, ...patch } : h)))
        return (
          <div className="week-day" key={dow}>
            <label className="check">
              <input type="checkbox" checked={!closed} onChange={() => update({ closed: !closed })} />
              {days[dow]}
            </label>
            {closed ? (
              <span>Closed</span>
            ) : (
              <div className="time-pair">
                <label>
                  Opens
                  <input
                    aria-label={days[dow] + ' opens'}
                    required
                    type="time"
                    value={opens}
                    onChange={(e) => update({ opens: e.target.value })}
                  />
                </label>
                <label>
                  Closes
                  <input
                    aria-label={days[dow] + ' closes'}
                    required
                    type="time"
                    value={closes}
                    onChange={(e) => update({ closes: e.target.value })}
                  />
                </label>
              </div>
            )}
            {!closed && (
              <button
                className="link"
                type="button"
                onClick={() => set(week.map((h) => (h.closed ? h : { ...h, opens, closes })))}
              >
                Apply to all open days
              </button>
            )}
          </div>
        )
      })}
      {action.feedback}
      <button className="btn" disabled={action.busy}>
        Save weekly hours
      </button>
    </form>
  )
}
