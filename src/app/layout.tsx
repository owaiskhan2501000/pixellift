import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { SITE_CONFIG } from "@/lib/monetization";
import { pageMetadata } from "@/lib/seo";
import "./globals.css";

const title = `${SITE_CONFIG.siteName}: Free 4K AI Image & Video Upscaler (No Watermark)`;

// Canonical and openGraph.url are NOT set here: a root canonical would be inherited by every
// route that does not define its own. Each page sets them in its own metadata.
export const metadata: Metadata = {
  ...pageMetadata({ title, description: SITE_CONFIG.description }),
  metadataBase: new URL(SITE_CONFIG.siteUrl),
  title: {
    default: title,
    template: `%s | ${SITE_CONFIG.siteName}`,
  },
  description: SITE_CONFIG.description,
  applicationName: SITE_CONFIG.siteName,
  icons: { icon: [{ url: "/icon.png", sizes: "64x64", type: "image/png" }] },
  robots: { index: true, follow: true },
  verification: {
    google: "-tNEnkjKWQf1a3cbUtebD-yzATB1tYFf3m_UkpWSpCk",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#070b14",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#070b14] text-slate-100 antialiased">
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
