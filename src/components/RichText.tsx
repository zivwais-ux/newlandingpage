import Link from "next/link";
import { textParts } from "@/lib/links";

// טקסט של מאמר עם הקישורים שבתוכו. קישור לאתר אחר נפתח בלשונית חדשה.
export function RichText({ text }: { text: string }) {
  return textParts(text).map((p, i) =>
    !p.href ? (
      p.text
    ) : p.href.startsWith("/") ? (
      <Link key={i} href={p.href} className="link article__link">
        {p.text}
      </Link>
    ) : (
      <a key={i} href={p.href} className="link article__link" target="_blank" rel="noopener">
        {p.text}
      </a>
    ),
  );
}
