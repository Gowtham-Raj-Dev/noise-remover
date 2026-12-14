import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import AdSenseScript from "@/components/AdSenseScript";
import RouteScrollReset from "@/components/RouteScrollReset";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { JsonLd } from "@/components/JsonLd";
import { SITE, OG_IMAGE, GA_ID } from "@/lib/site";
import { siteJsonLd } from "@/lib/seo";
import { ADSENSE_CLIENT } from "@/lib/adsense";
import { ADMAVEN_SCRIPT } from "@/lib/admaven";

// Body: Geist. Headings: Bricolage Grotesque. Numbers and timecodes: Geist Mono. Same as Video Cut.
const body = Geist({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const heading = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-heading", display: "swap" });
const code = Geist_Mono({ subsets: ["latin"], variable: "--font-code", display: "swap" });

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    // ≤60 chars and leads with the main search phrase
    default: "Noise Remover: Free AI Background Noise Removal Online",
    template: "%s | Noise Remover",
  },
  description: SITE.description,
  applicationName: SITE.name,
  authors: [{ name: SITE.creator, url: SITE.creatorUrl }],
  creator: SITE.creator,
  publisher: SITE.brand,
  category: "multimedia",
  formatDetection: { telephone: false, email: false, address: false },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  keywords: [
    "noise remover",
    "noise remover online",
    "remove background noise from audio",
    "ai noise removal",
    "audio noise reduction online free",
    "voice noise cancellation",
    "remove noise from video",
    "voice enhancer",
    "podcast audio cleaner",
    "remove fan noise from audio",
    "remove hum from audio",
    "audio converter",
    "audio cutter",
    "codelove",
  ],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: SITE.name,
    title: "Noise Remover: Free AI Background Noise Removal Online",
    description: SITE.description,
    images: [{ url: OG_IMAGE.url, width: OG_IMAGE.width, height: OG_IMAGE.height, alt: OG_IMAGE.alt }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Noise Remover: Free AI Background Noise Removal Online",
    description: SITE.description,
    images: [{ url: OG_IMAGE.url, alt: OG_IMAGE.alt }],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${body.variable} ${heading.variable} ${code.variable}`}>
      <head>
        <link rel="sitemap" type="application/xml" href={`${SITE.url}/sitemap.xml`} />
        {ADSENSE_CLIENT ? <meta name="google-adsense-account" content={ADSENSE_CLIENT} /> : null}
        {/* AdMaven Pop + Floater: switch on or off in src/lib/admaven.ts */}
        {ADMAVEN_SCRIPT ? <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: ADMAVEN_SCRIPT }} /> : null}
      </head>
      <body className="flex min-h-screen flex-col bg-[color:var(--bg)] font-sans text-[color:var(--fg)]">
        {GA_ID ? (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
            <Script id="ga4-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${GA_ID}');`}
            </Script>
          </>
        ) : null}
        <Script src="https://admin.codelove.in/t.js" strategy="afterInteractive" />
        {ADSENSE_CLIENT ? <AdSenseScript client={ADSENSE_CLIENT} /> : null}
        <JsonLd data={siteJsonLd()} />
        <RouteScrollReset />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-[color:var(--fg)] focus:px-4 focus:py-2 focus:text-white"
        >
          Skip to content
        </a>
        <Header />
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
