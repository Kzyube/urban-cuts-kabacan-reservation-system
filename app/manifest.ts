import type { MetadataRoute } from 'next'
import { readBusiness } from '@/lib/read-business'
export const dynamic = 'force-dynamic'
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const shop = await readBusiness()
  return {
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    name: shop.name,
    short_name: Array.from(shop.name).slice(0, 16).join(''),
    description: shop.intro || 'Book a haircut and manage your visits.',
    background_color: shop.primary,
    theme_color: shop.primary,
    icons: [{ src: '/icon.svg', type: 'image/svg+xml', sizes: 'any' }],
    shortcuts: [
      { name: 'Book a haircut', url: '/book' },
      { name: 'My bookings', url: '/bookings' },
    ],
  }
}
