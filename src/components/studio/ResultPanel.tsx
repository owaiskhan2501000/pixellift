"use client";

import { Download } from "lucide-react";
import { BeforeAfterSlider } from "@/components/BeforeAfterSlider";
import type { ResultInfo } from "@/hooks/jobReducer";
import { KitUpsell } from "./KitUpsell";
import { ShareToLaptop } from "./ShareToLaptop";

interface Props {
  result: ResultInfo;
  beforeSrc: string | null;
  afterLabel: string;
  /** True from the second download in this browser session onwards. */
  showBatchPrompt: boolean;
  onDownload: () => void;
}

export function ResultPanel({ result, beforeSrc, afterLabel, showBatchPrompt, onDownload }: Props) {
  const ext = result.filename.split(".").pop()?.toUpperCase();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <a
          href={result.url}
          download={result.filename}
          onClick={onDownload}
          className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-5 py-3 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/25 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          Download {ext}
        </a>
        {result.meta && <span className="text-xs font-medium text-slate-400">{result.meta}</span>}
        <ShareToLaptop where="result" />
      </div>

      {result.note && <p className="text-xs text-amber-200">{result.note}</p>}

      {showBatchPrompt && <KitUpsell trigger="second_download" />}

      {!result.isVideo && beforeSrc && result.previewUrl && (
        <BeforeAfterSlider
          beforeSrc={beforeSrc}
          afterSrc={result.previewUrl}
          beforeLabel="Original"
          afterLabel={afterLabel}
          aspect={result.aspect}
          priority
        />
      )}

      {result.isVideo && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Upscaled video preview</p>
          <video
            src={result.url}
            controls
            playsInline
            preload="metadata"
            style={result.aspect ? { aspectRatio: String(result.aspect) } : undefined}
            className="w-full max-h-[500px] rounded-xl border border-slate-700 bg-black"
          />
        </div>
      )}
    </div>
  );
}
