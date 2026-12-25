export const defaults = {
  name: 'Urban Cuts Kabacan',
  location: 'Kabacan, Philippines',
  phone: '',
  headline: 'Good cuts.',
  secondLine: 'Good days.',
  intro: '',
  story: '',
  inclusion: 'Complimentary wash',
  primary: '#2448ed',
  accent: '#d9ff43',
  receipt: '',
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
