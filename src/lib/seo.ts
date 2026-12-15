import type { Metadata } from "next";
import { SITE_CONFIG } from "./monetization";
import type { Faq } from "./faqs";

export function absoluteUrl(path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_CONFIG.siteUrl}${clean === "/" ? "" : clean}`;
}

export function webApplicationLd(name: string, description: string, url: string) {
  return {
    "@type": "WebApplication",
    "@id": `${url}#app`,
    name,
    url,
    description,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Any (runs in the browser, compute on Google Colab)",
    browserRequirements: "Requires JavaScript and a free Google account for Colab",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    license: "https://opensource.org/licenses/MIT",
  };
}

export function faqLd(faqs: Faq[], url: string) {
  return {
    "@type": "FAQPage",
    "@id": `${url}#faq`,
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export function graph(...nodes: object[]) {
  return { "@context": "https://schema.org", "@graph": nodes };
}

/** JSON for a <script type="application/ld+json">. "<" is escaped so content can never close the tag. */
export function jsonLd(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** Page metadata is shallow-merged by Next.js: always supply complete social cards. */
export function pageMetadata({ path, title, description, keywords }: {
  path?: string; title: string; description: string; keywords?: string[];
}): Metadata {
  const image = {
    url: absoluteUrl("/opengraph-image.png"),
    width: 1200,
    height: 630,
    alt: "PixelLift — free AI image and video upscaler",
  };
  return {
    title: { absolute: path === "/" ? title : `${title} | ${SITE_CONFIG.siteName}` },
    description,
    keywords,
    ...(path ? { alternates: { canonical: absoluteUrl(path) } } : {}),
    openGraph: {
      type: "website", siteName: SITE_CONFIG.siteName, title, description,
      ...(path ? { url: absoluteUrl(path) } : {}), images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
