// בדיקת קצה-לקצה של האתר הבנוי (out/) בדפדפן אמיתי.
// הרצה: npm run build && npm run verify
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";
import { imageSnapshot } from "./image-snapshot.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const OUT = join(ROOT, "out");
const NUMBER = "972548044345";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain", ".ico": "image/x-icon" };

if (!existsSync(join(OUT, "index.html"))) {
  console.error("אין build. הריצו קודם: npm run build");
  process.exit(1);
}

const server = createServer((req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
  let file = join(OUT, path);
  if (existsSync(file + ".html")) file += ".html";
  else if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!file.startsWith(OUT) || !existsSync(file)) {
    res.writeHead(404).end("not found");
    return;
  }
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const URL_ = `http://127.0.0.1:${server.address().port}/`;

const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });
// Tag Manager is answered locally with an empty script, so the checks never reach the real statistics
const newPage = browser.newPage.bind(browser);
let gtmLoads = 0;
browser.newPage = async (options) => {
  const p = await newPage(options);
  await p.route("https://www.googletagmanager.com/**", (r) => {
    if (r.request().url().endsWith("/gtm.js?id=GTM-NNF4LQQV")) gtmLoads++;
    return r.fulfill({ status: 200, contentType: "text/javascript", body: "" });
  });
  return p;
};
try {
  // 1. התמונות: אותם קבצים בדיוק, ואותן תמונות באותם מקומות בדף
  const baseline = JSON.parse(readFileSync(join(ROOT, "tests/images-baseline.json"), "utf8"));
  const files = {};
  for (const f of readdirSync(join(ROOT, "public/img")).sort()) files[f] = createHash("sha256").update(readFileSync(join(ROOT, "public/img", f))).digest("hex");
  check("קבצי התמונות לא השתנו (תוכן, שמות, כמות)", JSON.stringify(files) === JSON.stringify(baseline.files), JSON.stringify(files));
  const onPage = await imageSnapshot(URL_, browser);
  check("התמונות בדף זהות לפני ואחרי (קובץ, alt, מיקום)", JSON.stringify(onPage) === JSON.stringify(baseline.onPage));

  for (const width of [375, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto(URL_, { waitUntil: "networkidle" });

    const info = await page.evaluate(() => {
      const h1 = document.querySelector("h1");
      const lines = [...h1.querySelectorAll("span")].map((s) => Math.round(s.getBoundingClientRect().height / parseFloat(getComputedStyle(s).lineHeight)));
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        h1: h1.innerText.replace(/\s+/g, " "),
        h1Lines: lines.reduce((a, b) => a + b, 0),
        heroText: document.querySelector(".hero").innerText,
        allText: document.body.innerText + " " + [...document.querySelectorAll("[aria-label], [alt]")].map((e) => e.getAttribute("aria-label") ?? e.getAttribute("alt")).join(" ") + " " + document.title,
        wa: [...document.querySelectorAll('a[href*="wa.me"]')].map((a) => a.href),
        floating: document.querySelector("[data-floating-whatsapp], .float-wa") !== null,
        pink: [...document.querySelectorAll("*")].some((el) => /248, 199, 201/.test(getComputedStyle(el).backgroundColor)),
        // an amount, not the words "אלפי שקלים" about other courses; the example systems on the iPhone
        // ([data-ui]: a payroll, an invoice) may show amounts, Ziv's own prices never appear
        prices: (() => {
          const copy = document.body.cloneNode(true);
          copy.querySelectorAll("[data-ui]").forEach((el) => el.remove());
          return /₪|ש״ח|\d[\d,.]*\s*(אלף\s*)?שקלים/.test(copy.textContent);
        })(),
      };
    });
    check(`${width}px: אין גלילה הצידה`, info.overflow <= 0, `${info.overflow}px`);
    check(`${width}px: הכותרת הראשית בשתי שורות לכל היותר`, info.h1Lines <= 2, `${info.h1Lines} שורות`);
    check(`${width}px: "בלי להיות טכנולוגי" בכותרת`, info.h1.includes("בלי להיות טכנולוגי"), info.h1);
    check(`${width}px: "מערכות AI" בהירו`, info.heroText.includes("מערכות AI"));
    check(`${width}px: אין יותר שיעורים פרטיים בדף`, !/שיעור|מורה פרטי/.test(info.allText), info.allText.match(/.{0,20}(שיעור|מורה פרטי).{0,20}/)?.[0]);
    check(
      `${width}px: כל ${info.wa.length} קישורי הוואטסאפ פותחים את 054-804-4345 עם הודעה מוכנה`,
      info.wa.length >= 6 && info.wa.every((h) => { const u = new URL(h); return u.pathname === `/${NUMBER}` && (u.searchParams.get("text") ?? "").startsWith("היי זיו"); }),
    );
    check(`${width}px: אין כפתור וואטסאפ צף (הכפתור שבתפריט תמיד גלוי)`, !info.floating);
    check(`${width}px: אין יותר ורוד באתר`, !info.pink);
    check(`${width}px: אין מחירים`, !info.prices);
    check(`${width}px: אין שגיאות בקונסול`, errors.length === 0, errors.join(" | "));
    await page.close();
  }

  // 2. הבורר "מה בונים" מחליף דוגמה ואת ההודעה המוכנה
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await page.goto(URL_, { waitUntil: "networkidle" });
  const ctaHref = () => page.getAttribute(".build__cta a", "href");
  const before = new URL(await ctaHref()).searchParams.get("text");
  await page.getByRole("button", { name: "נותני שירות" }).tap();
  await page.waitForTimeout(350);
  const after = new URL(await ctaHref()).searchParams.get("text");
  const title = await page.textContent(".build__fact b");
  const shown = await page.getAttribute(".build__screen", "data-screen");
  const field = await page.getAttribute(".build__disc", "data-field");
  check("בורר העסקים: המערכת והמסך מתחלפים", title === "CRM שמסדר פניות" && shown === "crm", `${title} / ${shown}`);
  check("בורר העסקים: ההודעה המוכנה מותאמת לסוג העסק", before.includes("קליניקה") && after.includes("נותן/ת שירות"), after);
  // every business shows a different system, each with something happening in it
  const screens = [];
  for (let i = 0; i < 5; i++) {
    await page.locator(".build__name").nth(i).tap();
    await page.waitForTimeout(150);
    screens.push(await page.evaluate(() => ({ kind: document.querySelector(".build__screen").dataset.screen, items: document.querySelectorAll(".build__screen .wa__msg, .build__screen .sys-in").length })));
  }
  check("מה בונים: חמש מערכות שונות, בכל אחת לפחות 3 פריטים", new Set(screens.map((x) => x.kind)).size === 5 && screens.every((x) => x.items >= 3), JSON.stringify(screens));
  // the AI bar on each app screen ends in its "done" state once the screen has played out
  const aiDone = [];
  for (let i = 1; i < 5; i++) {
    await page.locator(".build__name").nth(i).tap();
    await page.waitForTimeout(4500);
    aiDone.push(await page.evaluate(() => {
      const done = document.querySelector(".build__screen .ai-bar .chip-to");
      return !!done && +getComputedStyle(done).opacity > 0.95;
    }));
  }
  check("מה בונים: בכל מערכת פס ה-AI מגיע למצב 'בוצע'", aiDone.every(Boolean), JSON.stringify(aiDone));
  await page.getByRole("button", { name: "נותני שירות" }).tap();
  await page.waitForTimeout(150);
  check("בורר העסקים: הדיסק מחליף צבע לירוק כהה", field === "forest", field);
  check("בורר העסקים: הכפתור הנבחר מסומן ל-aria", (await page.getAttribute('button.build__name[aria-pressed="true"]', "id")) === null && (await page.locator('button.build__name[aria-pressed="true"]').innerText()).includes("נותני שירות"));

  // 3. הקופון עם הטופס התאחד עם הפוטר: #contact מוביל לקריאה לפעולה בפוטר, והעמוד קצר
  const contactInfo = await page.evaluate(() => ({
    coupon: document.querySelectorAll(".coupon, .intro").length,
    contactInFooter: !!document.querySelector("footer #contact.footer__cta"),
  }));
  check("אין יותר חלק פתיחה וקופון נפרדים; #contact מוביל לפוטר", contactInfo.coupon === 0 && contactInfo.contactInFooter, JSON.stringify(contactInfo));

  // 4. שיחות שנראות אמיתיות, אייקונים בפתיחה, ופוטר בלי בלוקים של אותיות
  check("שיחת הוואטסאפ: שעה ווי כפול כחול", (await page.locator(".how__card--1 .phone--wa .wa__meta").first().innerText()).includes("10:42") && (await page.locator(".how__card--1 .phone--wa .wa__ticks").count()) === 1);
  // the system's conversation in the iPhone: status bar, "automatic reply", the customer and the business both talk
  await page.getByRole("button", { name: "קליניקה או מספרה" }).tap();
  await page.waitForTimeout(150);
  const sys = await page.evaluate(() => {
    const ph = document.querySelector(".build__object .phone--wa");
    return { status: !!ph?.querySelector(".phone__status"), sub: ph?.querySelector(".wa__who > span")?.textContent, out: ph?.querySelectorAll(".wa__msg--out").length, in: ph?.querySelectorAll(".wa__msg--in").length };
  });
  check("מה בונים: שיחת וואטסאפ אמיתית בין לקוח למערכת של העסק", sys.status && sys.sub === "מענה אוטומטי" && sys.out >= 1 && sys.in >= 1 && sys.out + sys.in >= 3, JSON.stringify(sys));
  check(
    "משפט הפתיחה בהירו: קו כתב-יד מתחת ל'מערכת שעובדת'",
    (await page.locator(".hero__sub .intro__mark .intro__line").count()) === 1 &&
      (await page.locator(".hero__sub .intro__mark").innerText()).trim() === "מערכת שעובדת" &&
      (await page.locator(".hero__sub").innerText()).startsWith("במקום עוד קורס, בונים יחד"),
  );
  check("הפוטר: אין יותר בלוקים של אותיות", (await page.locator("footer svg.mark, footer .mark").count()) === 0);
  const creds = await page.locator(".about__list b").allInnerTexts();
  const diplomaHref = await page.getAttribute(".about__diploma", "href");
  check("עליי: שתי שורות הכשרה (הראשונה האוניברסיטה העברית) ותעודה שנפתחת בגודל מלא, בלי קופסאות ריקות", creds.length === 2 && creds[0].startsWith("בוגר קורס מפתחי AI באוניברסיטה העברית") && diplomaHref === "/img/diploma.webp" && (await page.locator(".about__card").count()) === 0, creds.join(" | "));
  for (const [width, max] of [[1440, 820], [390, 1050]]) {
    const ap = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    await ap.goto(URL_, { waitUntil: "networkidle" });
    const a = await ap.evaluate(() => {
      const img = document.querySelector(".about__photo img").getBoundingClientRect();
      const frame = document.querySelector(".about__photo").getBoundingClientRect();
      return { h: Math.round(document.querySelector("#about").getBoundingClientRect().height), ratio: img.height / img.width, fits: img.height <= frame.height + 1 && img.width <= frame.width + 1 };
    });
    check(`${width}px: עליי: התמונה שלמה (בלי חיתוך) והחלק קצר`, Math.abs(a.ratio - 1477 / 900) < 0.01 && a.fits && a.h <= max, JSON.stringify(a));
    await ap.close();
  }
  check("עליי: פסקה אחת קצרה", (await page.locator(".about__lead").count()) === 1 && (await page.locator(".about__lead").innerText()).length <= 280);
  check(
    "הירו: הודעת הוואטסאפ הצפה היא ההודעה המוכנה, ושורת אמון של שלושה פריטים",
    (await page.locator(".hero__bubble .wa__msg").innerText()).startsWith("היי זיו") && (await page.locator(".hero__trust li").count()) === 3,
  );
  check("הלוגו 'ZIV solutions' בתפריט ובפוטר", (await page.locator(".nav .logo").innerText()).replace(/\s+/g, " ").trim() === "ZIV solutions" && (await page.locator("footer .logo").count()) === 1);
  const heroBg = await page.evaluate(() => getComputedStyle(document.querySelector(".hero")).backgroundColor);
  check("הירו: רקע ירוק יער וכותרת לבנה", heroBg === "rgb(15, 61, 36)" && (await page.evaluate(() => getComputedStyle(document.querySelector(".hero h1")).color)) === "rgb(255, 255, 255)", heroBg);
  await page.evaluate(() => window.scrollTo({ top: 3000, behavior: "instant" }));
  await page.waitForTimeout(150);
  const navTop = await page.evaluate(() => Math.round(document.querySelector(".nav").getBoundingClientRect().top));
  check("התפריט נשאר צף למעלה גם אחרי גלילה", navTop >= 0 && navTop <= 24, String(navTop));
  for (const width of [390, 1440]) {
    const wp = await browser.newPage({ viewport: { width, height: 844 } });
    await wp.goto(URL_, { waitUntil: "networkidle" });
    await wp.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight / 2, behavior: "instant" }));
    await wp.waitForTimeout(150);
    const btn = await wp.evaluate(() => {
      const a = document.querySelector('.nav a[href*="wa.me"]');
      const r = a.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight && getComputedStyle(a).visibility === "visible";
    });
    check(`${width}px: כפתור הוואטסאפ שבתפריט גלוי באמצע הדף`, btn);
    await wp.close();
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  const strip = await page.locator(".strip__list:not([aria-hidden]) li").allInnerTexts();
  check("הפוטר: הפס הנע מציג את כל המערכות מהדוגמאות", strip.length === 5 && strip.includes("בוט שקובע תורים"), strip.join(" | "));
  check("הפוטר: בלי השורה הכפולה 'או התקשרו'", !(await page.locator("footer").innerText()).includes("או התקשרו"));
  check(
    "המילים המסומנות בעט מודגשות (600)",
    (await page.evaluate(() => [".intro__mark", ".pain__mark .link"].every((q) => getComputedStyle(document.querySelector(q)).fontWeight === "600"))),
  );

  // 5. תיבת ההודעה בפוטר
  await page.evaluate(() => {
    window.__opened = [];
    window.open = (u) => (window.__opened.push(String(u)), null);
  });
  await page.fill("#composer-text", "   ");
  await page.click(".composer__send");
  check("תיבת הפוטר ריקה: שגיאה בעברית ולא נפתח וואטסאפ", /[א-ת]/.test(await page.locator("#composer-error").innerText()) && (await page.evaluate(() => window.__opened.length)) === 0);
  await page.fill("#composer-text", "היי זיו, יש לי סטודיו ליוגה ואשמח לשמוע");
  await page.click(".composer__send");
  const composed = await page.evaluate(() => window.__opened);
  check(
    "תיבת הפוטר: נשלח בדיוק מה שהגולש כתב, ל-054-804-4345",
    composed.length === 1 && new URL(composed[0]).pathname === `/${NUMBER}` && new URL(composed[0]).searchParams.get("text") === "היי זיו, יש לי סטודיו ליוגה ואשמח לשמוע",
    composed[0],
  );
  check("תיבת הפוטר עובדת גם בלי JavaScript (action ל-wa.me)", (await page.getAttribute(".composer", "action")) === `https://wa.me/${NUMBER}` && (await page.getAttribute("#composer-text", "name")) === "text");

  // 6. שאלות נפוצות: אחת פתוחה בכל פעם
  await page.click("#faq details:nth-of-type(3) summary");
  check("שאלות נפוצות: רק כרטיס אחד פתוח", (await page.locator("#faq details[open]").count()) === 1);

  // 7. חוויית הגלילה
  for (const width of [390, 1440]) {
    const mp = await browser.newPage({ viewport: { width, height: 844 } });
    await mp.goto(URL_, { waitUntil: "networkidle" });
    const linked = await mp.evaluate(() => document.getAnimations().filter((a) => a.timeline && !(a.timeline instanceof DocumentTimeline)).length);
    check(`${width}px: אנימציות גלילה פעילות (צמודות לגלילה, בלי JS)`, linked >= 20, `${linked}`);
    // גוללים לאט עד הסוף ובודקים בדרך שאין גלילה הצידה
    const overflowDuringScroll = await mp.evaluate(async () => {
      let worst = 0;
      for (let y = 0; y <= document.documentElement.scrollHeight; y += 200) {
        window.scrollTo({ top: y, behavior: "instant" });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        worst = Math.max(worst, document.documentElement.scrollWidth - innerWidth);
      }
      return worst;
    });
    check(`${width}px: אין גלילה הצידה באף שלב של הגלילה`, overflowDuringScroll <= 0, `${overflowDuringScroll}px`);
    // בסוף הגלילה כל אלמנט מונפש שכבר עבר במסך גמור: אטום, לא חתוך ולא מוזז
    const unfinished = await mp.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.timeline && !(a.timeline instanceof DocumentTimeline))
        .map((a) => a.effect.target)
        // (the evening sky behind "עוד ערב של עבודה?" is decoration: half-dark and the earlier hours hidden on purpose)
        .filter((el) => el.getBoundingClientRect().bottom < innerHeight * 0.6 && !el.closest(".hero, .pain__sky") && !el.matches(".how__pic img"))
        .filter((el) => { const cs = getComputedStyle(el); return +cs.opacity < 0.99 || (cs.clipPath !== "none" && !/inset\(0(px)?( round 0(px)?)?\)/.test(cs.clipPath)); })
        .map((el) => el.className || el.tagName),
    );
    check(`${width}px: אחרי הגלילה אין טקסט שנשאר שקוף או חתוך`, unfinished.length === 0, unfinished.join(", "));
    await mp.close();
  }
  // העיגול סביב "ספרו לי…": האזור נעצר בזמן שהעיגול נמתח, ואז הגלילה ממשיכה
  for (const [width, height] of [[390, 844], [375, 667], [1440, 900]]) {
    const cp = await browser.newPage({ viewport: { width, height } });
    await cp.goto(URL_, { waitUntil: "networkidle" });
    const g = await cp.evaluate(() => { const r = document.querySelector(".pain").getBoundingClientRect(); return { top: r.top + scrollY, hold: r.height - innerHeight }; });
    const at = async (y) => {
      await cp.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), Math.round(y));
      await cp.waitForTimeout(120);
      return cp.evaluate(() => ({
        dash: parseFloat(getComputedStyle(document.querySelector(".pain__circle path")).strokeDashoffset),
        stage: Math.round(document.querySelector(".pain__stage").getBoundingClientRect().top),
        fits: document.querySelector(".pain__stage").getBoundingClientRect().height <= innerHeight + 1,
        notes: [...document.querySelectorAll(".note")].map((n) => +getComputedStyle(n).opacity),
        // העיגול (כולל הזנב) לא נוגע באף כרטיס התראה
        hit: (() => {
          const c = document.querySelector(".pain__circle").getBoundingClientRect();
          return [...document.querySelectorAll(".note")].some((n) => {
            const r = n.getBoundingClientRect();
            return c.left < r.right && c.right > r.left && c.top < r.bottom && c.bottom > r.top;
          });
        })(),
      }));
    };
    const s0 = await at(g.top), sN = await at(g.top + g.hold * 0.25), s1 = await at(g.top + g.hold * 0.75), s2 = await at(g.top + g.hold), s3 = await at(g.top + g.hold + 300);
    check(`${width}x${height}: האזור נעצר במסך בזמן ההחזקה (${Math.round(g.hold)}px)`, g.hold > 200 && s0.stage === 0 && s1.stage === 0 && s2.stage === 0 && s3.stage < 0 && s1.fits, JSON.stringify({ s0, s1, s2, s3 }));
    check(
      `${width}x${height}: ההתראות נערמות אחת-אחת בחצי הראשון של העצירה`,
      s0.notes.every((o) => o < 0.2) && sN.notes[0] > 0.99 && sN.notes[3] < 0.2 && s1.notes.every((o) => o > 0.99),
      JSON.stringify([s0.notes, sN.notes, s1.notes]),
    );
    check(`${width}x${height}: העיגול נמתח עם הגלילה ונשאר מצויר`, s0.dash > 0.9 && s1.dash > 0.1 && s1.dash < 0.9 && s2.dash < 0.02 && s3.dash < 0.02, [s0.dash, s1.dash, s2.dash, s3.dash].map((d) => d.toFixed(2)).join(" → "));
    check(`${width}x${height}: העיגול לא עולה על אף כרטיס התראה`, !s2.hit && !s3.hit);
    const href = await cp.getAttribute(".pain__mark a", "href");
    check(`${width}x${height}: "ספרו לי…" עדיין פותח וואטסאפ`, new URL(href).pathname === `/${NUMBER}`, href);
    await cp.close();
  }

  // "איך זה עובד": שלושה שלבים בשורה (בטלפון גוללים הצידה), בלי ערימה; בשלב 2 מסך מערכת בבנייה
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    const hp = await browser.newPage({ viewport: { width, height } });
    await hp.goto(URL_, { waitUntil: "networkidle" });
    const info = await hp.evaluate(() => ({
      cards: document.querySelectorAll(".how__card").length,
      sticky: [...document.querySelectorAll(".how__card")].some((c) => getComputedStyle(c).position === "sticky"),
      imgs: [...document.querySelectorAll(".how__card img")].map((i) => i.getAttribute("src").split("?")[0]),
      chat: document.querySelectorAll(".how__card--1 .phone--wa").length,
      app: document.querySelectorAll(".how__card--2 .app--clients").length,
      people: document.querySelectorAll(".how__card--2 .app--clients .lead").length,
      bars: document.querySelectorAll(".how__card--2 .visits__bars i").length,
      cta: document.querySelectorAll("#how .how__cta a[href*='wa.me']").length,
      tops: [...document.querySelectorAll(".how__card")].map((c) => Math.round(c.getBoundingClientRect().top)),
      deckScrolls: (() => { const d = document.querySelector(".how__deck"); return d.scrollWidth > d.clientWidth + 4; })(),
      height: document.querySelector("#how").getBoundingClientRect().height,
      head: (() => { const h = document.querySelector("#how-title"); const cs = getComputedStyle(h); return { text: h.textContent.trim(), align: cs.textAlign, weight: cs.fontWeight }; })(),
    }));
    check(`${width}px: איך זה עובד: הכותרת ממורכזת, מודגשת ומסתיימת בסימן שאלה`, info.head.align === "center" && +info.head.weight >= 600 && info.head.text.endsWith("?"), JSON.stringify(info.head));
    check(`${width}px: איך זה עובד: שיחה, מסך מערכת לקוחות (גרף ולקוחות) ותמונת העבודה לבד`, info.chat === 1 && info.app === 1 && info.people >= 3 && info.bars >= 4 && info.imgs.length === 1 && info.imgs[0] === "/img/on-your-own.webp", JSON.stringify(info));
    check(`${width}px: איך זה עובד: 3 כרטיסים בשורה אחת, בלי ערימה בגלילה, עם הכפתור`, info.cards === 3 && !info.sticky && new Set(info.tops).size === 1 && info.cta === 1 && (width >= 900 ? !info.deckScrolls : info.deckScrolls), JSON.stringify(info));
    check(`${width}px: איך זה עובד תופס פחות ממסך וחצי`, info.height < height * 1.5, String(info.height));
    await hp.close();
  }
  // אין שתי תמונות כמעט זהות בדף: התמונה מבית הקפה מופיעה רק בהירו
  check("התמונה מבית הקפה לא חוזרת: build-together לא בדף", (await page.locator('img[src*="build-together"]').count()) === 0);
  for (const [width, max] of [[1440, 8200], [390, 9300]]) {
    const lp = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    await lp.goto(URL_, { waitUntil: "networkidle" });
    const h = await lp.evaluate(() => document.documentElement.scrollHeight);
    check(`${width}px: העמוד קוצר (לפני: ${width >= 900 ? "10,129" : "11,443"}px)`, h <= max, String(h));
    await lp.close();
  }

  // מאמרים: קישור בפוטר בלבד (לא בתפריט העליון), עמוד עם 9 שירותים ו-9 מאמרים, וכל עמוד שלם
  {
    const links = await page.evaluate(() => ({
      footer: !!document.querySelector('footer a[href="/articles"]'),
      nav: !!document.querySelector('.topbar a[href*="/articles"], .nav a[href*="/articles"]'),
    }));
    check("מאמרים: קישור בפוטר, לא בתפריט העליון", links.footer && !links.nav, JSON.stringify(links));
    for (const width of [1440, 390]) {
      const ap = await browser.newPage({ viewport: { width, height: 900 } });
      await ap.goto(URL_.replace(/\/$/, "") + "/articles", { waitUntil: "networkidle" });
      const list = await ap.evaluate(() => ({
        h1: document.querySelectorAll("h1").length,
        cards: [...document.querySelectorAll(".acard a")].map((a) => a.getAttribute("href")),
        side: document.documentElement.scrollWidth > innerWidth,
      }));
      check(`${width}px: עמוד המאמרים: כותרת אחת, 9 שירותים ו-9 מאמרים, בלי גלילה הצידה`, list.h1 === 1 && list.cards.length === 18 && !list.side, JSON.stringify(list));
      for (const href of list.cards) {
        await ap.goto(URL_.replace(/\/$/, "") + href, { waitUntil: "networkidle" });
        const art = await ap.evaluate(() => ({
          h1: document.querySelectorAll("h1").length,
          desc: (document.querySelector('meta[name="description"]')?.content || "").length,
          canonical: document.querySelector('link[rel="canonical"]')?.href || "",
          ld: [...document.querySelectorAll('script[type="application/ld+json"]')].some((s) => /"@type":"(Article|Service)"/.test(s.textContent)),
          wa: document.querySelectorAll('.article__end a[href*="wa.me"]').length,
          more: document.querySelectorAll(".article__more .acard a").length,
          links: document.querySelectorAll(".article a.article__link").length,
          raw: /\]\(/.test(document.body.innerText),
          price: /₪/.test(document.body.innerText),
          side: document.documentElement.scrollWidth > innerWidth,
        }));
        check(`${width}px: ${href}: כותרת, תיאור, קנוני, נתונים מובנים, וואטסאפ, 2 עמודים נוספים וקישורים בטקסט`, art.h1 === 1 && art.desc > 50 && art.canonical.endsWith(href) && art.ld && art.wa === 1 && art.more === 2 && art.links >= 1 && !art.raw && !art.price && !art.side, JSON.stringify(art));
      }
      await ap.close();
    }
    // the prompt copies
    const cp = await browser.newPage();
    await cp.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await cp.goto(URL_.replace(/\/$/, "") + "/articles/landing-page-with-claude", { waitUntil: "networkidle" });
    await cp.click(".prompt__copy");
    await cp.waitForTimeout(150);
    const clip = await cp.evaluate(() => navigator.clipboard.readText());
    check("המדריך: כפתור ההעתקה מעתיק את הפרומפט", clip.startsWith("תבנה לי דף נחיתה") && (await cp.locator(".prompt__copy").innerText()).includes("הועתק"), clip.slice(0, 40));
    await cp.close();
  }

  // "מסלולים": ארבעה שמות בתיבות שצוירו בעט, עם חצים ביניהם; כל כפתור שולח הודעה עם שם המסלול
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    const fp = await browser.newPage({ viewport: { width, height } });
    await fp.goto(URL_, { waitUntil: "networkidle" });
    const f = await fp.evaluate(() => ({
      names: [...document.querySelectorAll(".sketch__name")].map((h) => h.textContent.trim()),
      links: [...document.querySelectorAll(".plan a[href*='wa.me']")].map((a) => new URL(a.href).searchParams.get("text") ?? ""),
      boxes: document.querySelectorAll(".sketch__box path").length,
      arrows: document.querySelectorAll(".sketch__arrow path").length,
      nav: !!document.querySelector(".nav__links a[href='#plans']"),
      afterAbout: document.querySelector("#about").nextElementSibling?.id === "plans",
      arrowTop: document.querySelector(".sketch__arrow").getBoundingClientRect().top + scrollY,
      overflow: document.documentElement.scrollWidth > innerWidth,
    }));
    check(
      `${width}px: מסלולים: 4 שמות בתיבות עט עם 3 חצים, אחרי "עליי", וכל כפתור פותח וואטסאפ עם שם המסלול`,
      f.names.length === 4 && f.boxes === 4 && f.arrows === 3 && f.afterAbout && f.links.length === 4 && f.links.every((t, i) => t.startsWith("היי זיו") && t.includes(f.names[i])),
      JSON.stringify(f.links),
    );
    check(`${width}px: מסלולים: קישור בתפריט ובלי גלילה לרוחב`, f.nav && !f.overflow);
    const inkAt = async (y) => {
      await fp.evaluate((t) => window.scrollTo({ top: t, behavior: "instant" }), Math.round(y));
      await fp.waitForTimeout(150);
      return fp.evaluate(() => +getComputedStyle(document.querySelector(".sketch__arrow path")).strokeDashoffset.replace("px", ""));
    };
    const early = await inkAt(f.arrowTop - height * 1.05);
    const drawn = await inkAt(f.arrowTop - height * 0.25);
    check(`${width}px: מסלולים: העט מצייר את החץ לצומת הבא בגלילה`, early > 0.8 && drawn < 0.01, `${early} → ${drawn}`);
    // לחיצה על שם פותחת את הפרטים שלו, והטוש עובר אליו
    await fp.locator(".sketch__node").nth(2).click();
    await fp.waitForTimeout(500);
    const shown = await fp.evaluate(() => [...document.querySelectorAll(".plan")].map((p) => !p.hidden));
    const marker = await fp.evaluate(() => getComputedStyle(document.querySelectorAll(".sketch__name")[2], "::before").transform);
    check(`${width}px: מסלולים: לחיצה על מסלול פותחת את הפרטים שלו ומסמנת אותו בטוש`, shown.join() === "false,false,true,false" && /^matrix\(1,/.test(marker), `${shown} ${marker}`);
    await fp.close();
  }

  // "עוד ערב של עבודה?": MacBook שעולה והמכסה שלו נפתח לפני העצירה; ההתראות על המסך
  for (const [width, height] of [[390, 844], [375, 667], [1440, 900]]) {
    const mp = await browser.newPage({ viewport: { width, height } });
    await mp.goto(URL_, { waitUntil: "networkidle" });
    const g = await mp.evaluate(() => { const r = document.querySelector(".pain").getBoundingClientRect(); return { top: r.top + scrollY, hold: r.height - innerHeight }; });
    const lidAt = async (y) => {
      await mp.evaluate((t) => window.scrollTo({ top: t, behavior: "instant" }), Math.round(y));
      await mp.waitForTimeout(120);
      return mp.evaluate(() => getComputedStyle(document.querySelector(".laptop__lid")).transform);
    };
    const before = await lidAt(g.top - height * 0.3);
    const held = await lidAt(g.top + g.hold * 0.2);
    const laptopShown = await mp.evaluate(() => getComputedStyle(document.querySelector(".laptop__body")).display !== "none");
    check(`${width}x${height}: MacBook עם 4 ההתראות`, (await mp.locator(".laptop .note").count()) === 4 && laptopShown);
    // הרקע: הערב מחשיך, השעון מתקדם עם ההתראות, נקודות האור זזות; בטלפון ההתראות בזיגזג
    const sky = async (y) => {
      await mp.evaluate((t) => window.scrollTo({ top: t, behavior: "instant" }), Math.round(y));
      await mp.waitForTimeout(120);
      return mp.evaluate(() => {
        const texts = [...document.querySelectorAll(".pain__hour")];
        const shown = texts.filter((t) => +getComputedStyle(t).opacity > 0.6).map((t) => t.textContent);
        const night = +getComputedStyle(document.querySelector(".pain__night")).opacity;
        const rots = [...document.querySelectorAll(".laptop .note")].map((n) => getComputedStyle(n).transform);
        return { shown, night, rots, stars: document.getAnimations().filter((a) => a.animationName === "star-drift").length };
      });
    };
    const k0 = await sky(g.top), k1 = await sky(g.top + g.hold * 0.25), k2 = await sky(g.top + g.hold * 0.75);
    check(`${width}x${height}: הערב מחשיך בזמן שההתראות מגיעות`, k0.night < 0.05 && k2.night > 0.28, `${k0.night} → ${k2.night}`);
    check(`${width}x${height}: השעון ברקע מתקדם עם ההתראות`, k0.shown.join() === "21:40" && k2.shown.join() === "23:02" && k1.shown.length === 1, `${k0.shown} → ${k1.shown} → ${k2.shown}`);
    {
      // הגוון הכהה ביותר: מרווה עם שכבת יער באטימות של סוף העצירה, מול הטקסט השחור
      const mix = [168, 195, 174].map((c, i) => c * (1 - k2.night) + [15, 61, 36][i] * k2.night);
      const lum = (rgb) => { const [r, g2, b] = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g2 + 0.0722 * b; };
      const ratio = (lum(mix) + 0.05) / (lum([10, 10, 10]) + 0.05);
      check(`${width}x${height}: גם כשהערב הכי כהה, הטקסט קריא (ניגודיות ${ratio.toFixed(1)}:1)`, ratio >= 4.5);
    }
    check(`${width}x${height}: נקודות האור ברקע זזות`, k2.stars >= 2, String(k2.stars));
    if (width < 900) {
      check(`${width}x${height}: בטלפון ההתראות ישרות (באנרים של מק)`, k2.rots.every((t) => t === "none" || t === "matrix(1, 0, 0, 1, 0, 0)"), k2.rots.join(" | "));
      // the notifications stack above the machine, the last one overlapping just the top of the lid
      const pos = await mp.evaluate(() => {
        const notes = [...document.querySelectorAll(".laptop .note")].map((n) => n.getBoundingClientRect());
        const lid = document.querySelector(".laptop__lid").getBoundingClientRect();
        return { lastBottom: Math.round(notes[3].bottom), lidTop: Math.round(lid.top), lidBottom: Math.round(lid.bottom), firstTop: Math.round(notes[0].top) };
      });
      const size = await mp.evaluate(() => {
        const body = document.querySelector(".laptop__body").getBoundingClientRect();
        const stack = document.querySelector(".laptop > .pain__stack").getBoundingClientRect();
        return { body: Math.round(body.width), stack: Math.round(stack.width), vw: innerWidth, centred: Math.abs(body.left + body.right - innerWidth) <= 2 };
      });
      check(`${width}x${height}: המחשב גדול וממורכז, וההתראות צרות ממנו`, size.centred && size.stack < size.body && (height <= 760 || size.body >= size.vw * 0.8), JSON.stringify(size));
      check(`${width}x${height}: ההתראות מעל המחשב ויוצאות מראש המסך`, pos.firstTop < pos.lidTop && pos.lastBottom > pos.lidTop && pos.lastBottom < (pos.lidTop + pos.lidBottom) / 2, JSON.stringify(pos));
    }
    if (width >= 900) check(`${width}x${height}: המכסה נפתח בגלילה ופתוח לגמרי בזמן העצירה`, before !== "none" && (held === "none" || held === "matrix(1, 0, 0, 1, 0, 0)"), `${before.slice(0, 30)} → ${held}`);
    else {
      // phone: partly open, and more open in the hold than before it (the angle is read from the matrix)
      const angle = (m) => { const v = m.match(/matrix3d\(([^)]+)\)/); if (!v) return m === "none" ? 0 : NaN; const n = v[1].split(",").map(Number); return Math.round((Math.atan2(n[6], n[5]) * 180) / Math.PI); };
      const later = await lidAt(g.top + g.hold * 0.6);
      check(`${width}x${height}: בטלפון המכסה פתוח חלקית ונפתח עוד בגלילה`, angle(before) < angle(later) && angle(later) < -20 && angle(later) > -60, `${angle(before)}° → ${angle(later)}°`);
    }
    if (width >= 900) {
      await mp.evaluate((t) => window.scrollTo({ top: t, behavior: "instant" }), Math.round(g.top + g.hold * 0.9));
      await mp.waitForTimeout(120);
      const inside = await mp.evaluate(() => {
        const sc = document.querySelector(".laptop__screen").getBoundingClientRect();
        // the banners sit on the screen and may spill a little past its frame: their centres are on it
        return [...document.querySelectorAll(".laptop .note")].every((n) => { const r = n.getBoundingClientRect(); const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2; return cx > sc.left && cx < sc.right && cy > sc.top && cy < sc.bottom; });
      });
      check(`${width}px: ההתראות יושבות על מסך המחשב`, inside);
    }
    await mp.close();
  }

  // "מה בונים": אייפון שעולה ומתיישר בגלילה; בבחירת עסק מתחלף רק המסך
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    const ip = await browser.newPage({ viewport: { width, height } });
    await ip.goto(URL_, { waitUntil: "networkidle" });
    const y = await ip.evaluate(() => document.querySelector(".build__object").getBoundingClientRect().top + scrollY);
    const at = async (top) => {
      await ip.evaluate((t) => window.scrollTo({ top: t, behavior: "instant" }), Math.round(top));
      await ip.waitForTimeout(120);
      return ip.evaluate(() => getComputedStyle(document.querySelector(".iphone")).transform);
    };
    const mid = await at(y - height * 0.9);
    const end = await at(y - 40);
    check(`${width}px: אייפון עם Dynamic Island במקום הכרטיס`, (await ip.locator(".build__object .iphone .iphone__island").count()) === 1 && (await ip.locator(".build__object .iphone .phone--bare").count()) === 1);
    check(`${width}px: האייפון עולה מוטה ומתיישר עד סוף הכניסה`, mid !== "none" && (end === "none" || end === "matrix(1, 0, 0, 1, 0, 0)"), `${mid} → ${end}`);
    await ip.evaluate(() => (document.querySelector(".iphone").dataset.same = "1"));
    await ip.locator(".build__name").nth(3).click();
    await ip.waitForTimeout(350);
    check(`${width}px: בחירת עסק מחליפה רק את המסך, המכשיר נשאר`, (await ip.locator('.iphone[data-same="1"]').count()) === 1 && (await ip.locator(".iphone .wa__msg, .iphone .sys-in").count()) >= 3);
    await ip.close();
  }

  // העט: ה-viewBox בגודל האמיתי בפיקסלים, כך שהקו באותו עובי בכל מסך ולא נמתח
  for (const width of [390, 768, 1440]) {
    const pp = await browser.newPage({ viewport: { width, height: 900 } });
    await pp.goto(URL_, { waitUntil: "networkidle" });
    await pp.waitForTimeout(150);
    const pens = await pp.evaluate(() =>
      [".hero__sub .intro__line", ".pain__circle"].map((q) => {
        const el = document.querySelector(q);
        const [, , w, h] = el.getAttribute("viewBox").split(" ").map(Number);
        return { q, w, h, bw: el.clientWidth, bh: el.clientHeight };
      }),
    );
    check(`${width}px: הקו והעיגול בעובי אחיד (viewBox = גודל אמיתי)`, pens.every((p) => Math.abs(p.w - p.bw) <= 1 && Math.abs(p.h - p.bh) <= 1), JSON.stringify(pens));
    await pp.close();
  }

  const rm = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  await rm.goto(URL_, { waitUntil: "networkidle" });
  const rmState = await rm.evaluate(() => ({
    anims: document.getAnimations().length,
    // רק אלמנטים עם טקסט (סוללה ונקודות בורר מוסתרות בכוונה בעיצוב)
    faded: [...document.querySelectorAll("main *, footer *")].filter((el) => !el.closest(".pain__sky") && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && +getComputedStyle(el).opacity < 0.99).length,
  }));
  check("הפחתת תנועה: אין אנימציות והכול במצב הסופי", rmState.anims === 0 && rmState.faded === 0, JSON.stringify(rmState));
  const rmCircle = await rm.evaluate(() => ({
    dash: parseFloat(getComputedStyle(document.querySelector(".pain__circle path")).strokeDashoffset),
    sticky: getComputedStyle(document.querySelector(".pain__stage")).position,
  }));
  check("הפחתת תנועה: העיגול מצויר במלואו ואין עצירה", rmCircle.dash === 0 && rmCircle.sticky !== "sticky", JSON.stringify(rmCircle));
  await rm.close();

  // 8. עמודי משנה וקישורים פנימיים
  for (const path of ["accessibility", "privacy", "terms"]) {
    const res = await page.goto(URL_ + path);
    const doc = await page.evaluate(() => ({
      h1: document.querySelector("h1")?.textContent ?? "",
      sections: document.querySelectorAll(".legal__body h2").length,
      todo: /\[למלא/.test(document.body.innerText),
      canonical: document.querySelector('link[rel="canonical"]')?.href ?? "",
    }));
    check(`/${path} נטען, עם כותרת, סעיפים ובלי "[למלא"`, res.status() === 200 && doc.h1.length > 3 && doc.sections >= 4 && !doc.todo && doc.canonical.endsWith(`/${path}`), JSON.stringify(doc));
  }
  check("הצהרת הנגישות: תקן 5568 ופרטי רכז הנגישות", await page.goto(URL_ + "accessibility").then(() => page.evaluate(() => /5568/.test(document.body.innerText) && /054-804-4345/.test(document.body.innerText))));

  // "הוכחות מהשטח": שישה עסקים מתחת להירו, עם המלצה מאושרת מכל אחד
  await page.goto(URL_);
  const cl = await page.evaluate(() => {
    const sec = document.querySelector(".clients");
    const names = [...sec.querySelectorAll(".clients__list:not([aria-hidden]) .client b")].map((b) => b.textContent);
    return { afterHero: sec.previousElementSibling === null && document.querySelector("header").nextElementSibling?.id === "main", first: document.querySelector("main").firstElementChild === sec, names, quotes: sec.querySelectorAll("q").length };
  });
  check("הוכחות מהשטח: שישה עסקים ממש מתחת להירו, עם המלצה מכל אחד", cl.first && cl.names.length === 6 && new Set(cl.names).size === 6 && cl.quotes === 12, JSON.stringify(cl));

  // Google Tag Manager: loaded once on every kind of page, with the start event that page-view tags wait for
  for (const path of ["", "articles", "articles/whatsapp-bot", "privacy"]) {
    const gp = await browser.newPage();
    const before = gtmLoads;
    await gp.goto(URL_ + path, { waitUntil: "networkidle" });
    const layer = await gp.evaluate(() => (window.dataLayer ?? []).map((x) => x.event ?? x[0]));
    check(`Tag Manager נטען פעם אחת: /${path}`, gtmLoads - before === 1 && layer.filter((e) => e === "gtm.js").length === 1, JSON.stringify({ loads: gtmLoads - before, layer }));
    await gp.close();
  }

  // SEO: canonical, keywords, structured data for the business and the FAQ, sitemap and robots
  await page.goto(URL_);
  const seo = await page.evaluate(() => {
    const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map((x) => JSON.parse(x.textContent));
    const types = ld.flatMap((d) => (d["@graph"] ?? [d]).map((n) => n["@type"]));
    const faq = ld.flatMap((d) => d["@graph"] ?? [d]).find((n) => n["@type"] === "FAQPage");
    return {
      canonical: document.querySelector('link[rel="canonical"]')?.href ?? "",
      keywords: document.querySelector('meta[name="keywords"]')?.content ?? "",
      ogUrl: document.querySelector('meta[property="og:url"]')?.content ?? "",
      types,
      faq: faq?.mainEntity?.length ?? 0,
      faqOnPage: document.querySelectorAll(".faq__card").length,
    };
  });
  check("SEO: כתובת קנונית, מילות מפתח ושיתוף ברשתות על הכתובת האמיתית", seo.canonical.startsWith("https://zivsolution.com") && seo.keywords.includes("אוטומציה לעסקים") && seo.ogUrl.startsWith("https://zivsolution.com"), JSON.stringify(seo));
  check("SEO: נתונים מובנים לעסק ולשאלות הנפוצות", seo.types.includes("ProfessionalService") && seo.types.includes("FAQPage") && seo.faq === seo.faqOnPage, JSON.stringify(seo.types));
  const seoFiles = await Promise.all(["robots.txt", "sitemap.xml"].map((f) => fetch(URL_ + f).then((r) => r.text())));
  check("SEO: robots.txt ומפת אתר עם ארבעת הדפים", seoFiles[0].includes("Sitemap:") && ["/terms", "/privacy", "/accessibility"].every((x) => seoFiles[1].includes(x)));

  // SEO across the site: each page its own share title and image (which exists), the founder as a Person, home links to articles, llms.txt and 404
  {
    const sp = await browser.newPage();
    const pages = ["", "articles", "articles/chatgpt-for-small-business", "terms", "privacy", "accessibility"];
    const shares = [];
    for (const path of pages) {
      await sp.goto(URL_ + path, { waitUntil: "domcontentloaded" });
      const m = await sp.evaluate(() => ({ title: document.title, ogTitle: document.querySelector('meta[property="og:title"]')?.content ?? "", ogImage: document.querySelector('meta[property="og:image"]')?.content ?? "", tw: document.querySelector('meta[name="twitter:image"]')?.content ?? "" }));
      const img = m.ogImage ? new URL(m.ogImage).pathname : "";
      const ok = img ? (await fetch(URL_ + img.slice(1))).status === 200 : false;
      shares.push({ path, ...m, img, ok });
    }
    const imgs = shares.map((x) => x.img);
    check("SEO: לכל עמוד תמונת שיתוף משלו שקיימת, וכותרת שיתוף משלו", shares.every((x) => x.ok && x.img.startsWith("/og/") && x.tw) && new Set(imgs).size === imgs.length && new Set(shares.map((x) => x.ogTitle)).size === shares.length, JSON.stringify(shares.map(({ path, ogTitle, img, ok }) => ({ path, ogTitle, img, ok }))));
    await sp.goto(URL_, { waitUntil: "domcontentloaded" });
    const person = await sp.evaluate(() => {
      const nodes = [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((x) => { const d = JSON.parse(x.textContent); return d["@graph"] ?? [d]; });
      const p = nodes.find((n) => n["@type"] === "Person");
      const b = nodes.find((n) => n["@type"] === "ProfessionalService");
      return { alumni: p?.alumniOf?.name ?? "", sameAs: p?.sameAs ?? [], bizSameAs: b?.sameAs ?? [], logo: b?.logo ?? "", founder: b?.founder?.["@id"] ?? "" };
    });
    check("SEO: זיו כ-Person עם השכלה, אינסטגרם ולינקדאין, והעסק עם לוגו ו-sameAs", person.alumni.includes("העברית") && person.sameAs.some((u) => u.includes("instagram.com")) && person.sameAs.some((u) => u.includes("linkedin.com/in/")) && person.bizSameAs.length > 0 && person.logo && person.founder.endsWith("#ziv"), JSON.stringify(person));
    const homeLinks = await sp.evaluate(() => [...document.querySelectorAll("main a[href^='/articles']")].map((a) => a.getAttribute("href")));
    check("SEO: הדף הראשי מקשר למאמרים מתוך השאלות הנפוצות", homeLinks.filter((h) => h.startsWith("/articles/")).length >= 3 && homeLinks.includes("/articles"), homeLinks.join(" | "));
    const llms = await fetch(URL_ + "llms.txt").then((r) => r.text());
    const nf = await fetch(URL_ + "404.html").then((r) => r.text());
    check("SEO: llms.txt עם המאמרים, ועמוד 404 שמכוון הלאה", llms.includes("## מאמרים") && llms.includes("/articles/") && nf.includes("העמוד הזה לא נמצא") && nf.includes('href="/articles"'));
    await sp.close();
  }

  // the accessibility widget: opens by keyboard, each setting puts its class on <html>, survives a reload, Esc closes
  const aw = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await aw.goto(URL_, { waitUntil: "networkidle" });
  await aw.focus(".a11y__toggle");
  await aw.keyboard.press("Enter");
  const awOpen = await aw.evaluate(() => ({ open: document.querySelector(".a11y__toggle").getAttribute("aria-expanded"), focus: document.activeElement?.closest(".a11y__panel") !== null }));
  await aw.locator(".a11y__sizes button").nth(2).click();
  for (const label of ["ניגודיות גבוהה", "הדגשת קישורים", "עצירת אנימציות", "גופן קריא", "סמן גדול"]) await aw.getByRole("button", { name: label }).click();
  const awClasses = await aw.evaluate(() => document.documentElement.className);
  const awFont = await aw.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  const awStill = await aw.evaluate(() => getComputedStyle(document.querySelector(".pain__stage")).position);
  await aw.reload({ waitUntil: "networkidle" });
  const awKept = await aw.evaluate(() => document.documentElement.className);
  await aw.locator(".a11y__toggle").click();
  await aw.keyboard.press("Escape");
  const awClosed = await aw.evaluate(() => ({ open: document.querySelector(".a11y__toggle").getAttribute("aria-expanded"), back: document.activeElement?.classList.contains("a11y__toggle") }));
  await aw.locator(".a11y__toggle").click();
  await aw.getByRole("button", { name: "איפוס" }).click();
  const awReset = await aw.evaluate(() => /a11y-/.test(document.documentElement.className));
  const awAll = ["a11y-text-2", "a11y-contrast", "a11y-links", "a11y-still", "a11y-font", "a11y-cursor"];
  check("תוסף נגישות: נפתח במקלדת והפוקוס עובר לחלון", awOpen.open === "true" && awOpen.focus, JSON.stringify(awOpen));
  check("תוסף נגישות: כל הגדרה פועלת (טקסט 125%, ניגודיות, קישורים, עצירה, גופן, סמן)", awAll.every((c) => awClasses.includes(c)) && awFont >= 19.9 && awStill === "static", `${awClasses} ${awFont}px ${awStill}`);
  check("תוסף נגישות: ההגדרות נשמרות אחרי רענון, Esc סוגר וחוזר לכפתור, ואיפוס מנקה", awAll.every((c) => awKept.includes(c)) && awClosed.open === "false" && awClosed.back && !awReset, JSON.stringify({ awKept, awClosed, awReset }));
  await aw.close();
  await page.goto(URL_);
  const anchors = await page.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute("href")).filter((h) => h.length > 1 && !document.querySelector(h)));
  check("כל קישור פנימי (#) מוביל לחלק קיים", anchors.length === 0, anchors.join(", "));

  // הדף תמיד נפתח בראש: קישור עם #faq (אחרי לחיצה בתפריט) לא קופץ לשאלות, וטעינה מחדש לא חוזרת לאמצע
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    const sp = await browser.newPage({ viewport: { width, height } });
    await sp.goto(URL_ + "#faq", { waitUntil: "networkidle" });
    await sp.waitForTimeout(600);
    const opened = await sp.evaluate(() => ({ y: Math.round(scrollY), url: location.href }));
    await sp.evaluate(() => scrollTo(0, document.querySelector("#faq").getBoundingClientRect().top + scrollY));
    await sp.waitForTimeout(300);
    await sp.reload({ waitUntil: "networkidle" });
    await sp.waitForTimeout(600);
    const reloaded = await sp.evaluate(() => Math.round(scrollY));
    check(`${width}px: הדף נפתח בראש גם מקישור עם #faq וגם אחרי טעינה מחדש`, opened.y < 10 && !opened.url.includes("#") && reloaded < 10, `${JSON.stringify(opened)} reload ${reloaded}`);
    // the menu still takes you to the section, without writing it into the address
    await sp.evaluate(() => document.querySelector(".nav__links a[href='#faq']").click());
    await sp.waitForTimeout(1500);
    const went = await sp.evaluate(() => ({ top: Math.round(document.querySelector("#faq").getBoundingClientRect().top), url: location.href }));
    check(`${width}px: קישור בתפריט מגיע לחלק בלי לשנות את הכתובת`, Math.abs(went.top - 76) < 30 && !went.url.includes("#"), JSON.stringify(went));
    await sp.close();
  }
  const tel = await page.getAttribute('a[href^="tel:"]', "href");
  check("קישור טלפון בפוטר תקין", tel === `tel:+${NUMBER}`, tel);
} finally {
  await browser.close();
  server.close();
}

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? "✓" : "✗"} ${r.name}${!r.ok && r.detail ? `\n    ${r.detail}` : ""}`);
console.log(`\n${results.length - failed.length}/${results.length} בדיקות עברו`);
process.exit(failed.length ? 1 : 0);
