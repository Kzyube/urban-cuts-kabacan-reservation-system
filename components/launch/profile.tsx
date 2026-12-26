import { sampleContact } from '@/lib/setup-checks'
import { useState, type ReactNode } from 'react'
import { api, useAction } from '../ui'
import type { StageProps } from './stages'
import type { Business } from '@/lib/business'
import type { Shop } from '@/lib/model'
type PublicKey =
  Exclude<keyof Business, 'logo' | 'hero' | 'branches'> | 'address' | 'facebook' | 'directions'
type Values = Record<PublicKey, string>
type FormState = { values: Values; update: (patch: Partial<Values>) => void }
function initial(shop: Shop): Values {
  return { ...shop.profile, address: shop.address, facebook: shop.facebook, directions: shop.directions }
}
// Only this step’s public fields are eligible. Never persist credentials, QR data or invites.
function readDraft(key: string, shop: Shop, fields: PublicKey[]) {
  const data = initial(shop)
  try {
    const draft = JSON.parse(localStorage.getItem(key) || 'null')
    if (draft?.revision === shop.revision)
      for (const field of fields) {
        const text = draft.data?.[field]
        if (typeof text === 'string') data[field] = text
      }
  } catch {
    /* Storage is optional. */
  }
  return data
}
export function ProfileForm({
  stage,
  fields,
  children,
}: {
  stage: StageProps
  fields: PublicKey[]
  children: (state: FormState) => ReactNode
}) {
  const { d, next, refresh } = stage
  const [shop] = useState(d.shop)
  const key = 'librebarber:public-draft:' + d.uid + ':' + fields[0]
  const [values, set] = useState(() => readDraft(key, shop, fields))
  const [hint, note] = useState('')
  const a = useAction()
  function update(patch: Partial<Values>) {
    const changed = { ...values, ...patch }
    set(changed)
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          revision: shop.revision,
          data: Object.fromEntries(fields.map((k) => [k, changed[k]])),
        }),
      )
      note('Draft saved in this browser.')
    } catch {
      note('Keep this page open until you save.')
    }
  }
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        const confirmed = new FormData(e.currentTarget).has('confirmPrices')
        void a.run(async () => {
          const changes: Record<string, string> = {},
            contact: Record<string, string> = {}
          for (const k of fields) {
            const value = values[k].trim()
            if (
              ['name', 'headline', 'secondLine', 'address', 'location', 'facebook', 'payment'].includes(
                k,
              ) &&
              !value
            )
              throw Error('Fill in each required field before saving.')
            if (k === 'facebook' || k === 'address' || k === 'directions') contact[k] = value
            else changes[k] = value
          }
          if (!shop.demo && fields.includes('address') && sampleContact(values))
            throw Error('Replace the sample address and contact page with your own details.')
          if (
            fields.includes('phone') &&
            values.phone &&
            !/^\+?[0-9 ()-]{7,24}$/.test(values.phone.trim())
          )
            throw Error('Check your phone number. Use digits, spaces and an optional country code.')
          await api('business', {
            revision: shop.revision,
            changes,
            confirmPrices: confirmed,
            ...contact,
          })
          try {
            localStorage.removeItem(key)
          } catch {
            /* Saving does not require local storage. */
          }
          await refresh()
          next()
          if (values.zone !== shop.profile.zone || values.currency !== shop.profile.currency)
            location.reload()
        })
      }}
    >
      <fieldset className="stack" disabled={a.busy}>
        {children({ values, update })}
      </fieldset>
      {hint && <p className="setup-note">{hint}</p>}
      {a.feedback}
      <button disabled={a.busy} className="btn">
        {a.busy ? 'Saving…' : 'Save and continue'}
      </button>
    </form>
  )
}
export function ShopIntro(stage: StageProps) {
  return (
    <ProfileForm stage={stage} fields={['name', 'intro', 'story', 'inclusion']}>
      {({ values: v, update }) => (
        <>
          <p>Use the name customers see on your sign. Saved details appear on your public site.</p>
          <label>
            Shop name
            <input
              autoComplete="organization"
              maxLength={48}
              required
              value={v.name}
              onChange={(e) => update({ name: e.target.value })}
            />
          </label>
          <label>
            Short introduction (optional)
            <input
              maxLength={155}
              value={v.intro}
              placeholder="Walk in for a trim or book ahead."
              onChange={(e) => update({ intro: e.target.value })}
            />
          </label>
          <label>
            About your shop (optional)
            <textarea
              rows={3}
              maxLength={450}
              value={v.story}
              onChange={(e) => update({ story: e.target.value.replace(/[\r\n]+/g, ' ') })}
            />
          </label>
          <label>
            Included with every cut (optional)
            <input
              maxLength={60}
              value={v.inclusion}
              onChange={(e) => update({ inclusion: e.target.value })}
            />
          </label>
        </>
      )}
    </ProfileForm>
  )
}
