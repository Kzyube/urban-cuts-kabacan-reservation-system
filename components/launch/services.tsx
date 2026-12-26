import { Services } from '../owner'
import type { StageProps } from './stages'
export function Menu({ d, refresh, next }: StageProps) {
  return (
    <>
      <p>
        Open a haircut to rename it, adjust its price and timing, or hide it. Save each one you edit. Set
        the deposit to zero for payment at the shop only.
      </p>
      <Services d={d} refresh={refresh} guided />
      <p className="setup-note">
        {d.services.filter((s) => s.visible).length} visible services. Assign barbers in the next step.
        To show a hidden service again, assign it to an active barber first.
      </p>
      <button className="btn" onClick={next}>
        Continue to team
      </button>
    </>
  )
}
