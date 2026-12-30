import { articles } from "@/content/articles";
import { services } from "@/content/services";
import { about, build, business, hero, nav, plans } from "@/content/site";

export const dynamic = "force-static";

// llms.txt: תקציר קריא של האתר בשביל כלי AI (ChatGPT, Claude, Perplexity), שנבנה מאותו תוכן של האתר.
export function GET() {
  const url = business.siteUrl;
  const text = [
    `# ${nav.wordmark}`,
    "",
    `> ${hero.subtitle}`,
    "",
    `${business.name}. ${about.title}. אזור שירות: ${business.area}, וגם בזום מכל הארץ.`,
    "",
    "## מה בונים",
    ...build.examples.map((e) => `- ${e.system} (${e.who}): ${e.gives}`),
    "",
    "## מסלולים",
    ...plans.items.map((p) => `- ${p.name}: ${p.text}`),
    "",
    "## הסבר על כל שירות",
    ...services.map((a) => `- [${a.title}](${url}/articles/${a.slug}): ${a.description}`),
    "",
    "## מאמרים",
    ...articles.map((a) => `- [${a.title}](${url}/articles/${a.slug}): ${a.description}`),
    "",
    "## יצירת קשר",
    `- וואטסאפ וטלפון: ${business.phoneDisplay}`,
    `- אימייל: ${business.email}`,
    `- אתר: ${url}`,
    `- אינסטגרם: ${business.instagram}`,
    `- לינקדאין: ${business.linkedin}`,
    "",
  ].join("\n");
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
