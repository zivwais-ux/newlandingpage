import type { Metadata, Viewport } from "next";
import { Rubik } from "next/font/google";
import Script from "next/script";
import { A11yWidget } from "@/components/A11yWidget";
import { analytics, business, nav, seo } from "@/content/site";
import "./globals.css";

const rubik = Rubik({ subsets: ["hebrew", "latin"], weight: ["400", "500", "600"], variable: "--font-rubik", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(business.siteUrl),
  title: { default: seo.title, template: `%s | ${nav.wordmark}` },
  description: seo.description,
  keywords: seo.keywords,
  applicationName: nav.wordmark,
  authors: [{ name: `${business.teacher} ויסמן` }],
  creator: `${business.teacher} ויסמן`,
  category: "business",
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: "/",
    siteName: nav.wordmark,
    locale: "he_IL",
    type: "website",
    images: [{ url: "/og/home.png", width: 1200, height: 630, alt: seo.title }],
  },
  twitter: { card: "summary_large_image", title: seo.title, description: seo.description, images: ["/og/home.png"] },
};

export const viewport: Viewport = { themeColor: "#f8f8f8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl" className={rubik.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
        {/* The accessibility settings a visitor chose last time, applied before the first paint (A11yWidget.tsx). */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var p=JSON.parse(localStorage.getItem('zs-a11y')||'{}'),c=document.documentElement.classList;if(p.text===1)c.add('a11y-text-1');if(p.text===2)c.add('a11y-text-2');['contrast','links','still','font','cursor'].forEach(function(k){if(p[k])c.add('a11y-'+k)})}catch(e){}",
          }}
        />
        {/* The page always opens at the top: a link that carries a section (#faq) from an earlier menu tap
            loses it before the browser can jump there, and a reopened tab does not restore an old scroll. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "if('scrollRestoration' in history)history.scrollRestoration='manual';if(location.hash)history.replaceState(null,'',location.pathname+location.search)",
          }}
        />
      </head>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:right-4 focus:top-4 focus:z-50 focus:bg-black focus:px-4 focus:py-2 focus:text-white"
        >
          דילוג לתוכן
        </a>
        {children}
        <A11yWidget />
        {analytics.gtmId && (
          <Script id="gtm" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){dataLayer.push(arguments)};gtag('js',new Date());(function(w,d,s,l,i){w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f)})(window,document,'script','dataLayer','${analytics.gtmId}');`}
          </Script>
        )}
        {analytics.gaId && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${analytics.gaId}`} strategy="afterInteractive" />
            <Script id="ga" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${analytics.gaId}');`}
            </Script>
          </>
        )}
        {analytics.metaPixelId && (
          <Script id="meta-pixel" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${analytics.metaPixelId}');fbq('track','PageView');`}
          </Script>
        )}
      </body>
    </html>
  );
}
