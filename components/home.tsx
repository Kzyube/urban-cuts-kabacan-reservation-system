'use client'
import { hasDirections } from '@/lib/model'
import { labels } from '@/lib/language'

import Image from 'next/image'
import { Clock } from '@phosphor-icons/react/dist/ssr/Clock'
import { MapPin } from '@phosphor-icons/react/dist/ssr/MapPin'
import { Scissors } from '@phosphor-icons/react/dist/ssr/Scissors'
import { ArrowUpRight } from '@phosphor-icons/react/dist/ssr/ArrowUpRight'
import { Plus } from '@phosphor-icons/react/dist/ssr/Plus'
import hero from '@/assets/editorial/hero.webp'
import Link from 'next/link'
import { haircutStyles } from '@/content/styles'
import { type Catalog, money, maps, clock, midnight, minute } from '@/lib/model'
import { Header, SiteFooter, Arrow, Terms, hoursText, useLoad, LoadState } from './ui'
import studio from '@/assets/editorial/studio-work.webp'
import { articles } from '@/content/journal'

function CutLines() {
  return (
    <svg className="cut-lines" viewBox="0 0 420 220" fill="none" aria-hidden="true">
      {Array.from({ length: 13 }, (_, i) => (
        <path
          key={i}
          d={`M ${12 + i * 15} 220 L ${130 + i * 15} 102 L ${270 + i * 15} 102 L ${370 + i * 15} 2`}
        />
      ))}
    </svg>
  )
}

