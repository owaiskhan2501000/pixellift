import Link from "next/link";
import { SITE_CONFIG, kitUrl } from "@/lib/monetization";
import { TOOL_LANDINGS, VS_LANDINGS } from "@/lib/landing";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-slate-800/80 py-10 text-xs text-slate-400">
      <div className="mx-auto max-w-5xl px-4 space-y-8">
        <nav aria-label="Footer" className="grid grid-cols-2 sm:grid-cols-4 gap-6">
          <div className="space-y-2">
            <p className="font-semibold text-slate-200">Upscalers</p>
            <ul className="space-y-1.5">
              {TOOL_LANDINGS.map((l) => (
                <li key={l.path}>
                  <Link href={`/${l.path}`} className="hover:text-white transition">
                    {l.h1.replace(/^Free /, "")}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-slate-200">Compare</p>
            <ul className="space-y-1.5">
              {VS_LANDINGS.map((l) => (
                <li key={l.path}>
                  <Link href={`/${l.path}`} className="hover:text-white transition">
                    {l.h1}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-slate-200">Project</p>
            <ul className="space-y-1.5">
              <li>
                <a href={SITE_CONFIG.githubUrl} target="_blank" rel="noreferrer" className="hover:text-white transition">
                  Source on GitHub (MIT)
                </a>
              </li>
              <li>
                <a href={SITE_CONFIG.colabNotebookUrl} target="_blank" rel="noreferrer" className="hover:text-cyan-400 transition">
                  Colab notebook
                </a>
              </li>
              <li>
                <a href={kitUrl("footer")} target="_blank" rel="noreferrer" className="hover:text-amber-300 transition">
                  Offline Kit ($12)
                </a>
              </li>
            </ul>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-slate-200">Legal</p>
            <ul className="space-y-1.5">
              <li>
                <Link href="/privacy" className="hover:text-white transition">
                  Privacy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white transition">
                  Terms
                </Link>
              </li>
            </ul>
          </div>
        </nav>
        <p className="text-center">
          &copy; {new Date().getFullYear()} {SITE_CONFIG.siteName}. Free &amp; private AI upscaler. Open source under the MIT license.
        </p>
      </div>
    </footer>
  );
}
