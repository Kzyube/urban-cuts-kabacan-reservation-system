export function paymentChoices(text: string) {
  return [
    ...new Set(
      text
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean),
    ),
  ]
}
export const defaults = {
  name: 'LibreBarber',
  location: 'Philippines',
  phone: '',
  headline: 'Good cuts.',
  secondLine: 'Good days.',
  intro: '',
  story: '',
  inclusion: 'Complimentary wash',
  primary: '#2448ed',
  accent: '#d9ff43',
  receipt: '',
  reminder: '',
  signature: '',
  payment: 'Cash',
  cancellation: '',
  currency: 'PHP',
  zone: 'Asia/Manila',
  language: 'en',
  branches: [] as { name: string; url: string }[],
  logo: '',
  hero: '',
}
export type Business = typeof defaults
export function profile(value?: Partial<Business>): Business {
  return { ...defaults, ...value }
}

// Only zones with a constant offset are supported by the minute-grid scheduler.
export const offsets: Record<string, number> = {
  'Asia/Manila': 480,
  'Asia/Singapore': 480,
  'Asia/Kuala_Lumpur': 480,
  'Asia/Hong_Kong': 480,
  'Asia/Bangkok': 420,
  'Asia/Jakarta': 420,
  'Asia/Tokyo': 540,
  'Asia/Kolkata': 330,
  'Asia/Dubai': 240,
  'Africa/Nairobi': 180,
  'Africa/Johannesburg': 120,
  'Pacific/Honolulu': -600,
  'America/Phoenix': -420,
  'America/Bogota': -300,
  UTC: 0,
}
export const zoneName = () =>
  typeof document === 'undefined'
    ? defaults.zone
    : document.documentElement.dataset.zone || defaults.zone
export const offset = (zone = zoneName()) => offsets[zone] ?? offsets[defaults.zone]
export const shopInstant = (value: string, zone = zoneName()) =>
  new Date(Date.parse(value + 'Z') - offset(zone) * 60000).toISOString()
export const zoneLabel = () => zoneName().split('/').pop()!.replaceAll('_', ' ')
export const currencies = [
  'PHP',
  'USD',
  'EUR',
  'GBP',
  'SGD',
  'MYR',
  'HKD',
  'THB',
  'INR',
  'AED',
  'KES',
  'ZAR',
  'CAD',
  'AUD',
  'NZD',
] as const
export const currencyCode = () =>
  typeof document === 'undefined'
    ? defaults.currency
    : document.documentElement.dataset.currency || defaults.currency

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const n = parseInt(hex.slice(i, i + 2), 16) / 255
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function readableBrand(primary: string, accent: string) {
  const light = luminance(accent) + 0.05
  return (
    light / (luminance(primary) + 0.05) >= 4.5 &&
    light / (luminance('#132044') + 0.05) >= 4.5 &&
    1.05 / (luminance(primary) + 0.05) >= 4.5
  )
}
