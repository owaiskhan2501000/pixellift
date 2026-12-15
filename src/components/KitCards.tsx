import { ArrowUpRight } from "lucide-react";
import { RECOMMENDED_RESOURCES, kitUrl } from "@/lib/monetization";

/** The kit gets the first, larger card. The free tools stay secondary. */
export function KitCards() {
  const [kit, ...tools] = RECOMMENDED_RESOURCES;
  return (
    <section className="mt-16" aria-labelledby="kit-heading">
      <h2 id="kit-heading" className="text-xl font-bold text-white mb-4">
        Need more than Colab allows?
      </h2>
      <a
        href={kitUrl("home_card")}
        target="_blank"
        rel="noreferrer"
        className="group block rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-400/10 to-slate-900/60 p-6 hover:border-amber-300 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
      >
        <span className="inline-block rounded-full bg-amber-300 px-2.5 py-0.5 text-[11px] font-bold text-slate-950 mb-3">{kit.badge}</span>
        <h3 className="text-base font-bold text-white group-hover:text-amber-200 transition">{kit.title}</h3>
        <p className="mt-2 text-sm text-slate-300 leading-relaxed max-w-2xl">{kit.description}</p>
        <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-amber-300">
          {kit.cta}
          <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
        </span>
      </a>
      <h3 className="mt-8 mb-3 text-sm font-semibold text-slate-400">More free utilities</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {tools.map((item) => (
          <a
            key={item.id}
            href={item.href}
            target="_blank"
            rel="noreferrer"
            className="group rounded-2xl border border-slate-800 bg-slate-900/60 p-5 hover:border-emerald-400/50 transition flex flex-col justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          >
            <div>
              <span className="inline-block rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 mb-3">{item.badge}</span>
              <h4 className="text-sm font-bold text-white group-hover:text-emerald-300 transition">{item.title}</h4>
              <p className="mt-2 text-xs text-slate-400 leading-relaxed">{item.description}</p>
            </div>
            <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-cyan-400 group-hover:text-cyan-300">
              {item.cta}
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
