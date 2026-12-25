import { z } from 'zod'
import { ownerOnly } from './admin'
import { audit, check, invalid, transaction, type Input } from './db'
import { normalizePhone } from './model'

const name = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[^\p{Cc}]+$/u)
const contact = z.strictObject({
  name,
  phone: z.string().max(32).transform(normalizePhone).pipe(z.string().min(1)),
})
const amount = z.number().int().min(0).max(10000000)
const service = z
  .strictObject({
    id: z.string().regex(/^[a-z][a-z0-9-]{0,39}$/),
    name,
    price: amount.positive(),
    deposit: amount,
    chair: z.enum(['adult', 'kids']),
    duration: z.number().int().min(5).max(300),
    cleanup: z.number().int().min(0).max(120),
    eligibility: name,
    visible: z.boolean().optional(),
  })
  .refine((s) => s.deposit <= s.price)
export async function portability(b: Input, uid: string | null) {
  return transaction(async (t) => {
    const p = await ownerOnly(t, uid)
    if (b.operation === 'export') {
      const customers =
        await t`select name,phone from shop_contacts union select name,phone from customers where phone<>'' and name<>'' order by name`
      await audit(t, uid, 'business data exported')
      const { profile, address, directions, facebook, policy, grid, lead, days, cutoff, hold, review } =
        p.shop
      return {
        version: 1,
        shop: { profile, address, directions, facebook, policy, grid, lead, days, cutoff, hold, review },
        hours: p.hours,
        services: p.services,
        customers,
      }
    }
    if (b.operation === 'lookup' || b.operation === 'forget') {
      const phone = contact.shape.phone.parse(b.phone)
      if (b.operation === 'forget') {
        await t`delete from shop_contacts where phone=${phone}`
        await audit(t, uid, 'imported contact removed')
        return {}
      }
      const [found] = await t`select name from shop_contacts where phone=${phone}`
      check(found, 'No imported contact for this number.', 404)
      return { name: found.name }
    }
    const kind = z.enum(['customers', 'services']).parse(b.operation)
    const rows =
      kind === 'customers'
        ? z.array(contact).min(1).max(100).parse(b.rows)
        : z.array(service).min(1).max(30).parse(b.rows)
    let added = 0
    for (const row of rows) {
      if ('phone' in row) {
        const inserted =
          await t`insert into shop_contacts ${t(row)} on conflict(phone) do nothing returning phone`
        added += inserted.length
      } else {
        const inserted =
          await t`insert into services ${t({ ...row, visible: false })} on conflict(id) do nothing returning id`
        added += inserted.length
      }
    }
    invalid(added > 0, 'All rows already exist. Existing records were kept.')
    await audit(t, uid, kind + ' imported', null, String(added))
    return { added, skipped: rows.length - added }
  })
}
