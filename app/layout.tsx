import type { Metadata } from 'next'
import '@fontsource-variable/manrope'
import '@fontsource/barlow-condensed/700.css'
import '@fontsource/barlow-condensed/800.css'
import './globals.css'
import './identity.css'
import './editorial.css'
import './workspace.css'
export const metadata: Metadata = {
  title: 'Urban Cuts Kabacan | Book a haircut',
  description:
    'Choose a barber and reserve a haircut at RBM Compound, Kabacan Avenue. A free hair wash is included with every haircut.',
  robots: { index: false, follow: false },
  openGraph: {
    title: 'Urban Cuts Kabacan',
    description: 'Book a haircut in Kabacan. Every haircut includes a free hair wash.',
  },
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-PH">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  )
}
