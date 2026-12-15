import type { MetadataRoute } from "next";
import { LANDINGS } from "@/lib/landing";
import { SITE_CONFIG } from "@/lib/monetization";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date(`${SITE_CONFIG.lastModified}T00:00:00Z`);
  const base = SITE_CONFIG.siteUrl;
  return [
    { url: `${base}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    ...LANDINGS.map((l) => ({
      url: `${base}/${l.path}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: l.kind === "tool" ? 0.9 : 0.7,
      // alternates: { languages: {...} } goes here once translated pages ship
    })),
    { url: `${base}/privacy`, lastModified, changeFrequency: "monthly", priority: 0.3 },
    { url: `${base}/terms`, lastModified, changeFrequency: "monthly", priority: 0.3 },
  ];
}
