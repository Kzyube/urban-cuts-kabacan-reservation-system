import { useState } from 'react'
import type { StageProps } from './stages'
import { useLoad, useAction, api, LoadState, Feedback } from '../ui'
import type { launch } from '@/lib/launch'
type Report = Awaited<ReturnType<typeof launch>>
export function Launch({ d, proof, move }: StageProps) {
  const l = useLoad<Report>('setup-launch', { proof }, 0, true, true)
  const a = useAction()
  const [deposits, enable] = useState(false)
  const [done, finish] = useState(false)
  const r = l.data
  if (!r) return <LoadState {...l} />
  const ready = r.checks.every((c) => c.ok)
  const open = done || r.open
  return (
    <>
      {open ? (
        <div className="panel" role="status">
          <b>{r.demo ? 'The demo is open for practice.' : 'Online reservations are open.'}</b>
          <p>Use Settings to pause bookings or change deposit options.</p>
          <a href="/staff/calendar">Go to calendar</a>
        </div>
      ) : (
        <p>
          Online booking is paused. Review every item before opening. You can leave and return through
          Settings.
        </p>
      )}
      <Feedback error={l.error} retry={l.refresh} />
      <ul className="setup-checks">
        {r.checks.map((c) => (
          <li key={c.text}>
            <span>
              <strong>{c.ok ? '✓ Checked' : 'Review'}</strong> {c.text}
            </span>
            {!c.ok && (
              <button onClick={() => move(c.step)} aria-label={'Review ' + c.text}>
                Review
              </button>
            )}
          </li>
        ))}
      </ul>
      {!r.canOpen && (
        <div className="panel stack">
          <b>Hosting approval needed</b>
          <p>
            When the checklist is complete, review the production database login and set
            ALLOW_LIVE_RESERVATIONS to true in your host’s private settings. Deploy the updated settings,
            then return here.
          </p>
          {r.configured && (
            <p>
              Bookings are already enabled in Settings. Pause them there before updating the host to
              avoid opening automatically.
            </p>
          )}
          <a
            href="https://libresuitex.github.io/LibreBarber-Docs/#online/6"
            target="_blank"
            rel="noreferrer"
          >
            Find host settings ↗
          </a>
        </div>
      )}
      {!open && r.canOpen && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            void a.run(async () => {
              const health = await fetch('/health/ready', {
                cache: 'no-store',
                signal: AbortSignal.timeout(9000),
              })
              if (health.status !== 204) throw Error('The installation check failed. Return to step 2.')
              await api('setup-launch', {
                open: true,
                confirmed: true,
                proof,
                deposits,
                approved: deposits,
              })
              finish(true)
            })
          }}
        >
          {r.canDeposit ? (
            <>
              <label className="check">
                <input type="checkbox" checked={deposits} onChange={(e) => enable(e.target.checked)} />
                Also offer {r.demo ? 'simulated ' : ''}GCash deposits during payment review coverage
              </label>
              {deposits && (
                <label className="check">
                  <input required type="checkbox" />I verified {d.shop.merchant} and approve its QR and
                  refund policy.
                </label>
              )}
            </>
          ) : (
            <p>
              Payment is at the shop. GCash requires a PHP deposit, a merchant QR, a policy, payment
              review coverage and permission from your host.
            </p>
          )}
          <label className="check">
            <input required type="checkbox" />I reviewed the public details, prices, hours and
            cancellation rules. I am ready to take {r.demo ? 'demo ' : 'customer '}bookings.
          </label>
          {a.feedback}
          <button className="btn" disabled={!ready || a.busy || !!l.error}>
            {a.busy ? 'Checking…' : r.demo ? 'Open demo bookings' : 'Open online bookings'}
          </button>
        </form>
      )}
      {!done && (
        <button className="btn secondary" onClick={() => void l.refresh()}>
          Check again
        </button>
      )}
      <a href="/">View my website</a>
    </>
  )
}
