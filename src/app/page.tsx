import { UpscalerStudio } from "@/components/UpscalerStudio";
import { SiteFooter } from "@/components/SiteFooter";
import { RECOMMENDED_RESOURCES } from "@/lib/monetization";
import { ShieldCheck, Zap, Sparkles, ArrowUpRight } from "lucide-react";

const FAQS = [
  {
    q: "Is PixelLift really free with no watermarks?",
    a: "Yes. PixelLift connects to your own free Google Colab T4 GPU using a private session token. There are no server fees, no logins, and no watermarks.",
  },
  {
    q: "Where do my photos and videos go?",
    a: "Files never touch PixelLift servers. They travel through a temporary Cloudflare Quick Tunnel directly to your own Google Colab VM and are wiped when you close Colab.",
  },
  {
    q: "How long can my video be on Free Google Colab T4?",
    a: "We recommend short clips up to 60 seconds (Shorts, Reels, anime scenes, or AI videos). Note that Google Colab free runtimes can disconnect if left idle.",
  },
  {
    q: "Which Real-ESRGAN model should I pick?",
    a: "Use General v3 for fast video & photos, Real-ESRGAN x4plus for maximum photorealistic texture, and Anime 6B for crisp anime, cartoons, and 2D art.",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-4 pt-10 pb-6">
      <header className="text-center max-w-3xl mx-auto mb-10 space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-300">
          <Sparkles className="w-3.5 h-3.5" />
          PixelLift — Open-Source AI Super Resolution
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
          Upscale Images &amp; Videos to{" "}
          <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
            4K for Free
          </span>
        </h1>
        <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
          Connect your own free Google Colab T4 GPU in 1 click to upscale photos and short videos
          with Real-ESRGAN, direct FFmpeg piping, and a live progress bar.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900 px-3 py-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Files Never Touch PixelLift Servers
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900 px-3 py-1">
            <Zap className="w-3.5 h-3.5 text-cyan-400" />
            No Signup &amp; No Watermark
          </span>
        </div>
      </header>

      <UpscalerStudio />

      <section className="mt-16">
        <h2 className="text-xl font-bold text-white mb-4">Creator Toolkits &amp; Free Utilities</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {RECOMMENDED_RESOURCES.map((item) => (
            <a
              key={item.id}
              href={item.href}
              target="_blank"
              rel="noreferrer"
              className="group rounded-2xl border border-slate-800 bg-slate-900/60 p-5 hover:border-emerald-400/50 transition flex flex-col justify-between"
            >
              <div>
                <span className="inline-block rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 mb-3">
                  {item.badge}
                </span>
                <h3 className="text-sm font-bold text-white group-hover:text-emerald-300 transition">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs text-slate-400 leading-relaxed">{item.description}</p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-cyan-400 group-hover:text-cyan-300">
                {item.cta}
                <ArrowUpRight className="w-3.5 h-3.5" />
              </div>
            </a>
          ))}
        </div>
      </section>

      <section className="mt-16">
        <h2 className="text-xl font-bold text-white mb-4">Frequently Asked Questions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FAQS.map((f) => (
            <div key={f.q} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
              <h3 className="text-sm font-semibold text-white">{f.q}</h3>
              <p className="mt-2 text-xs text-slate-400 leading-relaxed">{f.a}</p>
            </div>
          ))}
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
