import type { MetadataRoute } from "next";
import { SITE_CONFIG } from "@/lib/monetization";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE_CONFIG.siteUrl}/sitemap.xml`,
  };
}
