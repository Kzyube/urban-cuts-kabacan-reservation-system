import { api, useAction } from '../ui'
import type { StageProps } from './stages'
export function OwnerIdentity({ d, next, refresh }: StageProps) {
  const self = d.team.find((m) => m.id === d.uid)
  const a = useAction()
  if (!self?.owner || !self.active) return <p>Sign in with the verified owner account to continue.</p>
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        const name = String(new FormData(e.currentTarget).get('name')).trim()
        void a.run(async () => {
          if (!name) throw Error('Enter the name your team should see.')
          if (name !== self.name) {
            await api('owner-name', { name, previous: self.name })
            await refresh()
          }
          next()
        })
      }}
    >
      <p>
        You’re signed in as the shop owner. This name appears in your staff workspace and on the booking
        page if you also cut hair.
      </p>
      <label>
        Your display name
        <input name="name" required autoComplete="name" defaultValue={self.name} maxLength={80} />
      </label>
      <div className="panel stack">
        <b>Keep your account private</b>
        <p>
          Use your own email and a unique password. Invite barbers separately in the team step. Anyone
          with your owner login can change payments and staff access.
        </p>
        <label className="check">
          <input type="checkbox" required />I control this account and its recovery email.
        </label>
      </div>
      {a.feedback}
      <button className="btn" disabled={a.busy}>
        {a.busy ? 'Saving…' : 'Confirm owner'}
      </button>
    </form>
  )
}
