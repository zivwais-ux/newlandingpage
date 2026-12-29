import type { ArticleBlock } from "@/content/articles";
import { CopyPrompt } from "./CopyPrompt";
import { RichText } from "./RichText";

// גוף המאמר: כל בלוק במבנה הקבוע שלו. צעדים הם רשימה ממוספרת אמיתית, והפרומפט בתיבה עם כפתור העתקה.
export function ArticleBody({ blocks }: { blocks: ArticleBlock[] }) {
  return (
    <div className="article__body">
      {blocks.map((b, i) => {
        switch (b.type) {
          case "p":
            return (
              <p key={i}>
                <RichText text={b.text} />
              </p>
            );
          case "h2":
            return <h2 key={i}>{b.text}</h2>;
          case "list":
            return (
              <ul key={i} className="article__list">
                {b.items.map((t) => (
                  <li key={t}>
                    <RichText text={t} />
                  </li>
                ))}
              </ul>
            );
          case "steps":
            return (
              <ol key={i} className="article__steps">
                {b.items.map((s) => (
                  <li key={s.title}>
                    <b>{s.title}</b>
                    <span>
                      <RichText text={s.text} />
                    </span>
                  </li>
                ))}
              </ol>
            );
          case "tip":
            return (
              <aside key={i} className="article__tip" aria-label="טיפ">
                <b>טיפ</b>
                <p>
                  <RichText text={b.text} />
                </p>
              </aside>
            );
          case "prompt":
            return <CopyPrompt key={i} label={b.label} text={b.text} />;
        }
      })}
    </div>
  );
}
