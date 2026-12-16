"use client";

import { useState } from "react";

// פרומפט מוכן להעתקה. בלי JavaScript הטקסט עדיין גלוי ואפשר לסמן ולהעתיק אותו.
export function CopyPrompt({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <figure className="prompt">
      <figcaption className="prompt__head">
        <span>{label}</span>
        <button
          type="button"
          className="prompt__copy"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              // no clipboard access: the text stays selectable
            }
          }}
        >
          {copied ? "הועתק" : "העתקה"}
        </button>
      </figcaption>
      <pre className="prompt__text" dir="rtl">
        {text}
      </pre>
      <span className="sr-only" aria-live="polite">
        {copied ? "הפרומפט הועתק" : ""}
      </span>
    </figure>
  );
}
