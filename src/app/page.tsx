import type { Metadata } from "next";
import { UpscalerStudio } from "@/components/UpscalerStudio";
import { SiteFooter } from "@/components/SiteFooter";
import { BeforeAfterSlider } from "@/components/BeforeAfterSlider";
import { FaqSection } from "@/components/FaqSection";
import { JsonLd } from "@/components/JsonLd";
import { KitCards } from "@/components/KitCards";
import { HOME_FAQS } from "@/lib/faqs";
import { SAMPLES } from "@/lib/landing";
import { SITE_CONFIG } from "@/lib/monetization";
import { absoluteUrl, faqLd, graph, webApplicationLd, pageMetadata } from "@/lib/seo";
import { ShieldCheck, Zap, Github } from "lucide-react";

const url = absoluteUrl("/");

export const metadata: Metadata = pageMetadata({
  path: "/",
  title: `${SITE_CONFIG.siteName}: Free 4K AI Image & Video Upscaler (No Watermark)`,
  description: SITE_CONFIG.description,
});

export default function HomePage() {
  const sample = SAMPLES.photo;
  return (
    <main className="mx-auto max-w-5xl px-4 pt-10 pb-6">
      <JsonLd data={graph(webApplicationLd(SITE_CONFIG.siteName, SITE_CONFIG.description, url), faqLd(HOME_FAQS, url))} />

      <header className="text-center max-w-3xl mx-auto mb-10 space-y-4">
        <a
          href={SITE_CONFIG.githubUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
        >
          <Github className="w-3.5 h-3.5" aria-hidden="true" />
          Open source (MIT): view the code on GitHub
        </a>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
          Upscale Images &amp; Videos to{" "}
          <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">4K for Free</span>
        </h1>
        <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
          Connect your own free Google Colab T4 GPU in 1 click to upscale photos and short videos with Real-ESRGAN, direct FFmpeg piping, and a live progress bar.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900 px-3 py-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            Files Never Touch PixelLift Servers
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900 px-3 py-1">
            <Zap className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
            No Signup &amp; No Watermark
          </span>
        </div>
      </header>

      <UpscalerStudio />

      <section className="mt-16 max-w-4xl mx-auto" aria-labelledby="sample-heading">
        <h2 id="sample-heading" className="text-xl font-bold text-white mb-1">
          See the difference
        </h2>
        <p className="text-xs text-slate-400 mb-4">{sample.caption}</p>
        <BeforeAfterSlider
          beforeSrc={sample.before}
          afterSrc={sample.after}
          beforeAlt={sample.beforeAlt}
          afterAlt={sample.afterAlt}
          beforeLabel="Original 480x320"
          afterLabel="Real-ESRGAN 4x"
          aspect={sample.aspect}
        />
      </section>

      <KitCards />
      <FaqSection faqs={HOME_FAQS} />
      <SiteFooter />
    </main>
  );
}
