import type { Visit } from './model'
import { minute } from './model'

export const issueTypes = ['amount', 'not-found', 'duplicate', 'late', 'refund', 'other'] as const
export const issueGuidance = {
  amount: {
    label: 'Amount differs',
    next: 'Record the amount discrepancy and arrange customer follow-up.',
  },
  'not-found': {
    label: 'Transaction not found',
    next: 'Record what was checked and contact the customer for follow-up.',
  },
  duplicate: {
    label: 'Possible duplicate',
    next: 'Record the related booking and refer the case to the owner.',
  },
  late: { label: 'Late payment', next: 'Check the current booking status before arranging follow-up.' },
  refund: { label: 'Refund follow-up', next: 'Record the shop’s refund decision and progress.' },
  other: { label: 'Other issue', next: 'Describe the issue and the next action.' },
} as const

type PaymentVisit = Pick<Visit, 'state' | 'claim' | 'credit' | 'problem' | 'hold_until'>

export function paymentProgress(v: PaymentVisit) {
  if (!v.hold_until && !v.claim && !v.credit) return null
  const submitted = Boolean(v.claim || v.credit)
  const verified = v.credit > 0
  const followUp = Boolean(v.problem || v.claim === 'exception' || v.claim === 'released')
  const current: 'followup' | 'verified' | 'review' | 'ended' | 'submit' = followUp
    ? 'followup'
    : verified
      ? 'verified'
      : v.state === 'review'
        ? 'review'
        : v.state === 'expired' || v.state === 'cancelled' || v.state === 'declined'
          ? 'ended'
          : 'submit'
  return { submitted, verified, current }
}

export function reviewTiming(submitted: string, now: number, targetMinutes: number) {
  const at = Date.parse(submitted)
  if (!Number.isFinite(at)) return null
  const elapsed = Math.max(0, Math.floor((now - at) / minute))
  const remaining = Math.ceil((at + targetMinutes * minute - now) / minute)
  return { elapsed, remaining, overdue: now >= at + targetMinutes * minute }
}
