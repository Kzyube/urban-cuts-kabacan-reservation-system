import { Shell } from '@/components/ui'
export default function Missing() {
  return (
    <Shell narrow>
      <h1>Page not found</h1>
      <p>Return to Urban Cuts Kabacan to book or find a visit.</p>
      <a href="/" className="btn">
        Back home
      </a>
    </Shell>
  )
}
