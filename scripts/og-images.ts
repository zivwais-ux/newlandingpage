// יוצר את תמונות השיתוף (og) לכל עמוד: public/og/<name>.png, 1200×630.
// מצויר בדפדפן אמיתי (Chromium) כדי שהעברית תצא בכיוון הנכון. מריצים אחרי שינוי כותרת או מאמר חדש:
//   FONT_DIR=<folder with rubik-hebrew-600-normal.woff2 etc. from @fontsource/rubik> npx tsx scripts/og-images.ts
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { articles, articlesPage } from "../src/content/articles";
import { services } from "../src/content/services";
import { hero, nav } from "../src/content/site";
import { accessibility, privacy, terms } from "../src/content/legal";

const FONT_DIR = process.env.FONT_DIR;
if (!FONT_DIR) throw new Error("FONT_DIR is required (the files folder of @fontsource/rubik)");
const font = (subset: string, w: number) =>
  `data:font/woff2;base64,${readFileSync(join(FONT_DIR, `rubik-${subset}-${w}-normal.woff2`)).toString("base64")}`;

const fontFaces = [500, 600]
  .flatMap((w) => ["hebrew", "latin"].map((s) => `@font-face{font-family:Rubik;font-weight:${w};src:url(${font(s, w)}) format("woff2")}`))
  .join("");

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function page(title: string, tag: string, sub: string) {
  return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${fontFaces}
  *{margin:0;box-sizing:border-box}
  html{overflow:hidden}
  .bg{position:absolute;inset:0;overflow:hidden}
  body{width:1200px;height:630px;background:#0f3d24;color:#fff;font-family:Rubik,sans-serif;display:flex;flex-direction:column;justify-content:space-between;padding:64px 72px;position:relative;overflow:hidden}
  .disc{position:absolute;left:-140px;bottom:-220px;width:560px;height:560px;border-radius:50%;background:#1d5636}
  .top{display:flex;justify-content:space-between;align-items:center;position:relative}
  .brand{font-size:34px;font-weight:600;letter-spacing:-.01em;direction:ltr}
  .brand i{display:inline-block;width:12px;height:12px;border-radius:50%;background:#a8c3ae;margin-left:4px}
  .tag{background:#a8c3ae;color:#0f3d24;font-size:26px;font-weight:600;padding:8px 22px;border-radius:999px}
  h1{position:relative;font-size:${title.length > 48 ? 62 : 74}px;font-weight:600;line-height:1.12;letter-spacing:-.02em;max-width:980px;text-wrap:balance}
  .bottom{position:relative;display:flex;justify-content:space-between;align-items:flex-end;font-size:28px;font-weight:500;color:#a8c3ae}
  .url{direction:ltr;color:#fff}
  </style></head><body><div class="bg"><span class="disc"></span></div>
  <div class="top"><span class="tag">${esc(tag)}</span><span class="brand">ZIV solutions<i></i></span></div>
  <h1>${esc(title)}</h1>
  <div class="bottom"><span>${esc(sub)}</span><span class="url">zivsolution.com</span></div>
  </body></html>`;
}

const jobs: [string, string, string, string][] = [
  ["home", hero.titleLines.join(" "), "מערכות AI לעסקים", nav.tagline],
  ["articles", "מדריכים ומאמרים על AI לעסקים קטנים", articlesPage.title, nav.tagline],
  ...articles.map((a) => [a.slug, a.title, a.tag, "מאמר מאת זיו ויסמן"] as [string, string, string, string]),
  ...services.map((a) => [a.slug, a.title, a.tag, nav.tagline] as [string, string, string, string]),
  ["terms", terms.title, "מסמכים", nav.tagline],
  ["privacy", privacy.title, "מסמכים", nav.tagline],
  ["accessibility", accessibility.title, "מסמכים", nav.tagline],
];

const out = join(process.cwd(), "public/og");
mkdirSync(out, { recursive: true });
async function main() {
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [name, title, tag, sub] of jobs) {
  await tab.setContent(page(title, tag, sub), { waitUntil: "load" });
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: join(out, `${name}.png`) });
  console.log("og:", name);
}
await browser.close();
}

main();
