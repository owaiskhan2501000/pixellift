import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { SITE_CONFIG } from "@/lib/monetization";

export const metadata: Metadata = pageMetadata({
  path: "/privacy", title: "Privacy Policy",
  description: "How PixelLift handles your media, temporary Colab files, connection credentials and analytics.",
});

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 space-y-5 text-sm text-slate-300">
      <Link href="/" className="text-xs text-cyan-400 hover:underline">&larr; Back to {SITE_CONFIG.siteName}</Link>
      <h1 className="text-2xl font-bold text-white">Privacy Policy</h1>
      <p>
        Your images and videos never touch {SITE_CONFIG.siteName} servers. When you connect your
        Google Colab session, media is sent from your browser through a temporary Cloudflare Quick
        Tunnel directly to your own private Google Colab VM, protected by a random per-session
        access token. The input is deleted right after processing. Results are deleted about 3 minutes after you download them, at most 30 minutes after finishing, swept by a timer, and always when the Colab runtime ends.
      </p>
      <p>
        Please note that your traffic passes through Cloudflare&apos;s tunnel network and executes on
        Google Colab infrastructure under their respective privacy policies. We use cookie-free
        Vercel Web Analytics for aggregate page counts. Contact: {SITE_CONFIG.contactEmail}.
      </p>
    </main>
  );
}
