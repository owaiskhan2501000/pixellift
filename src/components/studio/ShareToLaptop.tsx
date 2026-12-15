"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { track } from "@/lib/analytics";

/** Colab is desktop-first. On a phone this hands the site link to a laptop. Hidden from sm screens up. */
export function ShareToLaptop({ where }: { where: string }) {
  const [msg, setMsg] = useState<string | null>(null);

  const share = async () => {
    track("share_laptop_click", { where });
    const data = {
      title: "PixelLift: free 4K upscaler",
      text: "Open this on a laptop to upscale images and videos with a free Colab GPU:",
      url: window.location.origin,
    };
    try {
      if (typeof navigator.share === "function") {
        await navigator.share(data);
      } else {
        await navigator.clipboard.writeText(data.url);
        setMsg("Link copied. Open it on your laptop.");
      }
    } catch {
      // the user closed the share sheet
    }
  };

  return (
    <span className="sm:hidden inline-flex items-center gap-2">
      <button
        type="button"
        onClick={() => void share()}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3.5 py-2.5 text-xs font-semibold text-slate-300 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
        Send to my laptop
      </button>
      {msg && (
        <span role="status" className="text-xs text-emerald-300">
          {msg}
        </span>
      )}
    </span>
  );
}
