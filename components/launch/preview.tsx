import { useState } from 'react'
import { api, useAction } from '../ui'
import type { StageProps } from './stages'
type Trial = { time: string; name: string; proof: string }
export function Preview({ d, move, next, record }: StageProps) {
  const shop = d.shop.profile
  const services = d.services.filter((s) => s.visible)
  const [result, set] = useState<Trial>()
  const a = useAction()
  return (
    <>
      <div className="brand-sample" style={{ background: shop.primary }}>
        <span>
          {shop.name} · {shop.location}
        </span>
        <strong>
          {shop.headline}
          <br />
          <span style={{ color: shop.accent }}>{shop.secondLine}</span>
        </strong>
        {shop.intro && <span>{shop.intro}</span>}
        <span>{d.shop.address}</span>
      </div>
      <a href="/" target="_blank" rel="noopener noreferrer">
        Preview my saved website ↗
      </a>
      <p>
        Try a request at the next available time, even while bookings are paused. We check it against
        your schedule, then discard it. No customer is contacted and no payment is taken.
      </p>
      {services.length ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            const service = new FormData(e.currentTarget).get('service')
            set(undefined)
            void a.run(async () => {
              const trial = await api<Trial>('setup-practice', { service })
              set(trial)
              record(trial.proof)
            })
          }}
        >
          <label>
            Practice service
            <select name="service" disabled={a.busy} onChange={() => set(undefined)}>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · {shop.currency} {(s.price / 100).toFixed(2)} · {s.duration} min
                </option>
              ))}
            </select>
          </label>
          {a.feedback}
          <button className="btn secondary" disabled={a.busy}>
            {a.busy ? 'Checking availability…' : 'Run practice booking'}
          </button>
        </form>
      ) : (
        <button className="btn" onClick={() => move(9)}>
          Review visible services
        </button>
      )}
      {result && (
        <div role="status" className="panel">
          <b>Practice booking passed</b>
          <p>
            {result.name} ·{' '}
            {new Date(result.time).toLocaleString('en', {
              timeZone: shop.zone,
              dateStyle: 'medium',
              timeStyle: 'short',
            })}{' '}
            · {shop.zone}
          </p>
          <p>This time is still available to customers.</p>
        </div>
      )}
      {a.error && (
        <button className="link" onClick={() => move(10)}>
          Review barber shifts
        </button>
      )}
      <button className="btn" disabled={!result} onClick={next}>
        Review launch checklist
      </button>
    </>
  )
}
