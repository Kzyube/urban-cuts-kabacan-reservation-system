import type { Metadata } from 'next'
import Image from 'next/image'
import { ArrowUpRight } from '@phosphor-icons/react/dist/ssr/ArrowUpRight'
import { Header, SiteFooter } from '@/components/ui'
import { articles } from '@/content/journal'

export const metadata: Metadata = { title: 'Journal | Urban Cuts Kabacan' }

export default function Journal() {
  const [featured, ...rest] = articles
  return (
    <>
      <Header />
      <main id="main">
        <section className="journal-masthead wrap">
          <h1>The journal</h1>
          <p>Haircut ideas and practical notes for your next visit.</p>
        </section>
        <section className="wrap journal-index">
          <a className="journal-feature" href={'/journal/' + featured.slug}>
            <div className="journal-image">
              <Image src={featured.image} alt="" fill priority sizes="(max-width: 760px) 100vw, 55vw" />
            </div>
            <div className="journal-card-copy">
              <small>{featured.category}</small>
              <h2>{featured.title}</h2>
              <p>{featured.summary}</p>
              <span>
                Read article <ArrowUpRight size={20} />
              </span>
            </div>
          </a>
          <div className="journal-grid">
            {rest.map((article) => (
              <a className="journal-card" key={article.slug} href={'/journal/' + article.slug}>
                <div className="journal-image">
                  <Image src={article.image} alt="" fill sizes="(max-width: 760px) 100vw, 45vw" />
                </div>
                <div className="journal-card-copy">
                  <small>{article.category}</small>
                  <h2>{article.title}</h2>
                  <p>{article.summary}</p>
                  <span>
                    Read article <ArrowUpRight size={18} />
                  </span>
                </div>
              </a>
            ))}
          </div>
          <p className="image-note">Illustrative stock photography</p>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
