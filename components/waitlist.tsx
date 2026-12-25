'use client'
import { useState } from 'react'
import { clock, dateLabel, midnight } from '@/lib/model'
import { api, LoadState, useAction, useLoad } from './ui'

export function WaitlistJoin({
  user,
  day,
  service,
  barber,
}: {
  user: boolean
  day: string
  service: string
  barber: string
}) {
  const a = useAction()
  const [joined, setJoined] = useState(false)
  const [email, setEmail] = useState('')
  return (
    <div className="stack smallgap">
      <b>Wait for a time on this date</b>
      <span className="caption">
        Join the waitlist for this haircut and date. A place is not reserved yet.
      </span>
      {!user ? (
        <a className="link" href="/account">
          Sign in to join the waitlist
        </a>
      ) : joined ? (
        <span className="success" role="status">
          Added to your waitlist. View it in Account.
        </span>
      ) : (
        <>
          <label>
            Email for an opening alert (optional)
            <input
              type="email"
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <button
            className="btn secondary small"
            disabled={a.busy}
            onClick={() =>
              void a.run(async () => {
                await api('waitjoin', { day, service, barber, email })
                setJoined(true)
              })
            }
          >
            Join waitlist
          </button>
          <span className="caption">Email alerts require the shop’s email delivery setup.</span>
        </>
      )}
      {a.feedback}
    </div>
  )
}

type Entry = {
  id: string
  day: string
  title: string
  service: string
  barber: string | null
  closed: boolean
}
type Alert = {
  id: string
  starts_at: string
  expires_at: string
  service: string
  barber: string | null
  title: string
}
export function WaitlistEntries() {
  const l = useLoad<{ entries: Entry[]; alerts: Alert[] }>('waitlist', {}, 30000),
    a = useAction()
  return (
    <section className="panel stack">
      <h2>My waitlist</h2>
      {l.data?.alerts.map((alert) => (
        <div className="info stack smallgap" key={alert.id}>
          <b>A time opened up</b>
          <span>
            {alert.title} · {dateLabel(alert.starts_at, true)} at {clock(alert.starts_at)}
          </span>
          <p className="caption">
            Book by {dateLabel(alert.expires_at, true)} at {clock(alert.expires_at)}. The time is
            confirmed through the usual booking flow.
          </p>
          <a
            className="btn small"
            href={
              '/book?' +
              new URLSearchParams({
                service: alert.service,
                barber: alert.barber || '',
                time: alert.starts_at,
                offer: alert.id,
              })
            }
          >
            Book this time
          </a>
          <button
            className="link"
            disabled={a.busy}
            onClick={() =>
              void a.run(async () => {
                await api('waitdismiss', { id: alert.id })
                await l.refresh()
              })
            }
          >
            Dismiss alert
          </button>
        </div>
      ))}
      {!l.data ? (
        <LoadState {...l} />
      ) : !l.data.entries.length ? (
        <p className="caption">You have no upcoming waitlist entries.</p>
      ) : (
        l.data.entries.map((entry) => (
          <div className="row flex-wrap" key={entry.id}>
            <span>
              <b>{entry.title}</b> · {dateLabel(midnight(entry.day), true)}
              {entry.barber && <span className="caption block">{entry.barber}</span>}
              {entry.closed && (
                <span className="caption block">The shop is closed that day. Choose another date.</span>
              )}
            </span>
            {entry.closed && (
              <a
                className="link"
                href={
                  '/book?' +
                  new URLSearchParams({
                    service: entry.service,
                    barber: entry.barber || '',
                  })
                }
              >
                Find another time
              </a>
            )}
            <button
              className="link"
              disabled={a.busy}
              onClick={() =>
                void a.run(async () => {
                  await api('waitleave', { id: entry.id })
                  await l.refresh()
                })
              }
            >
              Leave waitlist
            </button>
          </div>
        ))
      )}
      {a.feedback}
    </section>
  )
}
