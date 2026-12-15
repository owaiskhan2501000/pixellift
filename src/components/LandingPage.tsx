import Link from "next/link";
import { Check } from "lucide-react";
import { UpscalerStudio } from "@/components/UpscalerStudio";
import { SiteFooter } from "@/components/SiteFooter";
import { BeforeAfterSlider } from "@/components/BeforeAfterSlider";
import { FaqSection } from "@/components/FaqSection";
import { JsonLd } from "@/components/JsonLd";
import { KitCards } from "@/components/KitCards";
import { LANDINGS, type Landing } from "@/lib/landing";
import { SITE_CONFIG } from "@/lib/monetization";
import { absoluteUrl, faqLd, graph, webApplicationLd } from "@/lib/seo";

export function LandingPage({ landing }: { landing: Landing }) {
  const url = absoluteUrl(`/${landing.path}`);
  const related = landing.related.map((p) => LANDINGS.find((l) => l.path === p)).filter((l): l is Landing => !!l);
  const isVs = landing.kind === "vs";

  const breadcrumb = {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: SITE_CONFIG.siteName, item: absoluteUrl("/") },
      { "@type": "ListItem", position: 2, name: landing.h1, item: url },
    ],
  };

  return (
    <main className="mx-auto max-w-5xl px-4 pt-10 pb-6">
      <JsonLd data={graph(webApplicationLd(`${SITE_CONFIG.siteName}: ${landing.h1}`, landing.description, url), faqLd(landing.faqs, url), breadcrumb)} />

      <nav aria-label="Breadcrumb" className="mb-6 text-xs text-slate-400">
        <Link href="/" className="hover:text-white">
          {SITE_CONFIG.siteName}
        </Link>
        <span aria-hidden="true"> / </span>
        <span className="text-slate-300">{landing.h1}</span>
      </nav>

      <header className="max-w-3xl mx-auto text-center space-y-4 mb-10">
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">{landing.h1}</h1>
        <p className="text-sm sm:text-base text-slate-400 leading-relaxed">{landing.intro}</p>
        <ul className="inline-flex flex-col items-start gap-1.5 text-left text-xs sm:text-sm text-slate-300">
          {landing.bullets.map((b) => (
            <li key={b} className="flex items-start gap-2">
              <Check className="w-4 h-4 mt-0.5 shrink-0 text-emerald-400" aria-hidden="true" />
              {b}
            </li>
          ))}
        </ul>
      </header>

      {/* key remounts the studio so defaultModel applies when navigating between landing pages */}
      <UpscalerStudio key={landing.path} defaultModel={landing.defaultModel} />

      <section className="mt-16 max-w-4xl mx-auto" aria-labelledby="sample-heading">
        <h2 id="sample-heading" className="text-xl font-bold text-white mb-1">
          See the difference
        </h2>
        <p className="text-xs text-slate-400 mb-4">{landing.sample.caption}</p>
        <BeforeAfterSlider
          beforeSrc={landing.sample.before}
          afterSrc={landing.sample.after}
          beforeAlt={landing.sample.beforeAlt}
          afterAlt={landing.sample.afterAlt}
          aspect={landing.sample.aspect}
        />
      </section>

      {isVs && landing.compare && (
        <section className="mt-16 max-w-4xl mx-auto" aria-labelledby="compare-heading">
          <h2 id="compare-heading" className="text-xl font-bold text-white mb-4">
            PixelLift vs {landing.compare.otherName} at a glance
          </h2>
          <div tabIndex={0} role="region" aria-label="Feature comparison" className="relative overflow-x-auto rounded-2xl border border-slate-800">
            <table className="w-full text-left text-xs sm:text-sm">
              <caption className="sr-only">Feature comparison of PixelLift and {landing.compare.otherName}</caption>
              <thead className="bg-slate-900 text-slate-300">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    &nbsp;
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold text-emerald-300">
                    PixelLift
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {landing.compare.otherName}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-slate-950/50">
                {landing.compare.rows.map((r) => (
                  <tr key={r.label}>
                    <th scope="row" className="px-4 py-3 font-medium text-slate-300 whitespace-nowrap align-top">
                      {r.label}
                    </th>
                    <td className="px-4 py-3 text-slate-200 align-top">{r.pixellift}</td>
                    <td className="px-4 py-3 text-slate-400 align-top">{r.other}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-sm text-slate-300 leading-relaxed">{landing.compare.verdict}</p>
          <p className="mt-2 text-[11px] text-slate-400">
            Third-party details are summarised from public information and can change. Check the other project for current features.
          </p>
        </section>
      )}

      <KitCards />
      <FaqSection faqs={landing.faqs} />

      <section className="mt-16" aria-labelledby="related-heading">
        <h2 id="related-heading" className="text-xl font-bold text-white mb-4">
          More from PixelLift
        </h2>
        <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {related.map((r) => (
            <li key={r.path}>
              <Link
                href={`/${r.path}`}
                className="block rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-sm font-semibold text-slate-200 hover:border-cyan-400/60 hover:text-white transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                {r.h1}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <SiteFooter />
    </main>
  );
}
