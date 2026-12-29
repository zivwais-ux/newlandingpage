import type { MetadataRoute } from "next";
import { articlePages } from "@/content/articles";
import { business } from "@/content/site";

export const dynamic = "force-static";

// מפת האתר לגוגל: דף הבית, המאמרים והמסמכים. תאריכים קבועים (לא משתנים בכל בנייה).
const SITE_UPDATED = "2026-12-29";
const LEGAL_UPDATED = "2026-11-07";

export default function sitemap(): MetadataRoute.Sitemap {
  const url = business.siteUrl;
  const latest = articlePages.map((a) => a.published).sort().at(-1) ?? SITE_UPDATED;
  return [
    { url: `${url}/`, lastModified: SITE_UPDATED, changeFrequency: "monthly", priority: 1 },
    { url: `${url}/articles`, lastModified: latest, changeFrequency: "weekly", priority: 0.7 },
    ...articlePages.map((a) => ({ url: `${url}/articles/${a.slug}`, lastModified: a.published, changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: `${url}/terms`, lastModified: LEGAL_UPDATED, changeFrequency: "yearly", priority: 0.3 },
    { url: `${url}/privacy`, lastModified: LEGAL_UPDATED, changeFrequency: "yearly", priority: 0.3 },
    { url: `${url}/accessibility`, lastModified: LEGAL_UPDATED, changeFrequency: "yearly", priority: 0.3 },
  ];
}
