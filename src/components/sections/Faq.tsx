import Link from "next/link";
import { faq } from "@/content/site";

export function Faq() {
  return (
    <section id="faq" className="faq wrap" aria-labelledby="faq-title">
      <div className="faq__inner">
        <h2 id="faq-title" data-reveal>
          {faq.title}
        </h2>
        <div className="faq__stack">
          {faq.items.map((item, i) => (
            <details
              key={item.q}
              name="faq"
              open={i === 0}
              className="faq__card"
              style={{ "--i": i } as React.CSSProperties}
            >
              <summary>
                <span className="faq__tab" aria-hidden="true">
                  {item.tab}
                </span>
                {item.q}
                <span className="faq__sign" aria-hidden="true">
                  <span className="faq__plus">+</span>
                  <span className="faq__minus">−</span>
                </span>
              </summary>
              <p>{item.a}</p>
              {"more" in item && item.more && (
                <Link href={item.more.href} className="link faq__more">
                  {item.more.label} ←
                </Link>
              )}
            </details>
          ))}
        </div>
        <Link href="/articles" className="link faq__all">
          {faq.allArticles} ←
        </Link>
      </div>
    </section>
  );
}
