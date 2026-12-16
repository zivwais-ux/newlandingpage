import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/ArticleBody";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { articleBySlug, articles, articlesPage, readingMinutes } from "@/content/articles";
import { business, nav } from "@/content/site";
import { validateArticles } from "@/lib/content";

export const dynamicParams = false;

export function generateStaticParams() {
  return articles.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = articleBySlug((await params).slug);
  if (!a) return {};
  return {
    title: a.title,
    description: a.description,
    keywords: a.keywords,
    alternates: { canonical: `/articles/${a.slug}` },
    openGraph: { type: "article", title: a.title, description: a.description, url: `/articles/${a.slug}`, publishedTime: a.published },
    twitter: { title: a.title, description: a.description },
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  validateArticles();
  const a = articleBySlug((await params).slug);
  if (!a) notFound();
  // two more articles: the next ones in the list, wrapping around
  const i = articles.indexOf(a);
  const others = [1, 2].map((k) => articles[(i + k) % articles.length]);
  const url = `${business.siteUrl}/articles/${a.slug}`;
  const author = `${business.teacher} ויסמן`;
  const fmt = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "long", year: "numeric" });
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: a.title,
        description: a.description,
        datePublished: a.published,
        dateModified: a.published,
        inLanguage: "he-IL",
        keywords: a.keywords.join(", "),
        mainEntityOfPage: url,
        image: `${business.siteUrl}/og.png`,
        author: { "@type": "Person", name: author, url: business.siteUrl },
        publisher: { "@type": "Organization", name: nav.wordmark, url: business.siteUrl },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: nav.wordmark, item: `${business.siteUrl}/` },
          { "@type": "ListItem", position: 2, name: articlesPage.title, item: `${business.siteUrl}/articles` },
          { "@type": "ListItem", position: 3, name: a.title, item: url },
        ],
      },
    ],
  };
  return (
    <main id="main" className="article">
      <nav className="article__crumbs" aria-label="פירורי לחם">
        <Link href="/" className="link">
          {nav.wordmark}
        </Link>
        <span aria-hidden="true">/</span>
        <Link href="/articles" className="link">
          {articlesPage.title}
        </Link>
      </nav>
      <header className="article__head">
        <span className="acard__tag">{a.tag}</span>
        <h1>{a.title}</h1>
        <p className="article__meta">
          {author} · <time dateTime={a.published}>{fmt.format(new Date(a.published))}</time> · {readingMinutes(a)} דקות קריאה
        </p>
      </header>
      <ArticleBody blocks={a.body} />
      <section className="article__end" aria-labelledby="article-end">
        <h2 id="article-end">לסיכום</h2>
        <p>{a.closing}</p>
        <WhatsAppButton label={articlesPage.ctaLabel} location={`article-${a.slug}`} message={`היי זיו, קראתי את המאמר "${a.title}" ואשמח לשיחת אפיון חינם לעסק שלי`} />
      </section>
      <section className="article__more" aria-labelledby="article-more">
        <h2 id="article-more">{articlesPage.moreTitle}</h2>
        <ul className="articles__grid articles__grid--two">
          {others.map((o) => (
            <li key={o.slug} className="acard">
              <Link href={`/articles/${o.slug}`} className="acard__link">
                <span className="acard__tag">{o.tag}</span>
                <h3>{o.title}</h3>
                <p>{o.excerpt}</p>
                <span className="acard__go" aria-hidden="true">
                  {articlesPage.readLabel} ←
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/articles" className="link">
          {articlesPage.allArticles}
        </Link>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
    </main>
  );
}
