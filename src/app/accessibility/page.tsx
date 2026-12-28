import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { share } from "@/lib/share";
import { accessibility } from "@/content/legal";

export const metadata: Metadata = {
  title: accessibility.title,
  description: accessibility.description,
  ...share("/accessibility", accessibility.title, accessibility.description, "accessibility"),
};

export default function AccessibilityPage() {
  return <LegalPage doc={accessibility} path="/accessibility" />;
}
