import { articles, articleWords } from "@/content/articles";
import * as content from "@/content/site";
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

/** מאמת את המאמרים: המבנה, בלי מחירים, ולפחות 600 מילים בכל מאמר. נקרא בבניית עמודי המאמרים. */
export function validateArticles() {
  const result = articlesSchema.safeParse(articles);
  const issues = result.success ? [] : result.error.issues.map((i) => `  • ${i.path.join(".")}: ${i.message}`);
  for (const a of articles) if (articleWords(a) < 600) issues.push(`  • ${a.slug}: פחות מ-600 מילים`);
  if (issues.length) throw new Error(`המאמרים ב-src/content/articles.ts לא תקינים:\n${issues.join("\n")}`);
  return articles;
}
