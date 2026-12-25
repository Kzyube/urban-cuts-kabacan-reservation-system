import { LinkSimple } from '@phosphor-icons/react/dist/ssr/LinkSimple'
import { QrCode } from '@phosphor-icons/react/dist/ssr/QrCode'
import { Receipt } from '@phosphor-icons/react/dist/ssr/Receipt'
import { Clock } from '@phosphor-icons/react/dist/ssr/Clock'

export function PaymentGuide({ demo, expanded = false }: { demo: boolean; expanded?: boolean }) {
  const steps = [
    {
      icon: LinkSimple,
      title: 'Save your booking link',
      text: 'Keep the link so you can return to your booking.',
    },
    {
      icon: QrCode,
      title: demo ? 'Use the demo checkout' : 'Pay the deposit',
      text: demo
        ? 'No payment is made. Use a fictional reference.'
        : 'Scan or save the shop QR and pay the amount shown.',
    },
    {
      icon: Receipt,
      title: 'Submit the reference',
      text: 'Enter the GCash transaction reference on the booking page.',
    },
    {
      icon: Clock,
      title: 'Wait for confirmation',
      text: 'The shop reviews the payment before confirming your visit.',
    },
  ]
  return (
    <details className="payment-guide" open={expanded || undefined}>
      <summary>How GCash payment works</summary>
      <ol>
        {steps.map(({ icon: Icon, title, text }, index) => (
          <li key={title}>
            <span className="payment-guide-icon" aria-hidden="true">
              <Icon size={22} />
            </span>
            <div>
              <b>
                {index + 1}. {title}
              </b>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </details>
  )
}
