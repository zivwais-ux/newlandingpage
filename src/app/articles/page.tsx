import type { Metadata } from "next";
import Link from "next/link";
import { articlesPage, readingMinutes } from "@/content/articles";
import { business, nav } from "@/content/site";
import { validateArticles } from "@/lib/content";
import { share } from "@/lib/share";

export const metadata: Metadata = {
  title: articlesPage.title,
  description: "מדריכים ומאמרים על AI לעסקים קטנים: בוט וואטסאפ, אוטומציות, CRM, ChatGPT לעסק ודף נחיתה עם Claude.",
  ...share(
    "/articles",
    `${articlesPage.title} | ${nav.wordmark}`,
    "מדריכים ומאמרים על AI לעסקים קטנים: בוט וואטסאפ, אוטומציות, CRM, ChatGPT לעסק ודף נחיתה עם Claude.",
    "articles",
  ),
};

// עמוד המאמרים: לא בתפריט העליון, רק בקישור מהפוטר. כרטיס לכל מאמר.
export default function ArticlesPage() {
  const articles = validateArticles();
  const fmt = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "long", year: "numeric" });
  const list = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: articles.map((a, i) => ({ "@type": "ListItem", position: i + 1, url: `${business.siteUrl}/articles/${a.slug}`, name: a.title })),
  };
  return (
    <main id="main" className="articles">
      <Link href="/" className="link articles__back">
        {articlesPage.backHome}
      </Link>
      <h1>{articlesPage.title}</h1>
      <p className="articles__intro">{articlesPage.intro}</p>
      <ul className="articles__grid">
        {articles.map((a) => (
          <li key={a.slug} className="acard">
            <Link href={`/articles/${a.slug}`} className="acard__link">
              <span className="acard__tag">{a.tag}</span>
              <h2>{a.title}</h2>
              <p>{a.excerpt}</p>
              <span className="acard__meta">
                <time dateTime={a.published}>{fmt.format(new Date(a.published))}</time> · {readingMinutes(a)} דקות קריאה
              </span>
              <span className="acard__go" aria-hidden="true">
                {articlesPage.readLabel} ←
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(list) }} />
    </main>
  );
}
