import type { Metadata } from "next";
import Link from "next/link";
import { articlePages, articlesPage, readingLabel, type Article } from "@/content/articles";
import { services } from "@/content/services";
import { business, nav } from "@/content/site";
import { validateArticles } from "@/lib/content";
import { share } from "@/lib/share";

export const metadata: Metadata = {
  title: articlesPage.heading,
  description: "מדריכים ומאמרים על AI לעסקים קטנים: בוט וואטסאפ, אוטומציות, CRM, ChatGPT לעסק ודף נחיתה עם Claude.",
  ...share(
    "/articles",
    `${articlesPage.heading} | ${nav.wordmark}`,
    "מדריכים ומאמרים על AI לעסקים קטנים: בוט וואטסאפ, אוטומציות, CRM, ChatGPT לעסק ודף נחיתה עם Claude.",
    "articles",
  ),
};

const fmt = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "long", year: "numeric" });

function Card({ a }: { a: Article }) {
  return (
    <li className="acard">
      <Link href={`/articles/${a.slug}`} className="acard__link">
        <span className="acard__tag">{a.tag}</span>
        <h3>{a.title}</h3>
        <p>{a.excerpt}</p>
        <span className="acard__meta">
          {a.kind !== "service" && (
            <>
              <time dateTime={a.published}>{fmt.format(new Date(a.published))}</time> ·{" "}
            </>
          )}
          {readingLabel(a)}
        </span>
        <span className="acard__go" aria-hidden="true">
          {articlesPage.readLabel} ←
        </span>
      </Link>
    </li>
  );
}

// עמוד המאמרים: לא בתפריט העליון, רק בקישור מהפוטר. כרטיס לכל שירות, ואחריהם כרטיס לכל מאמר.
export default function ArticlesPage() {
  const articles = validateArticles();
  const list = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: articlePages.map((a, i) => ({ "@type": "ListItem", position: i + 1, url: `${business.siteUrl}/articles/${a.slug}`, name: a.title })),
  };
  return (
    <main id="main" className="articles">
      <Link href="/" className="link articles__back">
        {articlesPage.backHome}
      </Link>
      <h1>{articlesPage.heading}</h1>
      <p className="articles__intro">{articlesPage.intro}</p>
      <h2 className="articles__group">{articlesPage.servicesTitle}</h2>
      <ul className="articles__grid">
        {services.map((a) => (
          <Card key={a.slug} a={a} />
        ))}
      </ul>
      <h2 className="articles__group">{articlesPage.articlesTitle}</h2>
      <ul className="articles__grid">
        {articles.map((a) => (
          <Card key={a.slug} a={a} />
        ))}
      </ul>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(list) }} />
    </main>
  );
}
