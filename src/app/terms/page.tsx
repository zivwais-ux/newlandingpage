import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { share } from "@/lib/share";
import { terms } from "@/content/legal";

export const metadata: Metadata = {
  title: terms.title,
  description: terms.description,
  ...share("/terms", terms.title, terms.description, "terms"),
};

export default function TermsPage() {
  return <LegalPage doc={terms} path="/terms" />;
}
