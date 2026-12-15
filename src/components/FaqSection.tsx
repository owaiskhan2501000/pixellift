import type { Faq } from "@/lib/faqs";

export function FaqSection({ faqs, heading = "Frequently Asked Questions" }: { faqs: Faq[]; heading?: string }) {
  return (
    <section className="mt-16" aria-labelledby="faq-heading">
      <h2 id="faq-heading" className="text-xl font-bold text-white mb-4">
        {heading}
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {faqs.map((f) => (
          <div key={f.q} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
            <h3 className="text-sm font-semibold text-white">{f.q}</h3>
            <p className="mt-2 text-xs text-slate-400 leading-relaxed">{f.a}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
