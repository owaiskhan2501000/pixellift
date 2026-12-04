import type { Metadata } from "next";
import Link from "next/link";
import { SITE_CONFIG } from "@/lib/monetization";

export const metadata: Metadata = {
  title: "Terms of Use",
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 space-y-5 text-sm text-slate-300">
      <Link href="/" className="text-xs text-cyan-400 hover:underline">&larr; Back to {SITE_CONFIG.siteName}</Link>
      <h1 className="text-2xl font-bold text-white">Terms of Use</h1>
      <p>
        {SITE_CONFIG.siteName} is an open-source (MIT) web interface provided free of charge on an
        &quot;as-is&quot; basis. You retain 100% ownership of all images and videos you process.
      </p>
      <p>
        Because processing runs on your own Google Colab session via a Cloudflare Quick Tunnel,
        Google Colab may disconnect or terminate free runtimes at any time without notice. For
        uninterrupted commercial workloads, consider Google Colab paid compute units or a local
        offline upscaler.
      </p>
    </main>
  );
}
