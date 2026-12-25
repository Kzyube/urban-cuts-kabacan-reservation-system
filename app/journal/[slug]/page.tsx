import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from '@phosphor-icons/react/dist/ssr/ArrowLeft'
import { Header, SiteFooter, Arrow } from '@/components/ui'
import { articles, findArticle } from '@/content/journal'

type Props = { params: Promise<{ slug: string }> }
export function generateStaticParams() {
  return articles.map(({ slug }) => ({ slug }))
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = findArticle((await params).slug)
  return { title: article ? article.title : 'Article not found' }
}
export default async function Article({ params }: Props) {
  const article = findArticle((await params).slug)
  if (!article) notFound()
  return (
    <>
      <Header />
      <main id="main" className="article-page">
        <div className="wrap article-header">
          <Link className="article-back" href="/journal">
            <ArrowLeft size={18} /> All articles
          </Link>
          <small>{article.category}</small>
          <h1>{article.title}</h1>
          <p>{article.summary}</p>
        </div>
        <div className="wrap">
          <div className="article-image">
            <Image src={article.image} alt="" fill priority sizes="90vw" />
          </div>
        </div>
        <article className="prose article-body">
          {article.sections.map((section) => (
            <section key={section.title}>
              <h2>{section.title}</h2>
              <p>{section.text}</p>
            </section>
          ))}
          <Link className="hero-book" href="/book">
            Book a haircut <Arrow />
          </Link>
        </article>
        <section className="wrap related-articles">
          <h2>Keep reading</h2>
          <div>
            {articles
              .filter((item) => item.slug !== article.slug)
              .map((item) => (
                <Link key={item.slug} href={'/journal/' + item.slug}>
                  <small>{item.category}</small>
                  <strong>{item.title}</strong>
                  <span>
                    {item.summary} <Arrow />
                  </span>
                </Link>
              ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
