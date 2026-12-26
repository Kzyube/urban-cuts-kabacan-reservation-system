import { ShopImages } from '../shop-images'
import type { StageProps } from './stages'
export function Photos({ d, refresh, next }: StageProps) {
  return (
    <>
      <p>
        Use a square logo and a wide photo of your shop. Publish one at a time. If you don’t have images
        yet, keep the default artwork.
      </p>
      <ShopImages key={d.shop.revision} shop={d.shop} refresh={refresh} />
      <button className="btn" onClick={next}>
        Continue
      </button>
    </>
  )
}
