import { articlePages, articles, articleWords } from "@/content/articles";
import * as content from "@/content/site";
import { textParts } from "./links";
import { articlesSchema, contentSchema } from "./schema";

/** מאמת את כל התוכן של הדף. נקרא בזמן הבנייה; תוכן שבור מכשיל את ה-build עם הודעה ברורה. */
export function validateContent() {
  const result = contentSchema.safeParse(content);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  • ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`התוכן ב-src/content/site.ts לא תקין:\n${issues}`);
  }
  return result.data;
}

/** מאמת את המאמרים ואת עמודי השירותים: המבנה, בלי מחירים, אורך (600 מילים במאמר, 250 בעמוד שירות), וקישורים פנימיים לעמוד קיים. נקרא בבניית עמודי המאמרים. */
export function validateArticles() {
  const result = articlesSchema.safeParse(articlePages);
  const issues = result.success ? [] : result.error.issues.map((i) => `  • ${i.path.join(".")}: ${i.message}`);
  const paths = new Set(articlePages.map((a) => `/articles/${a.slug}`));
  for (const a of articlePages) {
    const min = a.kind === "service" ? 250 : 600;
    if (articleWords(a) < min) issues.push(`  • ${a.slug}: פחות מ-${min} מילים`);
    for (const { href } of textParts(JSON.stringify(a))) {
      if (href?.startsWith("/") && (!paths.has(href) || href === `/articles/${a.slug}`)) issues.push(`  • ${a.slug}: קישור לא תקין ${href}`);
    }
  }
  if (issues.length) throw new Error(`המאמרים ב-src/content/articles.ts לא תקינים:\n${issues.join("\n")}`);
  return articles;
}
