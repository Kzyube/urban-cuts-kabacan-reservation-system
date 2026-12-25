'use client'
import { useState } from 'react'
import { currencies, offsets, defaults, type Business } from '@/lib/business'
import type { Shop } from '@/lib/model'
import { api, useAction } from './ui'

const steps = ['Shop details', 'Appearance', 'Homepage', 'Policies', 'Review']
export function Setup({ shop }: { shop: Shop }) {
  const [original] = useState(shop)
  const [draft, set] = useState(original.profile)
  const [step, go] = useState(0)
  const [contact, change] = useState({
    address: original.address,
    facebook: original.facebook,
    directions: original.directions,
  })
  const a = useAction()
  function field(key: keyof Business, label: string, max: number, optional = false) {
    const props = {
      required: !optional,
      maxLength: max,
      value: String(draft[key]),
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        set({ ...draft, [key]: e.target.value }),
    }
    return (
      <label>
        {label}
        {max > 100 ? <textarea {...props} /> : <input {...props} />}
      </label>
    )
  }
  return (
    <details className="panel setup">
      <summary>{original.revision ? 'Edit business profile' : 'Set up your shop'}</summary>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (step < steps.length - 1) {
            go(step + 1)
            return
          }
          const changes = Object.fromEntries(
            Object.entries(draft).filter(([key]) => !['logo', 'hero'].includes(key)),
          )
          void a.run(async () => {
            await api('business', {
              changes,
              confirmPrices: draft.currency !== original.profile.currency,
              revision: original.revision,
              ...contact,
            })
            location.reload()
          })
        }}
      >
        <div className="setup-progress">
          {steps.map((s, i) => (
            <span key={s} aria-current={step === i ? 'step' : undefined}>
              {i + 1} · {s}
            </span>
          ))}
        </div>
        <div className="shop-preview" style={{ background: draft.primary }}>
          <small>{draft.location}</small>
          <strong>{draft.name}</strong>
          <b style={{ color: draft.accent }}>
            {draft.headline} {draft.secondLine}
          </b>
          <p>{draft.intro || 'Reserve your chair at ' + draft.name + '.'}</p>
        </div>
        {step === 0 && (
          <>
            <div className="fields">
              {field('name', 'Business name', 48)}
              {field('location', 'City or neighborhood', 60)}
            </div>
            <label>
              Customer navigation and booking labels
              <select
                value={draft.language}
                onChange={(e) => set({ ...draft, language: e.target.value })}
              >
                <option value="en">English</option>
                <option value="fil">Filipino</option>
              </select>
            </label>
            <label>
              Currency
              <select
                value={draft.currency}
                onChange={(e) => set({ ...draft, currency: e.target.value })}
              >
                {currencies.map((code) => (
                  <option key={code}>{code}</option>
                ))}
              </select>
            </label>
            <label>
              Shop time zone
              <select value={draft.zone} onChange={(e) => set({ ...draft, zone: e.target.value })}>
                {Object.keys(offsets).map((zone) => (
                  <option key={zone}>{zone}</option>
                ))}
              </select>
            </label>
            <p>
              Choose the time zone before taking bookings. Only regions with year-round offsets are
              supported.
            </p>
            {draft.branches.map((branch, index) => (
              <fieldset key={index} className="stack">
                <legend>Other location {index + 1}</legend>
                {(['name', 'url'] as const).map((key) => (
                  <label key={key}>
                    {key === 'name' ? 'Location name' : 'Booking URL (HTTPS)'}
                    <input
                      required
                      type={key === 'name' ? 'text' : 'url'}
                      pattern={key === 'url' ? 'https://.+' : undefined}
                      maxLength={key === 'name' ? 50 : 400}
                      value={branch[key]}
                      onChange={(e) =>
                        set({
                          ...draft,
                          branches: draft.branches.map((item, i) =>
                            i === index ? { ...item, [key]: e.target.value } : item,
                          ),
                        })
                      }
                    />
                  </label>
                ))}
                <button
                  type="button"
                  className="link"
                  onClick={() =>
                    set({ ...draft, branches: draft.branches.filter((_, i) => index !== i) })
                  }
                >
                  Remove location
                </button>
              </fieldset>
            ))}
            {draft.branches.length < 8 && (
              <button
                type="button"
                className="link"
                onClick={() => set({ ...draft, branches: [...draft.branches, { name: '', url: '' }] })}
              >
                Add another location
              </button>
            )}
            <small>
              Link each branch’s own booking site. Each location manages its calendar independently.
            </small>
            {field('phone', 'Public phone (optional)', 24, true)}
            {(['address', 'facebook', 'directions'] as const).map((k) => (
              <label key={k}>
                {
                  {
                    address: 'Street address',
                    facebook: 'Contact page (HTTPS)',
                    directions: 'Directions URL (optional)',
                  }[k]
                }
                <input
                  type={k === 'address' ? 'text' : 'url'}
                  required={k !== 'directions'}
                  maxLength={k === 'address' ? 100 : 400}
                  pattern={k === 'address' ? undefined : 'https://.+'}
                  value={contact[k]}
                  onChange={(e) => change({ ...contact, [k]: e.target.value })}
                />
              </label>
            ))}
          </>
        )}
        {step === 1 && (
          <>
            <div className="fields">
              {(['primary', 'accent'] as const).map((k) => (
                <label key={k}>
                  {k === 'primary' ? 'Primary color' : 'Accent color'} · {draft[k]}
                  <input
                    type="color"
                    value={draft[k]}
                    onChange={(e) => set({ ...draft, [k]: e.target.value })}
                  />
                </label>
              ))}
            </div>
            <p>Use a dark primary and bright accent. We check text contrast when you save.</p>
            <div className="flex flex-wrap gap-2">
              {[
                ['Original', defaults.primary, defaults.accent],
                ['Pine', '#104638', '#f1dbab'],
                ['Plum', '#4b2443', '#ffddc7'],
              ].map(([name, primary, accent]) => (
                <button
                  key={name}
                  type="button"
                  className="btn small"
                  style={{ background: primary, color: accent }}
                  onClick={() => set({ ...draft, primary, accent })}
                >
                  {name}
                </button>
              ))}
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <div className="fields">
              {field('headline', 'Headline', 20)}
              {field('secondLine', 'Second line', 20)}
            </div>
            {field('intro', 'Welcome message (optional)', 155, true)}
            {field('inclusion', 'Included with every service (optional)', 60, true)}
            {field('reminder', 'Reminder introduction (optional)', 250, true)}
            <p>
              Use {'{shop}'} and {'{service}'} in the introduction. The appointment date and time are
              always included.
            </p>
            {field('signature', 'Email signature (optional)', 180, true)}
            {field('receipt', 'Receipt footer (optional)', 85, true)}
            {field('story', 'About your shop (optional)', 450, true)}
          </>
        )}
        {step === 3 && (
          <>
            {field('payment', 'Payment methods at the shop', 80)}
            <p>
              Separate choices with commas, for example Cash, Card. GCash deposits are managed separately
              in booking rules.
            </p>
            {field('cancellation', 'Cancellation policy (optional)', 400, true)}
            <p>
              Customers can change or cancel up to {shop.cutoff} minutes before the appointment. Edit
              this deadline under booking rules.
            </p>
          </>
        )}
        {step === steps.length - 1 && (
          <>
            <h3>Review your public details</h3>
            <p>
              {draft.currency} · {draft.zone}
            </p>
            {draft.currency !== original.profile.currency && (
              <label className="check">
                <input required type="checkbox" />I reviewed my service prices. Amounts stay the same
                without conversion and GCash will be disabled.
              </label>
            )}
            <p>
              {contact.address} · {draft.phone} · {contact.facebook}
            </p>
            <p>{draft.story}</p>
            <p>{draft.inclusion}</p>
            <p>Pay at the shop · {draft.payment}</p>
            <p>{draft.cancellation}</p>
            <p>
              Saving updates your website immediately. Check services, staff, opening hours and booking
              rules before accepting reservations.
            </p>
          </>
        )}
        {a.feedback}
        <div className="row">
          {step > 0 && (
            <button
              type="button"
              className="btn secondary"
              disabled={a.busy}
              onClick={() => go(step - 1)}
            >
              Back
            </button>
          )}
          <button className="btn" disabled={a.busy}>
            {step === 3 && (
              <>
                {field('payment', 'Payment methods at the shop', 80)}
                <p>
                  Separate choices with commas, for example Cash, Card. GCash deposits are managed
                  separately in booking rules.
                </p>
                {field('cancellation', 'Cancellation policy (optional)', 400, true)}
                <p>
                  Customers can change or cancel up to {shop.cutoff} minutes before the appointment. Edit
                  this deadline under booking rules.
                </p>
              </>
            )}
            {step === steps.length - 1 ? 'Save business profile' : 'Continue setup'}
          </button>
        </div>
      </form>
    </details>
  )
}
