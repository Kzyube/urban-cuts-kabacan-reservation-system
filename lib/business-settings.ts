import { z } from 'zod'
import { readableBrand, profile, offsets, currencies, paymentChoices } from './business'
import { audit, check, invalid, type Input, type Tx } from './db'
import type { Shop } from './model'

const line = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .regex(/^[^\p{Cc}]*$/u)
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const website = z
  .url({ protocol: /^https$/ })
  .max(400)
  .refine((value) => {
    if (!URL.canParse(value)) return false
    const url = new URL(value)
    return !url.username && !url.password
  })
const schema = z.strictObject({
  name: line(48).min(1),
  location: line(60).min(1),
  phone: line(24).regex(/^(?:\+?[0-9 ()-]{7,24})?$/),
  headline: line(20).min(1),
  secondLine: line(20).min(1),
  intro: line(155),
  story: line(450),
  inclusion: line(60),
  primary: color,
  accent: color,
  receipt: line(85),
  reminder: line(250),
  signature: line(180),
  payment: line(80).min(1),
  cancellation: line(400),
  currency: z.enum(currencies),
  zone: z.string().refine((zone) => Object.hasOwn(offsets, zone)),
  language: z.enum(['en', 'fil']),
  branches: z.array(z.strictObject({ name: line(50).min(1), url: website })).max(8),
})
export async function saveBusiness(t: Tx, shop: Shop, b: Input, uid: string) {
  check(b.revision === shop.revision, 'Settings changed in another window. Reload before saving.', 409)
  const { logo, hero, ...current } = profile(shop.profile)
  const changes = schema.partial().parse(b.changes)
  const next = schema.parse({ ...current, ...changes })
  invalid(
    new Set(next.branches.map((b) => b.url)).size === next.branches.length,
    'Enter a unique link for each location.',
  )
  const methods = paymentChoices(next.payment)
  invalid(
    methods.join(', ').length <= 80 &&
      methods.length > 0 &&
      methods.length <= 6 &&
      methods.every((m) => m.length <= 32),
    'Enter up to six payment methods, 32 characters each.',
  )
  next.payment = methods.join(', ')
  invalid(
    readableBrand(next.primary, next.accent),
    'Choose a darker primary or lighter accent for readable text.',
  )
  const address = line(100)
    .min(1)
    .parse(b.address ?? shop.address)
  const facebook = website.parse(b.facebook ?? shop.facebook)
  const directions = z.union([website, z.literal('')]).parse(b.directions ?? shop.directions)
  if (next.currency !== current.currency || offsets[next.zone] !== offsets[current.zone]) {
    const [existing] =
      await t`select exists(select from bookings) or exists(select from waitlist) as locked`
    check(
      !existing.locked,
      'Set currency and time zone before the first booking or waitlist entry.',
      409,
    )
    const delta = offsets[current.zone] - offsets[next.zone]
    if (next.currency !== current.currency) {
      check(b.confirmPrices === true, 'Confirm you reviewed all prices in the new currency.', 409)
      await t`update shop set deposits=false,approved=false`
    }
    if (delta)
      await t`update periods set starts_at=starts_at+make_interval(mins=>${delta}), ends_at=ends_at+make_interval(mins=>${delta}) where kind in ('break','leave','closed')`
  }
  const data = { ...next, logo, hero }
  await t`update shop set profile=${t.json(data)},revision=revision+1,address=${address},facebook=${facebook},directions=${directions}`
  await audit(t, uid, 'business profile updated', null, Object.keys(changes).join(', '))
  return { revision: shop.revision + 1 }
}
