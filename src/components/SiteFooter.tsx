import Link from "next/link";
import { SITE_CONFIG } from "@/lib/monetization";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-slate-800/80 py-10 text-center text-xs text-slate-400">
      <div className="mx-auto max-w-5xl px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <p>
          &copy; {new Date().getFullYear()} {SITE_CONFIG.siteName}. 100% Free &amp; Private AI Upscaler.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-5">
          <Link href="/privacy" className="hover:text-white transition">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-white transition">
            Terms
          </Link>
          <a
            href={SITE_CONFIG.colabNotebookUrl}
            target="_blank"
            rel="noreferrer"
            className="hover:text-cyan-400 transition"
          >
            Colab Notebook
          </a>
          <a
            href={SITE_CONFIG.supportUrl}
            target="_blank"
            rel="noreferrer"
            className="hover:text-emerald-400 transition"
          >
            Pro Toolkits
          </a>
        </div>
      </div>
    </footer>
  );
}
