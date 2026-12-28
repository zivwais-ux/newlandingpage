import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { share } from "@/lib/share";
import { privacy } from "@/content/legal";

export const metadata: Metadata = {
  title: privacy.title,
  description: privacy.description,
  ...share("/privacy", privacy.title, privacy.description, "privacy"),
};

export default function PrivacyPage() {
  return <LegalPage doc={privacy} path="/privacy" />;
}
