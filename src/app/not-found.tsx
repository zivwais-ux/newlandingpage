import type { Metadata } from "next";
import Link from "next/link";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { primaryAction } from "@/content/site";

export const metadata: Metadata = { title: "העמוד לא נמצא", robots: { index: false, follow: true } };

// 404: הכתובת לא קיימת, אז מכוונים לדף הראשי, למאמרים או לשיחה.
export default function NotFound() {
  return (
    <main id="main" className="legal">
      <h1>העמוד הזה לא נמצא</h1>
      <p className="legal__intro">אולי הקישור השתנה. אפשר לחזור לדף הראשי, לקרוא את המאמרים, או פשוט לשלוח לי הודעה.</p>
      <nav className="legal__more" aria-label="לאן ממשיכים">
        <Link href="/" className="link">
          לדף הראשי
        </Link>
        <Link href="/articles" className="link">
          למאמרים ולמדריכים
        </Link>
      </nav>
      <div style={{ marginTop: 28 }}>
        <WhatsAppButton label={primaryAction} location="404" />
      </div>
    </main>
  );
}
