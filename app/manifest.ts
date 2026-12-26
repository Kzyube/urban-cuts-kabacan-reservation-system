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
    icons: ['192', '512', 'mask'].map((size) => ({
      src: '/app-icon/' + size + '?v=' + shop.logo + shop.primary.slice(1) + shop.accent.slice(1),
      sizes: size === '192' ? '192x192' : '512x512',
      type: 'image/png',
      purpose: size === 'mask' ? ('maskable' as const) : ('any' as const),
    })),
    shortcuts: [
      { name: 'Book a haircut', url: '/book' },
      { name: 'My bookings', url: '/bookings' },
    ],
  }
}
