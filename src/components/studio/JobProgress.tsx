"use client";

import { Loader2 } from "lucide-react";
import { formatDuration } from "@/lib/media";
import type { JobState } from "@/hooks/jobReducer";

export function JobProgress({ job }: { job: JobState }) {
  const active = job.phase === "uploading" || job.phase === "running" || job.phase === "downloading";
  if (!active && job.progress <= 0) return null;

  return (
    <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/80 p-4">
      <div className="flex items-center justify-between gap-3 text-xs font-medium">
        <span aria-live="polite" className="text-slate-200">
          {job.reconnecting ? (
            <span className="inline-flex items-center gap-1.5 text-amber-200">
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              Connection hiccup, reconnecting. Your job keeps running on Colab...
            </span>
          ) : (
            job.message
          )}
        </span>
        <span className="text-cyan-400 font-bold tabular-nums">{job.progress}%</span>
      </div>
      <div
        role="progressbar"
        aria-label="Upscale progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={job.progress}
        aria-valuetext={`${job.progress}%${job.etaSeconds ? `, about ${formatDuration(job.etaSeconds)} left` : ""}`}
        className="h-3.5 w-full overflow-hidden rounded-full bg-slate-800"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-500"
          style={{ width: `${job.progress}%` }}
        />
      </div>
      {job.etaSeconds != null && job.etaSeconds > 0 && job.phase === "running" && (
        <p className="text-[11px] text-slate-400">About {formatDuration(job.etaSeconds)} left</p>
      )}
    </div>
  );
}
