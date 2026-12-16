import Image from "next/image";
import { about, primaryAction } from "@/content/site";
import { Fill } from "../Fill";
import { WhatsAppButton } from "../WhatsAppButton";

// עליי: כרטיס ביקור כהה וצפוף. התמונה שלמה בעמודה צמודה לקצה הפאנל (בטלפון: קטנה בפינה, ליד הכותרת),
// ולידה הכותרת, פסקה אחת, שורת הכשרה (התעודה הקטנה, שנפתחת בגודל מלא, ושתי שורות עם ✓) והכפתור.
export function About() {
  return (
    <section id="about" className="about" aria-labelledby="about-title">
      <div className={`about__photo${about.photoSrc ? "" : " about__photo--empty"}`} data-reveal>
        {about.photoSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={about.photoSrc} alt={about.photoAlt} width={900} height={1477} loading="lazy" />
        ) : (
          <Fill value="[למלא – תמונה אמיתית של זיו]" />
        )}
      </div>
      <div className="about__body">
        <h2 id="about-title" data-reveal>
          {about.title}
        </h2>
        <p className="about__lead" data-reveal>
          {about.lead}
        </p>
        <div className="about__creds" data-reveal>
          <ul className="about__list" aria-label="ניסיון והכשרה">
            {about.credentials.map((c) => (
              <li key={c.title}>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M3 8.5l3 3 7-7" />
                </svg>
                <span>
                  <b>{c.title}</b>
                  {c.text && <span className="about__note"> · {c.text}</span>}
                </span>
              </li>
            ))}
          </ul>
          {/* the real certificate, small; it opens full size */}
          <a href={about.diploma.src} target="_blank" rel="noopener" className="about__diploma" aria-label="פתיחת התעודה בגודל מלא">
            <Image src={about.diploma.src} alt={about.diploma.alt} width={1400} height={991} loading="lazy" sizes="200px" />
          </a>
        </div>
        <div>
          <WhatsAppButton label={primaryAction} location="about" />
        </div>
      </div>
    </section>
  );
}
