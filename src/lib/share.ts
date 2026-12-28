import type { Metadata } from "next";
import { nav } from "@/content/site";

/** share tags (Open Graph + X) for one page: its own title, description, address and image (public/og/<image>.png) */
export function share(path: string, title: string, description: string, image: string, type: "website" | "article" = "website"): Metadata {
  const img = `/og/${image}.png`;
  return {
    alternates: { canonical: path },
    openGraph: { type, title, description, url: path, siteName: nav.wordmark, locale: "he_IL", images: [{ url: img, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [img] },
  };
}
