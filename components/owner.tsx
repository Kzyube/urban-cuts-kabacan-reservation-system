'use client'
import { currencyCode, shopInstant, zoneLabel } from '@/lib/business'
import { DataTools } from './data-tools'
import { ShopImages } from './shop-images'
import { Setup } from './setup'
import { useState, type ReactNode } from 'react'
import { api, Copy, useAction } from './ui'
import {
  clock,
  dateLabel,
  localField,
  money,
  stateName,
  type Dashboard,
  type Hours,
  type Visit,
} from '@/lib/model'
type Props = { d: Dashboard; refresh: () => Promise<void> }
const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const hh = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0')
const mins = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3))
function Field({
  label,
  name,
  value,
  type = 'text',
  optional = false,
}: {
  label: string
  name: string
  value?: string | number
  type?: string
  optional?: boolean
}) {
  return (
    <label>
      {label}
      <input
        name={name}
        type={type}
        required={!optional}
        defaultValue={value}
        step={type === 'number' ? 'any' : undefined}
      />
    </label>
  )
}
function Toggle({ label, name, on = false }: { label: string; name: string; on?: boolean }) {
  return (
    <label className="check">
      <input type="checkbox" name={name} defaultChecked={on} />
      {label}
    </label>
  )
}
function formRow(form: HTMLFormElement, extra: object, remove = false) {
  const f = new FormData(form),
    row: Record<string, unknown> = { ...extra }
  for (const el of Array.from(form.elements)) {
    if (
      !(
        el instanceof HTMLInputElement ||
        el instanceof HTMLSelectElement ||
        el instanceof HTMLTextAreaElement
      ) ||
      !el.name
    )
      continue
    const k = el.name
    if (k === 'skills') {
      row.skills = f.getAll(k)
      continue
    }
    if (el.type === 'checkbox') row[k] = (el as HTMLInputElement).checked
    else if (el.type === 'number' || ['dow', 'chairId'].includes(k))
      row[k] = ['price', 'deposit'].includes(k) ? Math.round(Number(el.value) * 100) : Number(el.value)
    else if (el.type === 'time') row[k] = mins(el.value)
    else if (el.type === 'datetime-local') row[k] = shopInstant(el.value)
    else row[k] = el.value
  }
  if (row.chairId) row.chair = Number(row.chairId)
  row.remove = remove
  return row
}
function Editor({
  action,
  extra = {},
  children,
  button = 'Save changes',
  refresh,
}: {
  action: string
  extra?: object
  children?: ReactNode
  button?: string
  refresh: () => Promise<void>
}) {
  const a = useAction(),
    [link, set] = useState(''),
    [preview, setPreview] = useState<{ conflicts: { id: string; starts_at: string }[] } | null>(null)
  const [revision, setRevision] = useState(extra && 'revision' in extra ? extra.revision : undefined)
  const showPreview = (form: HTMLFormElement | null, remove = false) => {
    if (!form) return
    const changes = formRow(form, extra, remove)
    void a.run(async () => setPreview(await api('schedule-preview', { source: action, changes })))
  }
  return (
    <form
      className="stack edit"
      onChange={() => setPreview(null)}
      onSubmit={(e) => {
        e.preventDefault()
        const form = e.currentTarget,
          remove = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'remove',
          row = formRow(form, extra, remove)
        void a.run(async () => {
          const result = await api<{ link?: string; revision?: number }>(
            action,
            action === 'settings' ? { ...row, revision } : row,
          )
          if (result.revision !== undefined) setRevision(result.revision)
          if (result.link) set(result.link)
          await refresh()
        }, 'Changes saved.')
      }}
    >
      {children}
      {a.feedback}
      <div className="flex flex-wrap gap-3">
        {['hours', 'shift', 'period'].includes(action) && (
          <button
            type="button"
            className="btn secondary small"
            disabled={a.busy}
            onClick={(e) => showPreview(e.currentTarget.form)}
          >
            Preview changes
          </button>
        )}
        {(action === 'shift' || (action === 'hours' && 'day' in extra)) && (
          <button
            type="button"
            className="link danger"
            disabled={a.busy}
            onClick={(e) => showPreview(e.currentTarget.form, true)}
          >
            Preview removal
          </button>
        )}
        <button className="btn small" disabled={a.busy}>
          {a.busy ? 'Saving…' : button}
        </button>
        {(action === 'shift' || (action === 'hours' && 'day' in extra)) && (
          <button className="link danger" value="remove" disabled={a.busy}>
            Remove
          </button>
        )}
      </div>
      {preview && (
        <div className={preview.conflicts.length ? 'alert' : 'success'} role="status">
          {preview.conflicts.length ? (
            <>
              <b>
                {preview.conflicts.length} protected visit
                {preview.conflicts.length === 1 ? '' : 's'} would conflict.
              </b>
              <span className="block">Coordinate these times before saving:</span>
              {preview.conflicts.slice(0, 5).map((v) => (
                <span className="block" key={v.id}>
                  {dateLabel(v.starts_at, true)} · {clock(v.starts_at)}
                </span>
              ))}
            </>
          ) : (
            'No protected visits conflict with this schedule change.'
          )}
        </div>
      )}
      {link && (
        <div className="stack">
          <p>Share privately with the invited staff member. No email was sent.</p>
          <input aria-label="Invitation" readOnly value={link} onFocus={(e) => e.target.select()} />
          <Copy value={link} label="Copy invitation" />
        </div>
      )}
    </form>
  )
}
export function Team({ d, refresh, guided = false }: Props & { guided?: boolean }) {
  const [kind, setKind] = useState(guided ? 'coverage' : 'lead')
  const staffOptions = d.team
    .filter((m) => m.active)
    .map((m) => (
      <option key={m.id} value={m.id}>
        {m.name}
      </option>
    ))
  return (
    <>
      {!guided && <h1>Team & chairs</h1>}
      <p>
        Access is individual. Shift lead permissions end automatically. All times are in {zoneLabel()}.
      </p>
      <details className="panel">
        <summary>Invite a staff member</summary>
        <Editor action="invite" refresh={refresh} button="Create private invitation">
          <Field label="Display name" name="name" />
          <Field label="Email" name="email" type="email" />
        </Editor>
      </details>
      <h2>Staff and skills</h2>
      {guided && (
        <p>
          Open a name. Select Works as barber and check their services. Save changes, then add a shift
          for each workday. Use Team &amp; chairs outside setup to manage owner privileges.
        </p>
      )}
      {d.team.map((m) => (
        <details className="panel" key={m.id + String(m.barber)}>
          <summary>
            {m.name} ·{' '}
            {!m.active ? 'Inactive' : m.owner ? 'Owner' : m.barber ? 'Barber' : 'Invited staff'}
          </summary>
          <Editor
            action="member"
            extra={{ id: m.id, ...(guided ? { owner: m.owner } : {}) }}
            refresh={refresh}
          >
            <Field name="name" value={m.name} label="Display name" />
            <div className="flex gap-4 flex-wrap">
              <Toggle name="active" label="Active" on={m.active} />
              {!guided && <Toggle name="owner" label="Owner access" on={m.owner} />}
              <Toggle name="barber" label="Works as barber" on={m.barber} />
            </div>
            <div className="fields">
              {d.services.map((s) => (
                <label key={s.id} className="check">
                  <input
                    type="checkbox"
                    name="skills"
                    value={s.id}
                    defaultChecked={m.skills.includes(s.id)}
                  />
                  {s.name}
                </label>
              ))}
            </div>
          </Editor>
          <h3 className="mt-6">Weekly shifts</h3>
          {days.map((day, dow) => {
            const x = d.shifts.find((s) => s.staff === m.id && s.dow === dow)
            return (
              <details key={day}>
                <summary>
                  {day} · {x ? hh(x.starts) + ' – ' + hh(x.ends) : 'Off'}
                </summary>
                <Editor
                  action="shift"
                  refresh={refresh}
                  extra={{ staff: m.id, dow }}
                  button="Save shift"
                >
                  <div className="fields">
                    <Field label="Start" name="starts" type="time" value={hh(x?.starts ?? 540)} />
                    <Field label="End" name="ends" type="time" value={hh(x?.ends ?? 1140)} />
                  </div>
                </Editor>
              </details>
            )
          })}
        </details>
      ))}
      <details open={!guided}>
        <summary>Coverage, breaks and leave</summary>
        <div className="panel stack">
          <Editor action="period" refresh={refresh} button="Add to schedule">
            <label>
              Type
              <select name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="lead">Shift lead duty and payment review</option>
                <option value="coverage">Owner payment review</option>
                <option value="break">Break</option>
                <option value="leave">Leave</option>
                <option value="closed">Chair closure</option>
              </select>
            </label>
            {kind === 'closed' ? (
              <label>
                Chair
                <select name="chairId">
                  {d.chairs.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label>
                Staff<select name="staff">{staffOptions}</select>
              </label>
            )}
            <div className="fields">
              <Field label="Starts" name="starts_at" type="datetime-local" value={localField(d.now)} />
              <Field
                label="Ends"
                name="ends_at"
                type="datetime-local"
                value={localField(d.now + 3600000)}
              />
            </div>
          </Editor>
          {d.periods.map((p) => (
            <div key={p.id} className="row flex-wrap border-t border-stone-200 pt-3">
              <div>
                <b>
                  {d.team.find((m) => m.id === p.staff)?.name ||
                    d.chairs.find((c) => c.id === p.chair)?.name}{' '}
                  · {p.kind}
                </b>
                <p>
                  {dateLabel(p.starts_at, true)} {clock(p.starts_at)} – {dateLabel(p.ends_at, true)}{' '}
                  {clock(p.ends_at)}
                </p>
              </div>
              <RemovePeriod id={p.id} refresh={refresh} />
            </div>
          ))}
        </div>
      </details>
      <details open={!guided}>
        <summary>Chair availability</summary>
        {d.chairs.map((c) => (
          <div className="panel" key={c.id}>
            <Editor refresh={refresh} action="chair" extra={{ id: c.id }} button="Save chair">
              <div className="fields">
                <Field label="Chair name" name="name" value={c.name} />
                <label>
                  Type
                  <select name="kind" defaultValue={c.kind}>
                    <option value={c.kind}>{c.kind === 'adult' ? 'Adult' : 'Kids’'}</option>
                  </select>
                </label>
              </div>
              <Toggle name="active" label="Available" on={c.active} />
            </Editor>
          </div>
        ))}
      </details>{' '}
    </>
  )
}
function RemovePeriod({ id, refresh }: { id: string; refresh: Props['refresh'] }) {
  const a = useAction(),
    [preview, setPreview] = useState<{ conflicts: { id: string; starts_at: string }[] } | null>(null)
  return (
    <div className="stack smallgap">
      <button
        className="link"
        disabled={a.busy}
        onClick={() =>
          void a.run(async () => {
            setPreview(
              await api('schedule-preview', { source: 'period', changes: { id, remove: true } }),
            )
          })
        }
      >
        Preview removal
      </button>
      <button
        className="link danger"
        disabled={a.busy}
        onClick={() =>
          a.run(async () => {
            await api('period', { id, remove: true })
            await refresh()
          })
        }
      >
        Remove
      </button>
      {preview && (
        <div className={preview.conflicts.length ? 'alert' : 'success'} role="status">
          {preview.conflicts.length ? (
            <>
              <b>{preview.conflicts.length} protected visits would conflict with this removal.</b>
              {preview.conflicts.slice(0, 5).map((v) => (
                <span className="block" key={v.id}>
                  {dateLabel(v.starts_at, true)} · {clock(v.starts_at)}
                </span>
              ))}
            </>
          ) : (
            'No protected visits conflict with this removal.'
          )}
        </div>
      )}
      {a.feedback}
    </div>
  )
}
export function Services({ d, refresh, guided = false }: Props & { guided?: boolean }) {
  const Container = guided ? 'details' : 'section'
  return (
    <>
      {!guided && <h1>Services</h1>}
      <p>
        Prices are in {d.shop.profile.currency}. Include all extras in each duration. Changes apply to
        new visits.
      </p>
      {d.services.map((s) => (
        <Container key={s.id} className={guided ? 'panel' : 'panel stack'}>
          {guided ? (
            <summary>
              {s.name} ·{' '}
              {s.visible ? (s.price / 100).toFixed(2) + ' · ' + s.duration + ' min' : 'Hidden'}
            </summary>
          ) : (
            <h2>{s.name}</h2>
          )}
          <Editor action="service" extra={{ id: s.id }} refresh={refresh} button="Save service">
            <Field label="Service name" name="name" value={s.name} />
            <div className="fields">
              <Field
                label={'Full price (' + d.shop.profile.currency + ')'}
                name="price"
                value={s.price / 100}
                type="number"
              />
              <Field
                label={'Deposit (' + d.shop.profile.currency + ')'}
                name="deposit"
                value={s.deposit / 100}
                type="number"
              />
              <Field label="Duration (min)" name="duration" value={s.duration} type="number" />
              <Field label="Cleanup (min)" name="cleanup" value={s.cleanup} type="number" />
            </div>
            <label>
              Required chair
              <select name="chair" defaultValue={s.chair}>
                <option value={s.chair}>{s.chair === 'adult' ? 'Adult' : 'Kids’'}</option>
              </select>
            </label>
            <Field label="Eligibility" name="eligibility" value={s.eligibility} />
            <Toggle name="visible" label="Available for booking" on={s.visible} />
          </Editor>
        </Container>
      ))}
    </>
  )
}
function HourRow({ h, refresh }: { h?: Hours; refresh: Props['refresh'] }) {
  return (
    <details>
      <summary>
        {h
          ? (h.day || days[h.dow]) + ' · ' + (h.closed ? 'Closed' : hh(h.opens) + ' – ' + hh(h.closes))
          : 'Add date override or closure'}
      </summary>
      <Editor
        action="hours"
        refresh={refresh}
        extra={h?.day ? { day: h.day } : h ? { dow: h.dow } : {}}
        button="Save hours"
      >
        {!h && <Field type="date" label="Date" name="day" />}
        <div className="fields">
          <Field type="time" name="opens" label="Open" value={hh(h?.opens ?? 540)} />
          <Field type="time" name="closes" label="Close" value={hh(h?.closes ?? 1140)} />
        </div>
        <Toggle name="closed" label="Closed all day" on={h?.closed} />
      </Editor>
    </details>
  )
}
export function Merchant({ d, refresh }: Props) {
  const [image, show] = useState(''),
    [name, set] = useState(''),
    a = useAction()
  if (!d.shop.canUpload)
    return <p className="info">Uploads are disabled. No real QR can appear in this environment.</p>
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(e.currentTarget))
        void a.run(async () => {
          await api('upload', { ...data, merchant: name, image, approved: true })
          show('')
          await refresh()
        }, 'Recipient updated. Reapprove deposits to enable them.')
      }}
    >
      <p>Current recipient · {d.shop.merchant || 'None'}</p>
      <label>
        Merchant display name
        <input required value={name} onChange={(e) => set(e.target.value)} />
      </label>
      <Field label="Stable merchant account identifier" name="account" />
      <label>
        Merchant QR (PNG or JPEG, up to 2 MB)
        <input
          type="file"
          accept="image/jpeg,image/png"
          required
          onChange={(e) => {
            const file = e.target.files?.[0]
            show('')
            if (!file) return
            if (file.size > 2097152 || !['image/png', 'image/jpeg'].includes(file.type)) {
              a.fail('Choose a PNG or JPEG under 2 MB.')
              return
            }
            const reader = new FileReader()
            reader.onload = () => show(String(reader.result))
            reader.readAsDataURL(file)
          }}
        />
      </label>
      {image && (
        <>
          <b>Preview for {name}</b>
          <img className="qr" src={image} alt="New recipient QR preview" />
        </>
      )}
      <label className="check">
        <input type="checkbox" required />I checked this recipient and approve online use.
      </label>
      <Field label="Re-enter owner password" type="password" name="password" />
      {a.feedback}
      <button className="btn" disabled={a.busy || !image}>
        Replace QR and pause deposits
      </button>
    </form>
  )
}
type AdminProps = Props & {
  section: 'team' | 'services' | 'settings'
  day: string
  setDay: (s: string) => void
}
function downloadCloseout(day: string, selected: Visit[]) {
  const cell = (value: unknown) => '"' + String(value ?? '').replace(/"/g, '""') + '"'
  const rows = [
    [
      'Date',
      'Time',
      'Booking reference',
      'Customer',
      'Service',
      'Barber',
      'Status',
      'Attendance',
      'Price ' + currencyCode(),
      'Verified deposit ' + currencyCode(),
      'Refund status',
      'Refund amount ' + currencyCode(),
    ],
    ...selected.map((v) => [
      day,
      clock(v.starts_at),
      v.code,
      v.name,
      v.title,
      v.assigned || 'Unassigned',
      stateName(v),
      v.attendance,
      (v.price / 100).toFixed(2),
      (v.credit / 100).toFixed(2),
      v.refund_status || 'None recorded',
      v.refund_amount == null ? '' : (v.refund_amount / 100).toFixed(2),
    ]),
  ]
  const file = new Blob(['\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  })
  const url = URL.createObjectURL(file),
    link = document.createElement('a')
  link.href = url
  link.download = 'librebarber-closeout-' + day + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function Settings({ d, refresh, day, setDay }: AdminProps) {
  const s = d.shop,
    reminderAction = useAction()
  const [reminderFilter, setReminderFilter] = useState('all')
  const [barberFilter, setBarberFilter] = useState('all')
  const [serviceFilter, setServiceFilter] = useState('all')
  const barbers = Array.from(new Set(d.visits.map((visit) => visit.assigned).filter(Boolean))).sort()
  const services = Array.from(new Set(d.visits.map((visit) => visit.title))).sort()
  const selected = d.visits.filter(
    (visit) =>
      (barberFilter === 'all' || visit.assigned === barberFilter) &&
      (serviceFilter === 'all' || visit.title === serviceFilter),
  )
  const closeoutCount = selected.length
  const counts = new Map<string, number>()
  for (const visit of selected) {
    const label = stateName(visit)
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  return (
    <>
      <h1>Settings</h1>
      <a className="btn" href="/staff/setup">
        Open guided setup
      </a>
      <Setup key={s.revision} shop={s} />
      <ShopImages shop={s} />
      <DataTools refresh={refresh} />
      <section className="panel stack">
        <h2>Opening hours</h2>
        <p>Use {zoneLabel()} time. A date override takes precedence over the weekly schedule.</p>
        {d.hours.map((h) => (
          <HourRow key={h.dow} h={h} refresh={refresh} />
        ))}
        {d.overrides.map((h) => (
          <HourRow key={h.day} h={h} refresh={refresh} />
        ))}
        <HourRow refresh={refresh} />
      </section>
      <section className="panel stack">
        <h2>Merchant QR</h2>
        <Merchant d={d} refresh={refresh} />
      </section>
      <section className="panel stack">
        <h2>Shop and booking rules</h2>
        <Editor
          action="settings"
          extra={{ revision: s.revision }}
          refresh={refresh}
          button="Save shop settings"
        >
          <Field label="Address" name="address" value={s.address} />
          <Field type="url" label="Contact page" name="facebook" value={s.facebook} />
          <Field
            optional
            type="url"
            label="Map link (optional)"
            name="directions"
            value={s.directions}
          />
          <div className="fields">
            {(
              [
                ['grid', 'Start interval (min)'],
                ['lead', 'Advance notice (min)'],
                ['days', 'Booking window (days)'],
                ['hold', 'Checkout hold (min)'],
                ['review', 'Review alert (min)'],
                ['cutoff', 'Change cutoff (min)'],
              ] as const
            ).map(([k, label]) => (
              <Field key={k} label={label} name={k} value={s[k]} type="number" />
            ))}
          </div>
          <label>
            Deposit and refund policy
            <textarea name="policy" maxLength={2000} defaultValue={s.policy} />
          </label>
          <Toggle name="validated" label="I verified the shop, staff and opening hours." />
          <Toggle name="reservations" label="Accept reservations" on={s.reservations} />
          <Toggle
            name="approved"
            label="I approve the recipient, online QR use and published policy."
            on={s.approved}
          />
          <Toggle name="deposits" label="Enable GCash during review coverage" on={s.deposits} />
          <p>
            Server launch switches also apply. Coordinate active visits before changing availability.
          </p>
        </Editor>
      </section>
      <section className="panel stack">
        <h2>Daily report</h2>
        <label>
          Date
          <input
            type="date"
            value={day}
            onChange={(e) => {
              if (e.target.value) {
                setDay(e.target.value)
                setBarberFilter('all')
                setServiceFilter('all')
              }
            }}
          />
        </label>
        {day !== d.reportDay ? (
          <p role="status">Report unavailable for this date until loading completes.</p>
        ) : (
          <>
            <div className="fields">
              <label>
                Barber
                <select value={barberFilter} onChange={(e) => setBarberFilter(e.target.value)}>
                  <option value="all">All barbers</option>
                  {barbers.map((barber) => (
                    <option key={barber} value={barber}>
                      {barber}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Service
                <select value={serviceFilter} onChange={(e) => setServiceFilter(e.target.value)}>
                  <option value="all">All services</option>
                  {services.map((service) => (
                    <option key={service} value={service}>
                      {service}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {Array.from(counts, ([label, total]) => (
              <div className="row" key={label}>
                <span>{label}</span>
                <b>{total}</b>
              </div>
            ))}
            <button
              className="btn secondary small self-start"
              onClick={() => downloadCloseout(day, selected)}
            >
              Download {closeoutCount} closeout {closeoutCount === 1 ? 'row' : 'rows'} as CSV
            </button>
            {d.paymentSummary && (
              <div className="panel stack smallgap">
                <h3>Payment summary · all barbers and services</h3>
                <div className="row">
                  <span>Unresolved payments · all dates</span>
                  <b>{d.unresolvedPayments}</b>
                </div>
                <div className="row">
                  <span>Deposits verified ({d.paymentSummary.verified_count})</span>
                  <b>{money(d.paymentSummary.verified_amount)}</b>
                </div>
                <div className="row">
                  <span>Refunds recorded ({d.paymentSummary.refunded_count})</span>
                  <b>{money(d.paymentSummary.refunded_amount)}</b>
                </div>
                <div className="row">
                  <span>Visit balances ({d.paymentSummary.scheduled_count})</span>
                  <b>{money(d.paymentSummary.scheduled_balance)}</b>
                </div>
                <p className="caption">
                  Deposits and refunds use their recorded dates. Visit balances are scheduled amounts.
                  Shop payments are not recorded here.
                </p>
              </div>
            )}
          </>
        )}
        <div className="panel stack smallgap">
          <h3>Service time trends · last 30 days</h3>
          <p className="caption">Completed service timers compared with the planned haircut duration.</p>
          {!d.durationTrends?.length ? (
            <p className="caption">No completed service timers in this period.</p>
          ) : (
            d.durationTrends.map((trend) => (
              <div className="row flex-wrap" key={trend.service + trend.barber}>
                <span>
                  <b>{trend.title}</b>
                  <span className="block caption">
                    {trend.barber} · {trend.visits} timed visits
                  </span>
                </span>
                <b>
                  {trend.actual_minutes} min actual · {trend.planned_minutes} min planned
                </b>
              </div>
            ))
          )}
        </div>
        <div className="panel stack smallgap">
          <h3>Email reminder delivery</h3>
          <p className="caption">
            Only delivery status is shown. Customer email addresses stay private.
          </p>
          {d.reminderConfigured ? (
            <button
              className="btn secondary small"
              disabled={reminderAction.busy}
              onClick={() =>
                void reminderAction.run(async () => {
                  const result = await api<{ sent: number; failed: number }>('reminder-retry')
                  reminderAction.say(
                    result.failed
                      ? result.sent + ' sent, ' + result.failed + ' failed.'
                      : result.sent + ' reminders sent.',
                  )
                  await refresh()
                })
              }
            >
              Retry due reminders
            </button>
          ) : (
            <p className="caption">
              Email delivery is not configured in this environment. Demo reminders are not sent.
            </p>
          )}
          {reminderAction.feedback}
          {!d.reminderLog?.length ? (
            <p className="caption">No reminder records yet.</p>
          ) : (
            <>
              <label>
                Filter reminders
                <select value={reminderFilter} onChange={(e) => setReminderFilter(e.target.value)}>
                  <option value="all">All</option>
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                  <option value="sent">Sent</option>
                  <option value="passed">Visit passed</option>
                </select>
              </label>
              {d.reminderLog
                .filter((reminder) => {
                  const sent = reminder.sent_for === reminder.starts_at
                  const passed = Date.parse(reminder.starts_at) <= d.now
                  const status = sent
                    ? 'sent'
                    : passed
                      ? 'passed'
                      : reminder.last_error
                        ? 'failed'
                        : 'pending'
                  return reminderFilter === 'all' || reminderFilter === status
                })
                .map((reminder) => {
                  const sent = reminder.sent_for === reminder.starts_at
                  const passed = Date.parse(reminder.starts_at) <= d.now
                  const status = sent
                    ? 'Sent'
                    : passed
                      ? 'Visit passed'
                      : reminder.last_error
                        ? 'Failed'
                        : 'Pending'
                  const retryable =
                    !sent && !passed && Date.parse(reminder.starts_at) <= d.now + 24 * 60 * 60 * 1000
                  return (
                    <div className="row flex-wrap" key={reminder.id}>
                      <span>
                        <b>{reminder.title}</b>
                        <span className="block caption">
                          {dateLabel(reminder.starts_at, true)} · {clock(reminder.starts_at)}
                        </span>
                      </span>
                      <span className="caption">
                        {status}
                        {reminder.attempts ? ' · ' + reminder.attempts + ' attempts' : ''}
                      </span>
                      {d.reminderConfigured && retryable && (
                        <button
                          className="btn secondary small"
                          disabled={reminderAction.busy}
                          onClick={() =>
                            void reminderAction.run(async () => {
                              const result = await api<{ sent: number; failed: number }>(
                                'reminder-retry',
                                { id: reminder.id },
                              )
                              reminderAction.say(
                                result.failed
                                  ? result.sent + ' sent, ' + result.failed + ' failed.'
                                  : result.sent
                                    ? 'Reminder sent.'
                                    : 'Reminder is no longer due.',
                              )
                              await refresh()
                            })
                          }
                        >
                          Retry this reminder
                        </button>
                      )}
                    </div>
                  )
                })}
            </>
          )}
        </div>
        <a className="link" href="/staff/requests">
          Review outstanding payments
        </a>
      </section>
      <section className="panel stack">
        <h2>Recent activity</h2>
        {d.events.length ? (
          d.events.map((x, i) => (
            <div key={i} className="border-b border-stone-200 pb-3">
              <b>
                {x.action} {x.code}
              </b>
              <p>
                {x.actor} · {dateLabel(x.at, true)} · {clock(x.at)}
              </p>
              {x.detail && <p>{x.detail}</p>}
            </div>
          ))
        ) : (
          <p>No actions recorded yet.</p>
        )}
      </section>
    </>
  )
}
export function Admin(props: AdminProps) {
  return (
    <div className="admin stack">
      {props.section === 'team' ? (
        <Team {...props} />
      ) : props.section === 'services' ? (
        <Services {...props} />
      ) : (
        <Settings {...props} />
      )}
    </div>
  )
}
