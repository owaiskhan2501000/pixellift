import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/react";
import { SITE_CONFIG } from "@/lib/monetization";
import "./globals.css";

const title = `${SITE_CONFIG.siteName} — Free 4K AI Image & Video Upscaler (No Watermark)`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_CONFIG.siteUrl),
  title: {
    default: title,
    template: `%s | ${SITE_CONFIG.siteName}`,
  },
  description: SITE_CONFIG.description,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: SITE_CONFIG.siteUrl,
    siteName: SITE_CONFIG.siteName,
    title,
    description: SITE_CONFIG.description,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description: SITE_CONFIG.description,
  },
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
      </body>
    </html>
  );
}
