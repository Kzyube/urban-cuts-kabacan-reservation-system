'use client'
import { PushSettings } from './push-settings'
import { zoneLabel } from '@/lib/business'
import { hasDirections } from '@/lib/model'
import { labels } from '@/lib/language'
import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check } from '@phosphor-icons/react/dist/ssr/Check'
import { Clock } from '@phosphor-icons/react/dist/ssr/Clock'
import {
  dayOf,
  midnight,
  calendar,
  googleCalendar,
  clock,
  dateLabel,
  maps,
  minute,
  money,
  stateName,
  type Catalog,
  type Visit,
} from '@/lib/model'
import { Move } from './booking'
import { paymentProgress } from '@/lib/payment'
import { WaitlistEntries } from './waitlist'
import { PaymentGuide } from './payment-guide'
import { api, Copy, Dialog, Feedback, LoadState, Shell, useAction, useLoad, message } from './ui'
export type Mine = { visits: Visit[]; guestId?: string; privateToken?: string; now: number }
export function Bookings() {
  const [ready, start] = useState(false),
    [error, fail] = useState(''),
    once = useRef(false)
  const l = useLoad<Catalog>('catalog')
  useEffect(() => {
    if (once.current) return
    once.current = true
    const token = location.hash.slice(1)
    if (!token) {
      start(true)
      return
    }
    api('exchange', { token })
      .then(() => {
        history.replaceState(null, '', '/bookings')
        start(true)
      })
      .catch((e) => fail(message(e)))
  }, [])
  return (
    <Shell narrow>
      {error ? (
        <>
          <Feedback error={error} retry={() => location.reload()} />
          <p>
            Open the original private link or contact the shop to verify your details and replace it.
          </p>
          {l.data && (
            <a className="link" href={l.data.shop.facebook}>
              Contact the shop
            </a>
          )}
        </>
      ) : ready && l.data ? (
        <History c={l.data} />
      ) : (
        <LoadState {...l} />
      )}
    </Shell>
  )
}
export function History({ c, compact = false }: { c: Catalog; compact?: boolean }) {
  const { data, error, refresh } = useLoad<Mine>('mine', {}, compact ? 0 : 15000)
  const [focus, select] = useState(() =>
    typeof window !== 'undefined' ? new URLSearchParams(location.search).get('visit') || '' : '',
  )
  if (!data) return <LoadState error={error} refresh={refresh} />
  const visits = data.visits.filter((v) => !compact || v.linked)
  const chosen = visits.find((v) => v.id === (focus || data.guestId)) || visits[0]
  if (!chosen)
    return (
      <>
        <h2>{compact ? 'Past visits' : 'My bookings'}</h2>
        <p>
          {c.user
            ? 'You have no saved visits yet.'
            : 'Open the private link you saved after booking, or sign in to see your visits. Lost the link? Contact the shop using your original contact details.'}
        </p>
        {!c.user && (
          <>
            <a href="/account" className="btn">
              Sign in
            </a>
            <a className="link" href={c.shop.facebook}>
              Recover a private link
            </a>
          </>
        )}
        {c.shop.reservations && c.services.length ? (
          <a className="btn secondary" href="/book">
            Book a haircut
          </a>
        ) : (
          <a className="btn secondary" href={c.shop.facebook}>
            Ask about walk-ins
          </a>
        )}
      </>
    )
  return (
    <>
      <Feedback error={error} retry={refresh} />
      {(compact || visits.length > 1) && (
        <>
          <h2>{compact ? 'Visit history' : 'My bookings'}</h2>
          {visits.map((v) => (
            <div key={v.id} className="panel stack smallgap">
              <button
                className="row text-left min-h-11"
                onClick={() => {
                  if (compact) location.assign(location.origin + '/bookings?visit=' + v.id)
                  else select(v.id)
                }}
              >
                <span>
                  <b>{v.title}</b>
                  <span className="block caption">
                    {dateLabel(v.starts_at, true)} · {clock(v.starts_at)}
                  </span>
                </span>
                <strong className="text-sm">{stateName(v)}</strong>
              </button>
              <Rebook v={v} />
            </div>
          ))}
        </>
      )}
      {!compact && (
        <Receipt
          key={chosen.id}
          now={data.now}
          v={chosen}
          c={c}
          token={chosen.id === data.guestId ? data.privateToken : undefined}
          refresh={refresh}
        />
      )}
    </>
  )
}
function Rebook({ v }: { v: Visit }) {
  return (
    <a
      className="link"
      href={
        '/book?' +
        new URLSearchParams({
          service: v.service,
          barber: v.barber || v.preferred || '',
          repeat: '1',
          usual: String(Math.floor((Date.parse(v.starts_at) - midnight(dayOf(v.starts_at))) / minute)),
        })
      }
    >
      Book again
    </a>
  )
}
function PaymentProgress({ v }: { v: Visit }) {
  const progress = paymentProgress(v)
  if (!progress) return null
  const labels = [
    { name: 'Submit reference', done: progress.submitted, active: progress.current === 'submit' },
    { name: 'Shop review', done: progress.verified, active: progress.current === 'review' },
    { name: 'Deposit verified', done: progress.verified, active: progress.current === 'verified' },
  ]
  const detail = {
    submit: 'Submit your GCash reference while the hold is active.',
    review: 'The shop is checking your reported payment.',
    verified: 'Your deposit has been recorded.',
    followup: 'The shop needs to follow up on this payment. Contact the shop for help.',
    ended: 'The checkout has ended. Contact the shop if you already paid.',
  }[progress.current]
  return (
    <section className="panel stack smallgap" aria-label="GCash payment progress">
      <h2>Payment progress</h2>
      <ol className="payment-steps">
        {labels.map((step, i) => (
          <li
            key={step.name}
            aria-current={step.active ? 'step' : undefined}
            className={step.done ? 'done' : step.active ? 'active' : ''}
          >
            <span>{step.done ? '✓' : i + 1}</span> {step.name}
          </li>
        ))}
      </ol>
      <p className="caption">{detail}</p>
    </section>
  )
}
function Receipt({
  now,
  v,
  c,
  token,
  refresh,
}: {
  now: number
  v: Visit
  c: Catalog
  token?: string
  refresh: () => Promise<void>
}) {
  const a = useAction(),
    [dialog, set] = useState(''),
    [reference, ref] = useState(''),
    [late, report] = useState(false)
  const [current, tick] = useState(now)
  useEffect(() => {
    const at = Date.now()
    tick(now)
    const i = setInterval(() => tick(now + Date.now() - at), 1000)
    return () => clearInterval(i)
  }, [now])
  const seconds = Math.max(0, Math.ceil((Date.parse(v.hold_until) - current) / 1000)),
    hold = v.state === 'hold' && seconds > 0,
    request = v.state === 'request',
    review = v.state === 'review',
    confirmed = v.state === 'confirmed',
    upcoming = confirmed && v.attendance === 'scheduled' && Date.parse(v.starts_at) > current,
    deadline = Date.parse(v.starts_at) - (v.change_cutoff ?? c.shop.cutoff) * minute,
    editable = upcoming && current <= deadline
  useEffect(() => {
    if (v.state === 'hold' && seconds === 0) void refresh()
  }, [seconds, v.state, refresh])
  const qr = useLoad<{ image: string }>('qr', { id: v.id }, 0, hold && !c.shop.demo)
  const update = (action: string, extra: object = {}) =>
    a.run(async () => {
      await api(action, { id: v.id, ...extra })
      set('')
      await refresh()
    })
  const t = labels(c.shop.profile.language)
  const title = upcoming
    ? t('You’re booked!')
    : (v.state === 'hold' && !hold) || (v.state === 'expired' && v.hold_until)
      ? 'Hold expired'
      : request
        ? t('Awaiting approval')
        : stateName(v)
  return (
    <article className="stack receipt">
      <div aria-live="polite" className={'receipt-head ' + (confirmed ? 'verified' : '')}>
        <span>{confirmed ? <Check size={28} weight="bold" /> : <Clock size={30} />}</span>
        <h1>{title}</h1>
        <div className="eyebrow">
          {review
            ? 'GCash　/　Slot held'
            : request
              ? 'No deposit　/　Slot open'
              : confirmed
                ? stateName(v) + '　/　' + v.code
                : v.code}
        </div>
      </div>
      <PaymentProgress v={v} />
      <div className="panel stack smallgap">
        <strong>{dateLabel(v.starts_at)}</strong>
        <h2>
          {clock(v.starts_at)} – {clock(v.ends_at)}
        </h2>
        <p>
          {v.title} · {v.assigned || v.preference || 'Any available barber'}
        </p>
        <p>{v.duration} min</p>
        {v.balance_method && <p>At the shop · {v.balance_method}</p>}
        {v.policy && (
          <details>
            <summary>Terms at booking</summary>
            <p>{v.policy}</p>
          </details>
        )}
        <hr className="my-2" />
        <div className="row">
          <span>Full price</span>
          <b>{money(v.price)}</b>
        </div>
        {review && (
          <div className="row">
            <span>Deposit under review</span>
            <b>{money(v.deposit)}</b>
          </div>
        )}
        {v.credit > 0 && (
          <div className="row text-green">
            <span>Verified deposit</span>
            <b>{money(v.credit)}</b>
          </div>
        )}
        <div className="row">
          <strong>
            {confirmed
              ? 'Balance at the shop'
              : request
                ? 'Due if approved'
                : 'Balance before verification'}
          </strong>
          <b>{money(v.price - v.credit)}</b>
        </div>
      </div>
      {v.credit > 0 && (
        <button
          className="btn secondary"
          disabled={a.busy}
          onClick={() =>
            void a.run(async () => {
              const { depositReceipt } = await import('@/lib/receipt-pdf')
              const bytes = await depositReceipt(v, c.shop.profile)
              const url = URL.createObjectURL(
                new Blob([Uint8Array.from(bytes).buffer], { type: 'application/pdf' }),
              )
              const link = document.createElement('a')
              link.href = url
              link.download = 'librebarber-deposit-' + v.code + '.pdf'
              link.click()
              setTimeout(() => URL.revokeObjectURL(url), 1000)
            })
          }
        >
          Download deposit receipt (PDF)
        </button>
      )}
      {request && (
        <p>Your time is still open until staff approve it. Save your link and check back here.</p>
      )}
      {review && (
        <p className="info">
          Your slot is protected while staff check GCash. Please don’t send another payment.
        </p>
      )}
      {v.refund_status && (
        <section className="panel stack smallgap" aria-label="Refund status">
          <h2>Refund status</h2>
          <b>
            {
              {
                pending: 'Awaiting shop review',
                processing: 'Processing',
                refunded: 'Refund recorded',
                'no-refund': 'No refund recorded',
              }[v.refund_status]
            }
          </b>
          {v.refund_amount != null && v.refund_amount > 0 && <p>Amount · {money(v.refund_amount)}</p>}
          {v.refund_updated_at && (
            <p className="caption">Updated {dateLabel(v.refund_updated_at, true)}</p>
          )}
          <a className="link" href={c.shop.facebook}>
            Contact the shop about this refund
          </a>
        </section>
      )}
      {v.problem && !v.refund_status && (
        <p className="alert">
          Payment follow-up is open. Please don’t send another payment. Contact the shop to reconcile it.
        </p>
      )}
      {v.reason && <p>{v.reason}</p>}
      {upcoming && (
        <section className="info stack smallgap" aria-label="Arrival details">
          <b>
            {c.shop.profile.name} · {zoneLabel()} time
          </b>
          <p>{c.shop.address}</p>
          <p>
            Show <strong>{v.code}</strong> when you arrive.
          </p>
          {editable ? (
            <p>
              Change or cancel online by {dateLabel(deadline, true)} at {clock(deadline)}.
            </p>
          ) : (
            <p>Online changes have closed. Contact the shop if your plans change.</p>
          )}
          <a href={c.shop.facebook} className="link self-start">
            Contact the shop
          </a>
        </section>
      )}
      {token && <Copy value={location.origin + '/bookings#' + token} />}
      {hold && <PaymentGuide demo={c.shop.demo} expanded />}
      {hold && (
        <div className="panel stack text-center">
          <div className="row">
            <h2>GCash deposit</h2>
            <b className="tabular-nums text-bronze">
              <span aria-label="Hold time remaining">
                {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
              </span>
            </b>
          </div>
          <strong>{v.merchant}</strong>
          <p>
            {money(v.deposit)} now · {money(v.price - v.deposit)} at the shop
          </p>
          {c.shop.demo ? (
            <>
              <div className="demo-qr">
                DEMO
                <br />
                NO PAYMENT
              </div>
              <p>
                Simulation only. Enter a fictional reference such as SIM plus six digits. No money will
                move.
              </p>
            </>
          ) : qr.data ? (
            <>
              <img className="qr" src={qr.data.image} alt="Merchant GCash QR" />
              <a download="librebarber-gcash.png" href={qr.data.image} className="link">
                Save QR
              </a>
            </>
          ) : (
            <LoadState {...qr} />
          )}
          <p>Save your private link before opening GCash. Never share a PIN, password or OTP.</p>
        </div>
      )}
      {v.hold_until && !hold && !review && !confirmed && !v.claim && !late && (
        <button className="btn secondary" onClick={() => report(true)}>
          I already paid
        </button>
      )}
      {(hold || (late && !v.claim)) && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            void update('claim', { reference })
          }}
        >
          {!hold && <p>This report opens a payment case. It does not reclaim a slot.</p>}
          <label>
            GCash transaction reference
            <input
              required
              minLength={4}
              maxLength={40}
              value={reference}
              onChange={(e) => ref(e.target.value)}
              autoComplete="off"
            />
          </label>
          <button className="btn" disabled={a.busy}>
            Submit payment reference
          </button>
        </form>
      )}
      {a.feedback}
      {v.proposed_at && (request || upcoming || (v.state === 'expired' && v.problem)) && (
        <div className="info stack">
          <b>Staff proposed another time</b>
          <p>
            {dateLabel(v.proposed_at)} · {clock(v.proposed_at)} · {v.proposal || 'Any available barber'}
          </p>
          <button disabled={a.busy} className="btn" onClick={() => update('accept')}>
            Accept proposed visit
          </button>
        </div>
      )}
      {upcoming && (
        <>
          <a
            className="btn secondary"
            download="librebarber.ics"
            href={
              'data:text/calendar;charset=utf-8,' +
              encodeURIComponent(calendar(v, c.shop.profile, c.shop.address))
            }
          >
            Add to Apple Calendar or Outlook (.ics)
          </a>
          <a
            className="btn secondary"
            target="_blank"
            rel="noreferrer"
            href={googleCalendar(v, c.shop.profile.name, c.shop.address)}
          >
            Add to Google Calendar
          </a>
          <p className="caption">Calendar copies won’t update automatically. Check here for changes.</p>
          {hasDirections(c.shop) && (
            <a className="link" href={maps(c.shop)}>
              Get directions
            </a>
          )}
        </>
      )}
      {(hold || request || review || v.problem) && (
        <button className="btn secondary" onClick={refresh}>
          Refresh status
        </button>
      )}
      {(editable || request || hold) && (
        <div className="flex gap-6 justify-center">
          {!hold && (
            <button className="link" onClick={() => set('move')}>
              Reschedule
            </button>
          )}
          <button className="link" onClick={() => set('cancel')}>
            {request ? 'Withdraw request' : hold ? 'Release hold' : 'Cancel booking'}
          </button>
        </div>
      )}
      {upcoming && !editable && <p>The online change deadline has passed. Contact the shop for help.</p>}
      {c.user && !v.linked && (
        <button className="link" onClick={() => update('link')}>
          Save to my account
        </button>
      )}
      {!hold && !request && !review && !upcoming && <Rebook v={v} />}
      <a href={c.shop.facebook} className="link">
        {review || v.problem ? 'Get help with my payment' : 'Contact the shop'}
      </a>
      {dialog === 'move' && (
        <Dialog title="Reschedule" close={() => set('')}>
          <Move
            c={c}
            v={v}
            done={async () => {
              set('')
              await refresh()
            }}
          />
        </Dialog>
      )}
      {dialog === 'cancel' && (
        <Dialog
          title={
            request ? 'Withdraw this request?' : hold ? 'Release this hold?' : 'Cancel this booking?'
          }
          close={() => set('')}
        >
          <div className="stack">
            <p>
              {request
                ? 'Your request will be withdrawn. You can choose another time whenever you’re ready.'
                : hold
                  ? 'The hold will end and the time will become available to other guests.'
                  : 'Your booking will be cancelled and the time will become available to other guests.'}
            </p>
            {v.credit > 0 && <p>Your verified deposit will go to the owner for review.</p>}
            {a.feedback}
            <button className="btn" disabled={a.busy} onClick={() => update('cancel')}>
              Confirm {request ? 'withdrawal' : 'cancellation'}
            </button>
            <button className="btn secondary" onClick={() => set('')}>
              Go back
            </button>
          </div>
        </Dialog>
      )}
    </article>
  )
}
export function Account({ staff = false }: { staff?: boolean }) {
  const router = useRouter()
  const [opening, transition] = useTransition()
  const l = useLoad<Catalog>('catalog'),
    a = useAction(),
    [mode, modeSet] = useState('login'),
    [email, mail] = useState(''),
    [password, pwd] = useState(''),
    handled = useRef(false)
  useEffect(() => {
    if (handled.current) return
    handled.current = true
    const params = new URLSearchParams(location.hash.slice(1)),
      hash = params.get('hash'),
      type = params.get('type')
    if (hash)
      void a.run(async () => {
        await api('recover', { hash, type })
        history.replaceState(null, '', location.pathname)
        modeSet(type === 'signup' ? 'login' : 'password')
        await l.refresh()
      })
    // The email token is consumed only once on entry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const c = l.data
  if (!c)
    return (
      <Shell narrow>
        <LoadState {...l} />
      </Shell>
    )
  const title =
    mode === 'signup'
      ? 'Create account'
      : mode === 'reset'
        ? 'Reset password'
        : mode === 'password'
          ? 'Set a new password'
          : staff
            ? 'Staff sign-in'
            : 'Sign in'
  const logout = () =>
    a.run(async () => {
      await api('logout')
      location.assign(staff ? '/staff/login' : '/account')
    })
  return (
    <Shell narrow>
      <div className="eyebrow">{staff ? 'Staff access' : 'My account'}</div>
      {c.user && mode !== 'password' ? (
        <>
          <h1>{staff ? 'Staff access' : 'Your account'}</h1>
          {staff ? (
            c.role === 'customer' ? (
              <p>An invitation or active shift is required. Contact the owner.</p>
            ) : (
              <a className="btn" href="/staff/calendar">
                Open calendar
              </a>
            )
          ) : (
            <>
              <form
                className="panel stack"
                onSubmit={(e) => {
                  e.preventDefault()
                  const data = Object.fromEntries(new FormData(e.currentTarget))
                  void a.run(async () => {
                    await api('profile', data)
                    await l.refresh()
                  }, 'Contact details saved.')
                }}
              >
                <label>
                  Name
                  <input name="name" defaultValue={c.profile?.name} required />
                </label>
                <label>
                  Mobile number
                  <input type="tel" required name="phone" defaultValue={c.profile?.phone} />
                </label>
                <label>
                  Contact preference
                  <select name="preference" defaultValue={c.profile?.preference}>
                    <option>Phone</option>
                    <option>Facebook</option>
                  </select>
                </label>
                <button className="btn" disabled={a.busy}>
                  Save contact details
                </button>
              </form>
              <a className="btn secondary" href="/bookings">
                My bookings
              </a>
            </>
          )}
          {a.feedback}
          <div className="row">
            <button className="link" onClick={() => modeSet('password')}>
              Change password
            </button>
            <button className="link" onClick={logout}>
              Sign out
            </button>
          </div>
          {!staff && <PushSettings />}
          {!staff && <WaitlistEntries />}
          {!staff && <History compact c={c} />}
        </>
      ) : (
        <>
          <h1>{title}</h1>
          <p>
            {staff
              ? 'Use your individual invitation or staff account.'
              : 'Your account is optional. You can always book as a guest.'}
          </p>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              void a.run(async () => {
                const result = await api<{ message?: string; setup?: boolean }>(mode, {
                  email,
                  password,
                  staff,
                })
                if (result.message) {
                  a.say(result.message)
                  return
                }
                if (staff)
                  transition(() => router.replace(result.setup ? '/staff/setup' : '/staff/calendar'))
                else {
                  pwd('')
                  modeSet('login')
                  await l.refresh()
                }
              })
            }}
          >
            {mode !== 'password' && (
              <label>
                Email address
                <input
                  type="email"
                  value={email}
                  onChange={(e) => mail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </label>
            )}
            {mode !== 'reset' && (
              <label>
                Password
                <input
                  type="password"
                  value={password}
                  onChange={(e) => pwd(e.target.value)}
                  minLength={10}
                  required
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                />
                <span className="caption">At least 10 characters</span>
              </label>
            )}
            {a.feedback}
            <button className="btn" disabled={a.busy || opening} aria-busy={a.busy || opening}>
              {opening
                ? 'Opening calendar…'
                : a.busy
                  ? 'Please wait…'
                  : mode === 'reset'
                    ? 'Request recovery link'
                    : title}
            </button>
          </form>
          <div className="row">
            {mode !== 'login' ? (
              <button className="link" onClick={() => modeSet('login')}>
                Back to sign in
              </button>
            ) : (
              <>
                {!staff && (
                  <button className="link" onClick={() => modeSet('signup')}>
                    Create account
                  </button>
                )}
                <button className="link" onClick={() => modeSet('reset')}>
                  Forgot password?
                </button>
              </>
            )}
          </div>
          {c.shop.demo && (
            <p className="info">
              Local demo only. Use fictional details. No emails or payments are sent.
            </p>
          )}
        </>
      )}
    </Shell>
  )
}
