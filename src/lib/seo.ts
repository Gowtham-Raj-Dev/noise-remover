import type { Metadata } from "next";
import { SITE, OG_IMAGE } from "@/lib/site";
import type { Faq } from "@/lib/content";

/** Same @ids every CodeLove site uses, so Google ties all sites to one organisation and founder. */
const ORG_ID = `${SITE.brandUrl}/#organization`;
const PERSON_ID = "https://gowtham.codelove.in/#person";
const WEBSITE_ID = `${SITE.url}/#website`;

/** Absolute URL for a path; the export uses trailing slashes (`/about` → `/about/`). */
export function absoluteUrl(path: string): string {
  if (path === "/" || path === "") return `${SITE.url}/`;
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${SITE.url}${clean.endsWith("/") ? clean : `${clean}/`}`;
}

/** Page metadata with canonical, Open Graph and Twitter set the same way everywhere. */
export function pageMeta({ title, description, path, absoluteTitle }: { title: string; description: string; path: string; absoluteTitle?: boolean }): Metadata {
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: absoluteUrl(path) },
    openGraph: { type: "website", url: absoluteUrl(path), siteName: SITE.name, title, description, images: [{ url: OG_IMAGE.url, width: OG_IMAGE.width, height: OG_IMAGE.height, alt: OG_IMAGE.alt }] },
    twitter: { card: "summary_large_image", title, description, images: [{ url: OG_IMAGE.url, alt: OG_IMAGE.alt }] },
  };
}

/** Site-wide graph: the WebSite and its publisher, CodeLove + founder Gowtham. */
export function siteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Person", "@id": PERSON_ID, name: SITE.creator, alternateName: ["Gowthamraj", "Gowtham Raj"], url: SITE.creatorUrl },
      { "@type": "Organization", "@id": ORG_ID, name: SITE.brand, url: SITE.brandUrl, founder: { "@id": PERSON_ID } },
      {
        "@type": "WebSite",
        "@id": WEBSITE_ID,
        url: `${SITE.url}/`,
        name: SITE.name,
        alternateName: ["NoiseRemover", "Noise Remover by CodeLove", "CodeLove Noise Remover", SITE.domain],
        description: SITE.description,
        inLanguage: "en",
        publisher: { "@id": ORG_ID },
        creator: { "@id": PERSON_ID },
      },
    ],
  };
}

/** One tool page: the web app, its breadcrumb and its visible FAQ. */
export function toolJsonLd({ name, description, path, features, faqs, category = "MultimediaApplication" }: { name: string; description: string; path: string; features: string[]; faqs: Faq[]; category?: string }) {
  const url = absoluteUrl(path);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        "@id": `${url}#app`,
        name,
        url,
        description,
        image: `${SITE.url}${OG_IMAGE.url}`,
        applicationCategory: category,
        applicationSubCategory: "Audio Editor",
        operatingSystem: "Any",
        browserRequirements: "Requires JavaScript and a modern web browser.",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        featureList: features,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORG_ID },
        creator: { "@id": PERSON_ID },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "CodeLove", item: SITE.brandUrl },
          { "@type": "ListItem", position: 2, name: SITE.name, item: `${SITE.url}/` },
          ...(path !== "/" ? [{ "@type": "ListItem", position: 3, name, item: url }] : []),
        ],
      },
      ...(faqs.length
        ? [{ "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }]
        : []),
    ],
  };
}
