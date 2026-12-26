import { Merchant } from '../owner'
import type { StageProps } from './stages'
import { ProfileForm } from './profile'
import { paymentChoices } from '@/lib/business'
export function Payments(stage: StageProps) {
  const s = stage.d.shop
  return (
    <>
      <p>
        Start with payment at the shop. Customers can send a request without a deposit. A staff member
        must approve the request before the appointment is confirmed.
      </p>
      {s.profile.currency === 'PHP' ? (
        <details className="panel">
          <summary>
            GCash deposits ·{' '}
            {s.demo ? 'Simulation' : s.deposits ? 'Enabled' : s.qr ? 'Recipient saved' : 'Optional'}
          </summary>
          <div className="stack">
            <p>
              For deposits, set a service deposit above zero and assign payment review hours under
              Barbers and chairs. Add your refund terms in the next step.
            </p>
            <p>
              {stage.d.gcash
                ? 'Payment review is covered right now.'
                : 'GCash only appears while staff can cover checkout and review.'}
            </p>
            {s.demo ? (
              <p>This demo never transfers money. Do not upload a real QR.</p>
            ) : (
              <>
                <p>
                  Uploading a QR immediately pauses deposits. Check the recipient before reactivating
                  deposits at launch. Your host must allow live GCash.
                </p>
                <Merchant d={stage.d} refresh={stage.refresh} />
              </>
            )}
          </div>
        </details>
      ) : (
        <p>GCash deposits require PHP. You can still collect payment at the shop.</p>
      )}
      <ProfileForm key={s.revision} stage={stage} fields={['payment']}>
        {({ values: v, update }) => (
          <>
            <label>
              Payment methods at the shop
              <input
                maxLength={80}
                value={v.payment}
                onChange={(e) => update({ payment: e.target.value })}
                required
              />
            </label>
            <p>Separate up to six methods with commas. For example, Cash, Card.</p>
            <div className="panel">
              Customer choices · {paymentChoices(v.payment).join(' · ') || 'Enter a payment method'}
            </div>
          </>
        )}
      </ProfileForm>
    </>
  )
}
