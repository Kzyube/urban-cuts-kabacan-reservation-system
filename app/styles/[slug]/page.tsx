import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from '@phosphor-icons/react/dist/ssr/ArrowLeft'
import { Header, SiteFooter, Arrow } from '@/components/ui'
import { findStyle, haircutStyles } from '@/content/styles'

type Props = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return haircutStyles.map(({ slug }) => ({ slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const style = findStyle((await params).slug)
  return { title: style ? style.name + ' | Urban Cuts Kabacan' : 'Style not found' }
}

export default async function StyleGuide({ params }: Props) {
  const style = findStyle((await params).slug)
  if (!style) notFound()
  return (
    <>
      <Header />
      <main id="main">
        <section className="style-guide">
          <div className="style-guide-copy">
            <Link href="/#styles" className="article-back">
              <ArrowLeft size={18} /> All highlights
            </Link>
            <h1>{style.name}</h1>
            <p>{style.detail}</p>
            <Link href="/book" className="hero-book">
              Book a haircut <Arrow />
            </Link>
          </div>
          <div className="style-guide-photo">
            <Image
              src={style.image}
              alt={style.alt}
              fill
              priority
              sizes="(max-width: 760px) 100vw, 50vw"
            />
          </div>
        </section>
        <section className="wrap style-discuss">
          <h2>Discuss with your barber</h2>
          <ul>
            {style.discuss.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
          <p className="image-note">
            Style inspiration · Stock photography. Your barber can help adapt the look to your hair.
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
