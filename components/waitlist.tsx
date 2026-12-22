'use client'
import { useState } from 'react'
import { dateLabel, midnight } from '@/lib/model'
import { api, Feedback, LoadState, useAction, useLoad } from './ui'

export function WaitlistJoin({ user, day, service, barber }: {
  user: boolean
  day: string
  service: string
  barber: string
}) {
  const a = useAction()
  const [joined, setJoined] = useState(false)
  return (
    <div className="stack smallgap">
      <b>Wait for a time on this date</b>
      <span className="caption">Join the waitlist for this haircut and date. A place is not reserved yet.</span>
      {!user ? (
        <a className="link" href="/account">Sign in to join the waitlist</a>
      ) : joined ? (
        <span className="success" role="status">Added to your waitlist. View it in Account.</span>
      ) : (
        <button className="btn secondary small" disabled={a.busy} onClick={() => void a.run(async () => {
          await api('waitjoin', { day, service, barber })
          setJoined(true)
        })}>Join waitlist</button>
      )}
      {a.feedback}
    </div>
  )
}

type Entry = { id: string; day: string; title: string; barber: string | null }
export function WaitlistEntries() {
  const l = useLoad<{ entries: Entry[] }>('waitlist'), a = useAction()
  return (
    <section className="panel stack">
      <h2>My waitlist</h2>
      {!l.data ? <LoadState {...l} /> : !l.data.entries.length ? (
        <p className="caption">You have no upcoming waitlist entries.</p>
      ) : l.data.entries.map((entry) => (
        <div className="row flex-wrap" key={entry.id}>
          <span><b>{entry.title}</b> · {dateLabel(midnight(entry.day), true)}
            {entry.barber && <span className="caption block">{entry.barber}</span>}
          </span>
          <button className="link" disabled={a.busy} onClick={() => void a.run(async () => {
            await api('waitleave', { id: entry.id })
            await l.refresh()
          })}>Leave waitlist</button>
        </div>
      ))}
      {a.feedback}
    </section>
  )
}