export function Home({ initial }: { initial?: Catalog }) {
  const l = useLoad<Catalog>('catalog', {}, 0, !initial)
  const c = initial || l.data
  if (!c)
    return (
      <>
        <Header home />
        <main id="main" className="narrow">
          <h1>Loading shop</h1>
          <LoadState {...l} />
        </main>
      </>
    )
  const { shop, services, team } = c
  const b = shop.profile
  const t = labels(b.language)
  const faq = [
    [
      'Do I need an account?',
      'No. Book as a guest and save your private link to check or change your visit. An account keeps all your visits together.',
    ],
    ...(b.inclusion ? [['What’s included?', b.inclusion]] : []),
    [
      'Can I choose my barber?',
      'Choose a name or select any available barber to see the widest choice of times.',
    ],
    ...(shop.deposits
      ? [
          [
            'How does GCash priority work?',
            !c.gcash
              ? 'GCash is paused. You can request a visit for staff approval.'
              : 'A deposit holds the slot while staff check your payment. Wait for confirmation before visiting.',
          ],
        ]
      : []),
    [
      'Can I pay at the shop?',
      'We accept ' +
        b.payment +
        '. Choose “Request without a deposit.” Your time stays open until staff approve it.',
    ],
    [
      'Can I change my booking?',
      `Use your private link or My bookings at least ${shop.cutoff} minutes before your confirmed start. Contact the shop for later changes.`,
    ],
  ]
  return (
    <>
      <Header home />
      <main id="main">
        <section className="editorial-hero">
          <div className="editorial-hero-copy">
            <CutLines />
            <div className="hero-location">
              <MapPin size={17} weight="bold" /> {b.location}
            </div>
            <h1>
              <span>{b.headline}</span> <span>{b.secondLine}</span>
            </h1>
            <p>{b.intro || 'Reserve your chair at ' + b.name + '.'}</p>
            {!!b.branches.length && (
              <details className="branch-links">
                <summary>Choose another location</summary>
                {b.branches.map((branch) => (
                  <a key={branch.url} href={branch.url} rel="noreferrer">
                    {branch.name} <ArrowUpRight size={16} />
                  </a>
                ))}
              </details>
            )}
            <div className="hero-actions">
              <Link className="hero-book" href="/book">
                {t('Book a haircut')} <Arrow />
              </Link>
              <a className="hero-explore" href="#styles">
                {t('Explore styles')} <ArrowUpRight size={18} />
              </a>
            </div>
          </div>
          <div className="editorial-hero-photo">
            <Image
              src={b.hero ? '/shop-image/' + b.hero : hero}
              unoptimized={!!b.hero}
              alt={b.hero ? b.name : 'Portrait of a sculpted, swept-back haircut'}
              fill
              priority
              sizes="(max-width: 760px) 100vw, 48vw"
            />
            {!b.hero && (
              <div className="photo-caption">
                <span>Style reference</span>
                <strong>Sculpted quiff</strong>
              </div>
            )}
          </div>
        </section>
        <div className="shop-strip">
          <div>
            <Clock size={23} />
            <span>
              <small>{t('Shop hours')}</small>
              <strong>{hoursText(c)}</strong>
            </span>
          </div>
          <div>
            <MapPin size={23} />
            <span>
              <small>{t('Find us')}</small>
              <strong>{shop.address}</strong>
            </span>
          </div>
          <div>
            <Scissors size={23} />
            <span>
              <small>{t('With every cut')}</small>
              <strong>{b.inclusion || 'Choose your barber'}</strong>
            </span>
          </div>
        </div>
        <section id="styles" className="feature-section wrap">
          <div className="section-intro">
            <h2>{t('Haircut highlights')}</h2>
            <p>Find a look to bring to your next appointment.</p>
          </div>
          <div className="style-gallery">
            {haircutStyles.map((style) => (
              <figure key={style.name}>
                <div className="style-image">
                  <Image src={style.image} alt={style.alt} fill sizes="(max-width: 760px) 85vw, 32vw" />
                </div>
                <figcaption>
                  <h3>
                    <Link href={`/styles/${style.slug}`}>
                      {style.name} <ArrowUpRight size={20} />
                    </Link>
                  </h3>
                  <p>{style.detail}</p>
                </figcaption>
              </figure>
            ))}
          </div>
          <p className="image-note">Style inspiration · Stock photography</p>
        </section>
        <section id="prices" className="service-section">
          <div className="wrap service-layout">
            <div>
              <h2>{t('Service menu')}</h2>
              <p>{b.inclusion}</p>
            </div>
            <div className="service-list">
              {services.map((s) => (
                <a key={s.id} href={'/book?service=' + s.id}>
                  <span>
                    <strong>{s.name}</strong>
                    <small>{s.chair === 'adult' ? 'Adult' : 'Kids’'} chair</small>
                  </span>
                  <b>{money(s.price, b.currency)}</b>
                  <Arrow />
                </a>
              ))}
            </div>
          </div>
        </section>
        <section id="barbers" className="wrap feature-section team-section">
          <div className="section-intro">
            <h2>Choose your barber</h2>
            <p>Pick a name or see all available times.</p>
          </div>
          <div className="team-list">
            {team.map((m) => (
              <a key={m.id} href={'/book?barber=' + m.id}>
                <strong>{m.name}</strong>
                <Arrow />
              </a>
            ))}
            {!team.length && <p>Contact the shop for the current roster.</p>}
          </div>
          <Link className="text-action" href="/book">
            See all available times <Arrow />
          </Link>
        </section>
        <section className="story-band">
          <div className="story-image">
            <Image
              src={studio}
              fill
              alt="A barber working with a client"
              sizes="(max-width: 760px) 100vw, 48vw"
            />
          </div>
          <div className="story-copy">
            <h2>{t('Who we are')}</h2>
            <p>
              {b.story ||
                b.name + ' is a neighborhood barbershop. Choose your barber and reserve a time.'}
            </p>
            <a className="text-action" href="/about">
              Meet the studio <Arrow />
            </a>
            <small>Illustrative photography</small>
          </div>
        </section>
        <section className="wrap feature-section journal-preview">
          <div className="section-intro">
            <h2>From the journal</h2>
            <a className="text-action" href="/journal">
              All articles <Arrow />
            </a>
          </div>
          <div className="journal-grid">
            {articles.slice(0, 2).map((article) => (
              <a className="journal-card" key={article.slug} href={'/journal/' + article.slug}>
                <div className="journal-image">
                  <Image src={article.image} alt="" fill sizes="(max-width: 760px) 100vw, 45vw" />
                </div>
                <div className="journal-card-copy">
                  <small>{article.category}</small>
                  <h3>{article.title}</h3>
                  <p>{article.summary}</p>
                  <span>
                    Read article <ArrowUpRight size={18} />
                  </span>
                </div>
              </a>
            ))}
          </div>
        </section>
        <section id="visit" className="visit-section">
          <div className="wrap visit-layout">
            <div>
              <h2>Visit the shop</h2>
              <p>{shop.address}</p>
              <p>{hoursText(c)}</p>
              {hoursText(c).startsWith('See') &&
                c.hours.map((h) => (
                  <p key={h.dow}>
                    {
                      ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][
                        h.dow
                      ]
                    }{' '}
                    ·{' '}
                    {h.closed
                      ? 'Closed'
                      : [h.opens, h.closes]
                          .map((n) => clock(midnight(c.today) + n * minute))
                          .join(' – ')}
                  </p>
                ))}
            </div>
            <div className="visit-actions">
              {hasDirections(shop) && (
                <a className="hero-book" href={maps(shop)}>
                  {t('Get directions')} <ArrowUpRight size={20} />
                </a>
              )}
              {b.phone && <a href={'tel:' + b.phone}>{b.phone}</a>}
              <a href={shop.facebook}>
                Contact {b.name} <ArrowUpRight size={18} />
              </a>
            </div>
          </div>
        </section>
        <section className="wrap feature-section faq-section">
          <div>
            <h2>{t('Common questions')}</h2>
            <Terms shop={shop} />
          </div>
          <div className="faq-list">
            {faq.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <Plus size={19} />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter demo={shop.demo} />
    </>
  )
}
