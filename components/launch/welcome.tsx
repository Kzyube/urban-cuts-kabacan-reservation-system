import type { StageProps } from './stages'
import { Scissors } from '@phosphor-icons/react/dist/ssr/Scissors'
export function Welcome({ d, next }: StageProps) {
  return (
    <div className="start-shop">
      <div className="shop-emblem">
        <Scissors weight="duotone" size={72} />
      </div>
      <h1>
        Welcome to <br />
        <span>LibreBarber.</span>
      </h1>
      <p>
        Let’s make this your shop. Start with your name and look, then set hours, prices and who can take
        appointments.
      </p>
      <p className="setup-note">
        {d.shop.demo
          ? 'This is a demo. Changes affect this sample shop only.'
          : d.shop.reservations
            ? 'Your shop already takes bookings. Saved changes are live.'
            : 'Bookings are paused. Saving a step updates your site without opening reservations.'}
      </p>
      <button className="btn" onClick={next}>
        Get started
      </button>
    </div>
  )
}
