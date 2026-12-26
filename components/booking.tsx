'use client'
import { loadChoices, saveChoices } from './booking-draft'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { labels } from '@/lib/language'
import { paymentChoices, zoneName, zoneLabel } from '@/lib/business'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft } from '@phosphor-icons/react/dist/ssr/ArrowLeft'
import { CalendarBlank } from '@phosphor-icons/react/dist/ssr/CalendarBlank'
import {
  type Catalog,
  type Visit,
  addDay,
  clock,
  dateLabel,
  dayOf,
  midnight,
  minute,
  money,
  normalizePhone,
} from '@/lib/model'
import { api, ApiError, Arrow, Feedback, LoadState, Shell, Terms, useAction, useLoad } from './ui'
import { WaitlistJoin } from './waitlist'
import { PaymentGuide } from './payment-guide'
type Times = {
  times: string[]
  next: string
  suggestions: string[]
  day: string
  closed: boolean
  gcash: boolean
  now: number
}
type TimeProps = {
  c: Catalog
  service: string
  barber: string
  day: string
  onDay: (s: string) => void
  value: string
  pick: (s: string) => void
  usual?: number
  offer?: string
  visit?: Visit
  onCoverage?: (b: boolean) => void
}
export function Times({
  c,
  service,
  barber,
  day,
  onDay,
  value,
  pick,
  visit,
  usual,
  offer,
  onCoverage,
}: TimeProps) {
  const max = addDay(c.today, c.shop.days - 1)
  const duration = visit?.duration ?? c.services.find((s) => s.id === service)?.duration ?? 0
  const { data, error, refresh } = useLoad<Times>(
    'slots',
    { day, service, barber, id: visit?.id, offer },
    15000,
  )
  const manual = useAction()
  const date = useRef<HTMLInputElement>(null)
  const first = addDay(
    c.today,
    Math.max(
      0,
      Math.min(c.shop.days - 5, Math.round((midnight(day) - midnight(c.today)) / 86400000) - 2),
    ),
  )
  const [expanded, expand] = useState<number[]>([])
  const [changed, setChanged] = useState(false)
  const [suggested, setSuggested] = useState('')
  useEffect(() => {
    if (data) onCoverage?.(data.gcash)
  }, [data, onCoverage])
  useEffect(() => {
    if (data && value && !data.times.includes(value)) {
      setChanged(true)
      pick('')
    }
  }, [data, value, pick])
  useEffect(() => {
    if (!suggested || data?.day !== day) return
    if (data.times.includes(suggested)) {
      setChanged(false)
      pick(suggested)
    } else setChanged(true)
    setSuggested('')
  }, [data, day, pick, suggested])
  const select = (d: string) => {
    if (d >= c.today && d <= max) {
      onDay(d)
      pick('')
      setChanged(false)
      expand([])
    }
  }
  const availableTimes = (data?.times || []).filter(
    (t) => !visit || Date.parse(t) !== Date.parse(visit.starts_at),
  )
  const target = visit
    ? midnight(day) + Date.parse(visit.starts_at) - midnight(dayOf(visit.starts_at))
    : usual !== undefined
      ? midnight(day) + usual * minute
      : 0
  const alternatives = target
    ? [...availableTimes]
        .sort((a, b) => Math.abs(Date.parse(a) - target) - Math.abs(Date.parse(b) - target))
        .slice(0, visit ? 3 : 1)
    : []
  const groups = [
    availableTimes.filter((s) => Date.parse(s) < midnight(day) + 720 * minute),
    availableTimes.filter((s) => Date.parse(s) >= midnight(day) + 720 * minute),
  ]
  return (
    <div className="stack">
      <div className="row">
        <label className="flex gap-2 items-center font-semibold relative min-h-11 cursor-pointer date-open">
          <CalendarBlank size={20} />
          {new Date(midnight(day)).toLocaleString('en-US', {
            month: 'long',
            year: 'numeric',
            timeZone: zoneName(),
          })}
          <input
            className="picker"
            aria-label="Calendar date"
            type="date"
            ref={date}
            min={c.today}
            max={max}
            value={day}
            onClick={() => {
              try {
                date.current?.showPicker?.()
              } catch {
                date.current?.focus()
              }
            }}
            onChange={(e) => select(e.target.value)}
          />
        </label>
        <div className="flex">
          <button
            className="icon"
            aria-label="Previous dates"
            disabled={day <= c.today}
            onClick={() => select(addDay(day, -5) < c.today ? c.today : addDay(day, -5))}
          >
            <ArrowLeft size={20} />
          </button>
          <button
            className="icon"
            aria-label="Next dates"
            disabled={day >= max}
            onClick={() => select(addDay(day, 5) > max ? max : addDay(day, 5))}
          >
            <Arrow />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-5 gap-2">
        {Array.from({ length: Math.min(5, c.shop.days) }, (_, i) => addDay(first, i)).map((d) => (
          <button
            className="day"
            aria-pressed={day === d}
            key={d}
            aria-label={dateLabel(d)}
            onClick={() => select(d)}
          >
            {dateLabel(d, true).slice(0, 3)}
            <b>{Number(d.slice(-2))}</b>
          </button>
        ))}
      </div>
      <div className="row">
        <span className="caption" role="status">
          {data ? 'Availability checked at ' + clock(data.now) : 'Checking availability'}
        </span>
        <button className="link" disabled={manual.busy} onClick={() => void manual.run(refresh)}>
          {manual.busy ? 'Refreshing…' : 'Refresh times'}
        </button>
      </div>
      {changed && (
        <p className="alert" role="status">
          Your selected time became unavailable. Please choose another.
        </p>
      )}
      {error ? (
        <Feedback error={error} retry={refresh} />
      ) : !data ? (
        <LoadState error="" refresh={refresh} />
      ) : !availableTimes.length ? (
        <div className="info stack">
          <b>
            {data.closed
              ? 'The shop is closed on this date.'
              : visit
                ? 'No other times on this date.'
                : 'No times left for this selection.'}
          </b>
          {!!data.suggestions.length && (
            <div className="stack smallgap">
              <span className="caption">Next available options</span>
              {data.suggestions.map((option) => (
                <button
                  key={option}
                  className="link self-start"
                  onClick={() => {
                    setSuggested(option)
                    onDay(dayOf(option))
                    pick('')
                  }}
                >
                  {dateLabel(option, true)} · {clock(option)}
                </button>
              ))}
            </div>
          )}
          {data.next ? (
            <button className="link" onClick={() => select(data.next)}>
              Next free date · {dateLabel(data.next, true)}
            </button>
          ) : visit && day < max ? (
            <button className="link" onClick={() => select(addDay(day, 1))}>
              Try next date
            </button>
          ) : (
            <span>Try another barber or date.</span>
          )}
          {!data.next && day !== c.today && (
            <button className="link" onClick={() => select(c.today)}>
              Check from today
            </button>
          )}
          {!visit && c.shop.reservations && (
            <WaitlistJoin
              key={day + service + barber}
              user={c.user}
              day={day}
              service={service}
              barber={barber}
            />
          )}
        </div>
      ) : (
        <>
          {!value && !visit && (
            <div className="info row flex-wrap">
              <span>
                <b>Earliest available</b> · {clock(data.times[0])}
              </span>
              <button
                className="btn small"
                onClick={() => {
                  setChanged(false)
                  pick(data.times[0])
                }}
              >
                Choose this time
              </button>
            </div>
          )}
          {!!alternatives.length && (visit || !value) && (
            <div className="info stack smallgap">
              <b>
                {visit ? 'Closest alternatives' : 'Closest to your previous time · ' + clock(target)}
              </b>
              <div className="times">
                {alternatives.map((t) => (
                  <button key={t} className="time" aria-pressed={value === t} onClick={() => pick(t)}>
                    {clock(t)}
                  </button>
                ))}
              </div>
            </div>
          )}
          {value && !data.times.includes(value) && (
            <Feedback error="This time just became unavailable. Choose another time." />
          )}
          {groups.map(
            (group, i) =>
              group.length > 0 && (
                <div className="stack smallgap" key={i}>
                  <div className="row">
                    <b>{labels(c.shop.profile.language)(i ? 'Afternoon' : 'Morning')}</b>
                    <span className="caption">
                      {zoneLabel() === 'Manila' ? 'Philippine' : zoneLabel()} time
                    </span>
                  </div>
                  <div className="times">
                    {group
                      .filter((t, n) => expanded.includes(i) || n < 6 || t === value)
                      .map((t) => (
                        <button
                          className="time"
                          key={t}
                          aria-pressed={value === t}
                          onClick={() => {
                            setChanged(false)
                            pick(t)
                          }}
                        >
                          {clock(t)}
                        </button>
                      ))}
                  </div>
                  {group.length > 6 && (
                    <button
                      className="link self-start"
                      aria-expanded={expanded.includes(i)}
                      onClick={() =>
                        expand((old) => (old.includes(i) ? old.filter((n) => n !== i) : [...old, i]))
                      }
                    >
                      {expanded.includes(i) ? 'Fewer' : 'More'} {i ? 'afternoon' : 'morning'} times
                    </button>
                  )}
                </div>
              ),
          )}
          {value && data.times.includes(value) && (
            <div className="row info">
              <span>
                <b>
                  {clock(value)} – {clock(Date.parse(value) + duration * minute)}
                </b>
                <span className="caption block">
                  {duration} minute haircut · {zoneLabel() === 'Manila' ? 'Philippine' : zoneLabel()}{' '}
                  time
                </span>
              </span>
              <button className="link" onClick={() => pick('')}>
                Clear
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
export function Barber({
  c,
  service,
  value,
  pick,
  all = false,
}: {
  c: Catalog
  service: string
  value: string
  pick: (s: string) => void
  all?: boolean
}) {
  const team = c.team.filter(
    (m) => m.skills.includes(service) && m.active !== false && m.barber !== false,
  )
  const [show, setShow] = useState(false)
  const preview = useLoad<{ previews: { id: string; next: string | null }[] }>(
    'barberpreview',
    { service },
    0,
    show && team.length > 0,
  )
  return (
    <div className="stack smallgap">
      <label>
        {labels(c.shop.profile.language)('Barber')}
        {team.length === 1 && !all ? (
          <span className="info mt-2 block">{team[0].name} · Only eligible barber</span>
        ) : (
          <select value={value} onChange={(e) => pick(e.target.value)}>
            <option value="">{labels(c.shop.profile.language)('Any available barber')}</option>
            {team.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        )}
      </label>
      {!!team.length && (
        <details onToggle={(e) => setShow(e.currentTarget.open)}>
          <summary className="link">Explore barber availability</summary>
          {show &&
            (!preview.data ? (
              <LoadState {...preview} />
            ) : (
              <div className="stack smallgap">
                {team.map((m) => {
                  const next = preview.data?.previews.find((p) => p.id === m.id)?.next
                  return (
                    <div className="info stack smallgap" key={m.id}>
                      <b>{m.name}</b>
                      <span className="caption">
                        Services ·{' '}
                        {c.services
                          .filter((s) => m.skills.includes(s.id))
                          .map((s) => s.name)
                          .join(', ')}
                      </span>
                      <span>
                        {next
                          ? 'Next available · ' + dateLabel(next, true) + ' at ' + clock(next)
                          : 'No times in the next 7 days'}
                      </span>
                      <button type="button" className="link self-start" onClick={() => pick(m.id)}>
                        {value === m.id ? 'Selected' : 'Choose ' + m.name}
                      </button>
                    </div>
                  )
                })}
              </div>
            ))}
        </details>
      )}
    </div>
  )
}
export function Move({
  c,
  v,
  propose,
  done,
}: {
  c: Catalog
  v: Visit
  propose?: boolean
  done: () => Promise<void>
}) {
  const [day, setDay] = useState(dayOf(v.starts_at) < c.today ? c.today : dayOf(v.starts_at)),
    [time, pick] = useState(''),
    [barber, set] = useState(v.preferred || ''),
    a = useAction()
  return (
    <div className="stack">
      <p>
        {v.title} · {v.duration} min · {money(v.price)}
      </p>
      <Barber
        c={c}
        service={v.service}
        value={barber}
        pick={(s) => {
          set(s)
          pick('')
        }}
        all
      />
      <Times
        c={c}
        day={day}
        onDay={setDay}
        service={v.service}
        barber={barber}
        value={time}
        pick={pick}
        visit={v}
      />
      {a.feedback}
      <button
        className="btn"
        disabled={!time || a.busy}
        onClick={() =>
          a.run(async () => {
            await api(propose ? 'propose' : 'move', { id: v.id, time, barber })
            await done()
          })
        }
      >
        {propose ? 'Propose for customer approval' : 'Save new time'}
      </button>
    </div>
  )
}
export function Book() {
  const l = useLoad<Catalog>('catalog')
  return (
    <Shell>
      {!l.data ? (
        <LoadState {...l} />
      ) : !l.data.shop.reservations || !l.data.services.length ? (
        <div className="narrow stack">
          <h1>{l.data.shop.reservations ? 'No haircuts listed yet' : 'Reservations are paused'}</h1>
          <p>Contact the shop to ask about walk-ins or check an existing booking below.</p>
          <a className="btn secondary" href="/bookings">
            View my bookings
          </a>
          <a className="link" href={l.data.shop.facebook}>
            Contact the shop
          </a>
        </div>
      ) : (
        <Wizard c={l.data} />
      )}
    </Shell>
  )
}
function Wizard({ c }: { c: Catalog }) {
  const t = labels(c.shop.profile.language)
  const router = useRouter()
  const [navigating, transition] = useTransition()
  const params = new URLSearchParams(location.search),
    requested = params.get('time') || '',
    requestedMs = Date.parse(requested),
    validTime =
      Number.isFinite(requestedMs) &&
      requestedMs > c.now &&
      dayOf(requestedMs) >= c.today &&
      dayOf(requestedMs) < addDay(c.today, c.shop.days),
    repeat = params.get('repeat') === '1' && c.services.some((s) => s.id === params.get('service')),
    usual =
      repeat && /^\d{1,4}$/.test(params.get('usual') || '') && Number(params.get('usual')) < 1440
        ? Number(params.get('usual'))
        : undefined,
    initial =
      c.services.find((s) => s.id === params.get('service')) ||
      c.services.find((s) => c.team.find((m) => m.id === params.get('barber'))?.skills.includes(s.id)) ||
      c.services[0]
  const [draft, offerDraft] = useState(() => (!location.search ? loadChoices(c) : null))
  const favoriteKey = 'librebarber:favorite:' + (c.uid || 'guest')
  const [favorite, remember] = useState(() => {
    try {
      const id = localStorage.getItem(favoriteKey)
      return c.team.find((m) => m.id === id)?.id || ''
    } catch {
      return ''
    }
  })
  function saveFavorite(id: string) {
    try {
      if (id) localStorage.setItem(favoriteKey, id)
      else localStorage.removeItem(favoriteKey)
      remember(id)
      a.fail('')
    } catch {
      a.fail('This browser blocked saving your favorite. You can still choose a barber.')
    }
  }
  const methods = paymentChoices(c.shop.profile.payment)
  const [method, setMethod] = useState(methods[0])
  const [service, setService] = useState(initial.id),
    [choice, setChoice] = useState(params.get('barber') ?? favorite),
    [step, setStep] = useState(validTime || repeat ? 2 : 1),
    [day, onDay] = useState(validTime ? dayOf(requestedMs) : c.today),
    [time, pick] = useState(validTime ? requested : ''),
    [name, setName] = useState(c.profile?.name || ''),
    [phone, setPhone] = useState(c.profile?.phone || ''),
    [remind, setRemind] = useState(false),
    [email, setEmail] = useState(''),
    [mode, setMode] = useState(c.gcash ? 'hold' : 'request'),
    [coverage, setCoverage] = useState(c.gcash)
  const s = c.services.find((s) => s.id === service) ?? c.services[0],
    team = c.team.filter((m) => m.skills.includes(s.id)),
    barber = (team.length === 1 ? team[0] : team.find((m) => m.id === choice))?.id || '',
    offer =
      service === params.get('service') &&
      barber === params.get('barber') &&
      day === dayOf(validTime ? requestedMs : c.now)
        ? params.get('offer') || undefined
        : undefined,
    needsOfferSignIn = !!offer && !c.user,
    preferred = team.find((m) => m.id === barber)?.name || 'Any available barber'
  const gcash = coverage && s.deposit > 0 && (!time || Date.parse(time) > c.now + c.shop.hold * minute),
    hold = gcash && mode === 'hold',
    a = useAction(),
    key = useRef({ signature: '', id: '' })
  useEffect(() => {
    if (step > 1 && !offer) saveChoices({ service: s.id, barber, day })
  }, [step, s.id, barber, day, offer])
  const title = useRef<HTMLHeadingElement>(null)
  const previousStep = useRef(step)
  useEffect(() => {
    if (step !== previousStep.current) title.current?.focus({ preventScroll: true })
    previousStep.current = step
  }, [step])
  const go = (n: number) => {
    offerDraft(null)
    if (n === 1) saveChoices()
    a.fail('')
    setStep(n)
    window.scrollTo({ top: 0 })
  }
  const date =
    time &&
    dateLabel(time, true) + ' · ' + clock(time) + ' – ' + clock(Date.parse(time) + s.duration * minute)
  async function express() {
    const read = (day: string) => api<Times>('slots', { day, service: s.id, barber })
    let result = await read(c.today)
    if (!result.times.length && result.suggestions.length)
      result = { ...result, day: dayOf(result.suggestions[0]), times: result.suggestions }
    if (!result.times.length)
      throw Error('No opening found. Choose another barber or see available times to join the waitlist.')
    onDay(result.day)
    pick(result.times[0])
    setCoverage(result.gcash)
    go(3)
  }
  async function send() {
    if (!name.trim()) throw Error('Enter your name or the guardian’s name.')
    if (!normalizePhone(phone))
      throw Error('Enter your country code and number, or a Philippine 09 number.')
    const body = {
      service: s.id,
      barber,
      time,
      name,
      phone,
      method,
      revision: c.shop.revision,
      currency: c.shop.profile.currency,
      zone: c.shop.profile.zone,
      mode: hold ? 'hold' : 'request',
      offer: time === requested ? offer : undefined,
      price: s.price,
      deposit: s.deposit,
      duration: s.duration,
      cleanup: s.cleanup,
      reminderEmail: remind ? email : '',
    }
    if (!navigator.onLine) throw Error('Reconnect to submit. Your details are still here.')
    saveChoices()
    const signature = JSON.stringify(body)
    if (key.current.signature !== signature) key.current = { signature, id: crypto.randomUUID() }
    try {
      // The booking response already installs the guest cookie. Only shared links need exchange.
      await api('book', { ...body, key: key.current.id })
      transition(() => router.replace('/bookings'))
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setStep(2)
        pick('')
        window.scrollTo(0, 0)
      }
      throw e
    }
  }
  return (
    <div className="wizard">
      <div className="stack">
        <ol className="booking-steps" aria-label="Booking progress">
          {[t('Haircut'), t('Time'), t('Review')].map((label, index) => (
            <li
              key={label}
              aria-current={step === index + 1 ? 'step' : undefined}
              className={step > index + 1 ? 'complete' : ''}
            >
              {step > index + 1 ? (
                <button
                  className="step-back"
                  disabled={a.busy || navigating}
                  onClick={() => go(index + 1)}
                  aria-label={'Return to ' + label}
                >
                  <span aria-hidden="true">✓</span>
                  {label}
                </button>
              ) : (
                <>
                  <span>{index + 1}</span>
                  {label}
                </>
              )}
            </li>
          ))}
        </ol>
        <p className="caption" aria-live="polite">
          {c.shop.profile.language === 'fil' ? 'Hakbang' : 'Step'} {step} / 3 ·{' '}
          {step === 1
            ? t('Choose a haircut')
            : step === 2
              ? time
                ? date
                : t('Pick a time')
              : t('Check details before sending')}
        </p>
        <h1 ref={title} tabIndex={-1}>
          {[t('Choose a haircut'), t('Pick a time'), t('Review & book')][step - 1]}
        </h1>
        {draft && step === 1 && !a.busy && (
          <div className="info stack smallgap">
            <strong>Resume your selection?</strong>
            <p>
              {c.services.find((item) => item.id === draft.service)?.name} · {dateLabel(draft.day)}.
              Choose a time from the latest availability.
            </p>
            <div className="row">
              <button
                className="link"
                onClick={() => {
                  setService(draft.service)
                  setChoice(draft.barber)
                  onDay(draft.day)
                  pick('')
                  go(2)
                }}
              >
                Resume
              </button>
              <button
                className="link"
                onClick={() => {
                  saveChoices()
                  offerDraft(null)
                }}
              >
                Discard
              </button>
            </div>
          </div>
        )}
        {step === 1 ? (
          <fieldset className="stack min-w-0" disabled={a.busy}>
            {!!c.shop.profile.branches.length && (
              <details className="info stack">
                <summary>Booking at {c.shop.profile.location}</summary>
                {c.shop.profile.branches.map((branch) => (
                  <a key={branch.url} className="link block" href={branch.url} rel="noreferrer">
                    Book at {branch.name}
                  </a>
                ))}
              </details>
            )}
            {params.get('repeat') === '1' && !repeat && (
              <p className="info">
                Your previous service is no longer listed. Choose a new haircut below.
              </p>
            )}
            <p>{c.shop.profile.inclusion}</p>
            <div className="stack smallgap">
              {c.services.map((item) => (
                <label className="choice" key={item.id}>
                  <input
                    type="radio"
                    name="haircut"
                    checked={service === item.id}
                    onChange={() => {
                      setService(item.id)
                      pick('')
                    }}
                  />
                  <span className="grow">
                    <b>{item.name}</b>
                    <span className="caption block">
                      {item.chair === 'adult' ? 'Adult' : 'Kids’'} chair　·　{item.duration} min
                    </span>
                  </span>
                  <strong>{money(item.price)}</strong>
                </label>
              ))}
            </div>
            <Barber
              c={c}
              service={service}
              value={barber}
              pick={(s) => {
                setChoice(s)
                pick('')
              }}
            />
            {(barber || favorite) && (
              <div className="row flex-wrap">
                {barber && barber !== favorite && (
                  <button type="button" className="link" onClick={() => saveFavorite(barber)}>
                    Save {preferred} as favorite on this device
                  </button>
                )}
                {favorite && (
                  <button type="button" className="link" onClick={() => saveFavorite('')}>
                    Remove favorite · {c.team.find((m) => m.id === favorite)?.name}
                  </button>
                )}
              </div>
            )}
            <p className="caption">
              {team.length
                ? 'Choose a name if you have a favorite.'
                : 'No barber currently offers this service. Choose another haircut or contact the shop.'}{' '}
              {s.eligibility}.
            </p>
            <div className="service-next">
              <span>
                {s.duration} min · {money(s.price)}
              </span>
              <button className="btn next" disabled={!team.length} onClick={() => go(2)}>
                {t('See available times')} <Arrow />
              </button>
            </div>
            {team.length > 0 && (
              <button className="btn secondary" onClick={() => void a.run(express)}>
                {a.busy ? 'Finding a time…' : 'Review earliest appointment'}
              </button>
            )}
            {a.feedback}
            {!c.user && (
              <p className="caption text-center">
                Continue as a guest or{' '}
                <a href="/account" className="underline">
                  sign in
                </a>
                .
              </p>
            )}
          </fieldset>
        ) : (
          <>
            <div className="summaryline row">
              <div>
                <strong>
                  {step === 2 ? s.name + ' · ' + s.duration + ' min · ' + money(s.price) : date}
                </strong>
                <p className="caption">
                  {step === 3 ? s.name + ' · ' + money(s.price) + ' · ' : ''}
                  {preferred}
                </p>
              </div>
              <button className="link" disabled={a.busy || navigating} onClick={() => go(step - 1)}>
                {t('Change')}
              </button>
            </div>
            {step === 2 && repeat && (
              <p className="info">
                Your previous haircut is selected.{' '}
                {params.get('barber') && params.get('barber') !== barber
                  ? 'Your previous barber is unavailable for this service. Check the new selection above.'
                  : 'Choose a new time or change the haircut and barber.'}
              </p>
            )}
            {step === 2 ? (
              <>
                {needsOfferSignIn && (
                  <p className="info">
                    Sign in to the account that received this offer before booking this time.{' '}
                    <a className="link" href="/account">
                      Go to account
                    </a>
                  </p>
                )}
                <Times
                  c={c}
                  day={day}
                  usual={usual}
                  onDay={onDay}
                  service={service}
                  barber={barber}
                  value={time}
                  pick={pick}
                  offer={c.user ? offer : undefined}
                  onCoverage={setCoverage}
                />
                {a.feedback}
                <div className={time ? 'time-review selected' : 'time-review'}>
                  {time && (
                    <span role="status">
                      <strong>{clock(time)}</strong>
                      <small>
                        {s.duration} min · {money(s.price)}
                      </small>
                    </span>
                  )}
                  <button
                    className="btn next"
                    disabled={!time || needsOfferSignIn}
                    onClick={() => go(3)}
                  >
                    {t('Continue')} <Arrow />
                  </button>
                </div>
              </>
            ) : (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault()
                  void a.run(send)
                }}
              >
                <fieldset className="stack min-w-0" disabled={a.busy || navigating}>
                  <div className="fields">
                    <label>
                      {s.chair === 'kids' ? t('Parent or guardian') : t('Your name')}
                      <input
                        required
                        autoComplete="name"
                        maxLength={80}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </label>
                    <label>
                      {t('Mobile number')}
                      <input
                        type="tel"
                        required
                        maxLength={32}
                        autoComplete="tel"
                        placeholder="+63 912 345 6789"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </label>
                  </div>
                  {c.reminders && (
                    <div className="stack smallgap">
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={remind}
                          onChange={(e) => setRemind(e.target.checked)}
                        />
                        Email me booking updates and a reminder before my visit
                      </label>
                      {remind && (
                        <label>
                          Reminder email
                          <input
                            type="email"
                            required
                            maxLength={254}
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                          />
                          {c.shop.demo && (
                            <span className="caption">Demo only. No email will be sent.</span>
                          )}
                        </label>
                      )}
                    </div>
                  )}
                  {gcash ? (
                    <label className="choice">
                      <input type="radio" name="mode" checked={hold} onChange={() => setMode('hold')} />
                      <span className="grow stack smallgap">
                        <span className="row flex-wrap">
                          <b>{t('GCash deposit')}</b>
                          <small>Recommended</small>
                        </span>
                        <strong>
                          {money(s.deposit)} now · {money(s.price - s.deposit)} at the shop
                        </strong>
                        <span className="caption">Get priority while staff check your payment.</span>
                      </span>
                    </label>
                  ) : (
                    c.shop.deposits && (
                      <p className="info">
                        GCash review is unavailable for this checkout. Staff can review requests during
                        shop hours.
                      </p>
                    )
                  )}
                  <label className="choice">
                    <input
                      type="radio"
                      name="mode"
                      checked={!hold}
                      onChange={() => setMode('request')}
                    />
                    <span>
                      <b>{t('Request without a deposit')}</b>
                      <span className="block caption">
                        No hold. Pay {money(s.price)} at the shop. Staff approval is required.
                      </span>
                    </span>
                  </label>
                  <p className="caption">
                    Change by {dateLabel(Date.parse(time) - c.shop.cutoff * minute, true)} at{' '}
                    {clock(Date.parse(time) - c.shop.cutoff * minute)}. We use your details to manage
                    this visit.
                  </p>
                  <div className="info stack smallgap">
                    <b>What happens next</b>
                    <span>
                      {hold
                        ? 'Your slot is held temporarily. Submit your GCash reference for staff review before the hold ends.'
                        : 'Staff will review your request. Your time is confirmed only after staff approve it.'}
                    </span>
                  </div>
                  <label>
                    {t('Pay at the shop')}
                    <select value={method} onChange={(e) => setMethod(e.target.value)}>
                      {methods.map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                  {c.shop.profile.cancellation && <p>{c.shop.profile.cancellation}</p>}
                  {hold && <p className="caption">{c.shop.policy}</p>}
                  {hold && <PaymentGuide demo={c.shop.demo} />}
                  <Terms shop={c.shop} />
                  {a.feedback}
                  <button className="btn next" disabled={a.busy || navigating}>
                    {a.busy || navigating
                      ? 'Saving…'
                      : hold
                        ? 'Hold my slot for ' + c.shop.hold + ' min'
                        : t('Send request')}
                    <Arrow />
                  </button>
                </fieldset>
              </form>
            )}
          </>
        )}
      </div>
      <aside className="panel stack">
        <div className="eyebrow">Your visit</div>
        <h2>{s.name}</h2>
        <p>
          {preferred}
          <br />
          {s.duration} minutes
        </p>
        {time && <b>{date}</b>}
        <hr />
        <div className="row">
          <b>Full price</b>
          <b>{money(s.price)}</b>
        </div>
        {step === 3 && hold && (
          <>
            <div className="row">
              <span>Deposit now</span>
              <b>{money(s.deposit)}</b>
            </div>
            <div className="row">
              <span>At the shop</span>
              <b>{money(s.price - s.deposit)}</b>
            </div>
          </>
        )}
        <p>{c.shop.address}</p>
      </aside>
    </div>
  )
}
