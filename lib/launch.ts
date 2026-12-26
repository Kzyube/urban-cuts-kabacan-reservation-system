import { check, transaction, live, audit, type Input } from './db'
import { ownerOnly } from './admin'
import { firstOpening, setupStamp } from './setup-preview'
import { sampleContact } from './setup-checks'
import { covered } from './schedule'
import { paymentChoices } from './business'

export async function launch(b: Input, uid: string | null) {
  return transaction(async (t) => {
    const p = await ownerOnly(t, uid)
    const s = p.shop
    const [stored] =
      await t`select reservations,deposits,current_user='urban_runtime' as restricted from shop where id=1`
    const production = live() && !s.demo
    const host =
      production &&
      stored.restricted &&
      process.env.ALLOW_LIVE_RESERVATIONS === 'true' &&
      Boolean(
        process.env.SUPABASE_URL &&
        process.env.SUPABASE_ANON_KEY &&
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      )
    const visible = p.services.filter((s) => s.visible)
    const test = b.proof === setupStamp(p, uid!)
    const checks = [
      {
        text: 'Shop name and address',
        step: 6,
        ok:
          Boolean(s.profile.name.trim() && s.address.trim() && s.facebook && !sampleContact(s)) ||
          s.demo,
      },
      { text: 'Weekly opening hours', step: 8, ok: p.hours.some((h) => !h.closed) },
      { text: 'Visible services', step: 9, ok: visible.length > 0 },
      {
        text: 'Barbers, shifts and chairs for each service',
        step: 10,
        ok:
          visible.length > 0 &&
          visible.every(
            (service) =>
              p.chairs.some((c) => c.active && c.kind === service.chair) &&
              p.team.some(
                (m) =>
                  m.barber &&
                  m.active &&
                  m.skills.includes(service.id) &&
                  p.shifts.some((shift) => shift.staff === m.id),
              ),
          ),
      },
      {
        text: 'At least one available appointment',
        step: 8,
        ok: visible.some((service) => Boolean(firstOpening(p, service.id))),
      },
      { text: 'A way to pay at the shop', step: 11, ok: paymentChoices(s.profile.payment).length > 0 },
      { text: 'Practice booking with these settings', step: 13, ok: test },
    ]
    const canOpen = Boolean(s.demo || host)
    const canDeposit = Boolean(
      (s.demo || (host && process.env.ALLOW_LIVE_GCASH === 'true' && s.qr !== 'simulation')) &&
      visible.some((service) => service.deposit > 0) &&
      covered({ ...p, shop: { ...s, deposits: true } }),
    )
    if (b.open === true) {
      check(
        !stored.reservations,
        'Bookings are already enabled in Settings. Check your host before making changes.',
        409,
      )
      check(b.confirmed === true && canOpen, 'Confirm your review and check host permissions.', 409)
      check(
        checks.every((c) => c.ok),
        'Review incomplete steps or run another practice booking.',
        409,
      )
      const deposits = b.deposits === true
      check(
        !deposits || (canDeposit && b.approved === true),
        'Verify the GCash recipient, refund policy and reviewer coverage.',
        409,
      )
      await t`update shop set reservations=true,deposits=${deposits},approved=${deposits},revision=revision+1 where id=1`
      await audit(
        t,
        uid,
        'Owner opened reservations',
        null,
        deposits ? 'GCash enabled' : 'In person only',
      )
    }
    return {
      checks,
      canOpen,
      canDeposit,
      open: s.reservations || b.open === true,
      configured: Boolean(stored.reservations),
      demo: s.demo,
    }
  })
}
