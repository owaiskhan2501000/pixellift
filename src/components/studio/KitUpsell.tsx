"use client";

import { useEffect, useRef } from "react";
import { ArrowUpRight, PackageOpen } from "lucide-react";
import { track } from "@/lib/analytics";
import { kitUrl } from "@/lib/monetization";

export type KitTrigger = "long_video" | "multi_file" | "second_download" | "session_lost";

interface Props {
  trigger: KitTrigger;
  /** Formatted clip length, e.g. "3:12" (long_video). */
  duration?: string;
  /** Number of dropped files (multi_file). */
  count?: number;
}

function copy(p: Props): { title: string; cta: string } {
  switch (p.trigger) {
    case "long_video":
      return {
        title: `This clip is ${p.duration ?? "longer than 60 s"}. Free Colab stops at 60 s. The Offline Kit does full-length videos, $12 once.`,
        cta: "Get the Offline Kit",
      };
    case "multi_file":
      return { title: `${p.count ?? "Several"} files dropped. Batch 100+ with the Offline Kit.`, cta: "See the batch kit" };
    case "second_download":
      return { title: "Doing a whole folder? Skip the one-by-one.", cta: "Batch with the Offline Kit" };
    case "session_lost":
      return { title: "Colab dropped? No session limits offline.", cta: "Get the Offline Kit" };
  }
}

/** Small, dismiss-free prompt shown at the four moments where the free tier is the bottleneck. */
export function KitUpsell(props: Props) {
  const { trigger } = props;
  const { title, cta } = copy(props);
  const shown = useRef(false);

  useEffect(() => {
    if (shown.current) return;
    shown.current = true;
    track("kit_prompt_shown", { trigger });
  }, [trigger]);

  return (
    <aside
      aria-label="Offline kit suggestion"
      className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3"
    >
      <PackageOpen className="w-5 h-5 shrink-0 text-amber-300" aria-hidden="true" />
      <p className="flex-1 text-xs sm:text-sm text-amber-100 leading-snug">{title}</p>
      <a
        href={kitUrl(trigger)}
        target="_blank"
        rel="noreferrer"
        onClick={() => track("kit_click", { trigger })}
        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-300 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-200 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
      >
        {cta}
        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
      </a>
    </aside>
  );
}
