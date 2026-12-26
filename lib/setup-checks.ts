import type { Shop } from './model'
export function sampleContact(shop: Pick<Shop, 'address' | 'facebook'>) {
  return (
    shop.address.trim() === 'Studio 04, Sample Plaza (demo)' ||
    shop.facebook.trim() === 'https://github.com/libresuitex/librebarber/blob/main/SUPPORT.md'
  )
}
