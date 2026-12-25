import { readBusiness } from '@/lib/read-business'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import studio from '@/assets/editorial/studio-work.webp'
import { Header, SiteFooter, Arrow } from '@/components/ui'

export const metadata: Metadata = { title: 'About' }

export default async function About() {
  const b=await readBusiness()
  return (
    <>
      <Header />
      <main id="main">
        <section className="about-hero">
          <div className="about-heading">
            <p>{b.location}</p>
            <h1>Who we are</h1>
            <span>A place to find your next cut.</span>
          </div>
          <div className="about-photo">
            <Image
              src={studio}
              fill
              priority
              alt="Illustrative photo of a barber working with a client"
              sizes="(max-width: 760px) 100vw, 50vw"
            />
          </div>
        </section>
        <section className="wrap about-story">
          <h2>{b.name}</h2>
          <div className="prose">
            <p>
              {b.story || 'Choose a haircut, pick a barber and reserve an available time.'}
            </p>
            <p>
              {b.inclusion} You can book as a guest or use an account to
              keep your visits together.
            </p>
            <p>
              Prefer to pay at the shop? Send a request without a deposit. Staff will review it before
              your time is confirmed.
            </p>
            <Link className="hero-book" href="/book">
              Book a haircut <Arrow />
            </Link>
          </div>
        </section>
        <section className="about-next wrap">
          <h2>Plan your visit</h2>
          <div>
            <Link href="/#barbers">
              Choose a barber <Arrow />
            </Link>
            <Link href="/#visit">
              Location and hours <Arrow />
            </Link>
            <Link href="/journal">
              Read the style journal <Arrow />
            </Link>
          </div>
        </section>
        <p className="wrap image-note">Illustrative stock photography</p>
      </main>
      <SiteFooter />
    </>
  )
}
