"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, RefreshCw, Sparkles, XCircle } from "lucide-react";
import { track } from "@/lib/analytics";
import type { ColabModel, ImageFormat, ScaleOption, VideoQuality } from "@/lib/colabClient";
import {
  MAX_IMAGE_OUT_PIXELS,
  MAX_VIDEO_OUT_PIXELS,
  MAX_VIDEO_SECONDS,
  VIDEO_BLOCK_SECONDS,
  classifyFile,
  clampScale,
  formatDuration,
  maxScaleFor,
  megapixels,
  readImageMeta,
  readVideoMeta,
  unsupportedMessage,
} from "@/lib/media";
import { bumpDownloadCount, getDownloadCount } from "@/lib/session";
import { useColabConnection } from "@/hooks/useColabConnection";
import { useUpscaleJob } from "@/hooks/useUpscaleJob";
import { ConnectPanel } from "./studio/ConnectPanel";
import { DropZone } from "./studio/DropZone";
import { JobProgress } from "./studio/JobProgress";
import { KitUpsell } from "./studio/KitUpsell";
import { ResultPanel } from "./studio/ResultPanel";
import { ShareToLaptop } from "./studio/ShareToLaptop";

const MODELS: { id: ColabModel; title: string; desc: string }[] = [
  { id: "general", title: "General v3 (Fast)", desc: "Best for videos & quick photos" },
  { id: "photo", title: "Real-ESRGAN x4plus", desc: "Max photorealistic texture" },
  { id: "anime", title: "Anime 6B", desc: "Crisp anime, 2D art & cartoons" },
];

const FORMATS: { id: ImageFormat; label: string }[] = [
  { id: "auto", label: "Auto (Same)" },
  { id: "jpg", label: "JPG (Fast)" },
  { id: "webp", label: "WebP" },
  { id: "png", label: "PNG" },
];

interface Dims {
  w: number;
  h: number;
}

export interface UpscalerStudioProps {
  /** Preselected model, so landing pages can open on Anime 6B, General v3 or x4plus. */
  defaultModel?: ColabModel;
}

function Segmented({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-slate-700 bg-slate-950 p-1">
      {children}
    </div>
  );
}

function segClass(active: boolean, color: "cyan" | "emerald") {
  const on = color === "cyan" ? "bg-cyan-400 text-slate-950" : "bg-emerald-400 text-slate-950";
  return `min-h-10 px-3 py-1.5 rounded-lg text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 disabled:opacity-40 disabled:cursor-not-allowed ${
    active ? on : "text-slate-300 hover:text-white"
  }`;
}

export function UpscalerStudio({ defaultModel = "general" }: UpscalerStudioProps) {
  const conn = useColabConnection();
  const job = useUpscaleJob(conn.creds);
  const { state: js } = job;

  const [file, setFile] = useState<File | null>(null);
  const [readingMeta, setReadingMeta] = useState(false);
  const [isVideo, setIsVideo] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [dims, setDims] = useState<Dims | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileNote, setFileNote] = useState<string | null>(null);
  const [blockedLongVideo, setBlockedLongVideo] = useState<number | null>(null);
  const [multiCount, setMultiCount] = useState(0);
  const [showBatchPrompt, setShowBatchPrompt] = useState(false);

  const [model, setModel] = useState<ColabModel>(defaultModel);
  const [scale, setScale] = useState<ScaleOption>(4);
  const [format, setFormat] = useState<ImageFormat>("auto");
  const [videoQuality, setVideoQuality] = useState<VideoQuality>("balanced");

  const previewRef = useRef<string | null>(null);
  const scaleRef = useRef<ScaleOption>(scale);
  const usedScaleRef = useRef<number | null>(null);
  const fileSeq = useRef(0);
  scaleRef.current = scale;

  useEffect(() => {
    if (getDownloadCount() >= 2) setShowBatchPrompt(true);
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  const busy = job.busy;
  const connected = conn.status === "connected";

  // Largest allowed scale for the current file; drives the scale buttons.
  const maxScale: number = dims
    ? maxScaleFor(dims.w, dims.h, isVideo ? MAX_VIDEO_OUT_PIXELS : MAX_IMAGE_OUT_PIXELS)
    : 4;

  const handleFiles = useCallback(
    async (files: File[], source: "drop" | "picker" = "picker") => {
      if (busy || files.length === 0) return;
      const seq = ++fileSeq.current;

      // Several files: this free tool takes one at a time. Use the first supported one.
      setMultiCount(files.length > 1 ? files.length : 0);
      const picked = files.find((f) => classifyFile(f) !== null) ?? files[0];
      const kind = classifyFile(picked);

      setFileError(null);
      setFileNote(null);
      setBlockedLongVideo(null);
      job.clearResult();

      if (!kind) {
        if (previewRef.current) URL.revokeObjectURL(previewRef.current);
        previewRef.current = null;
        setFile(null);
        setPreview(null);
        setDims(null);
        setDuration(null);
        setReadingMeta(false);
        setFileError(unsupportedMessage(picked));
        track("file_selected", { media: "unsupported", source, accepted: false });
        return;
      }

      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      const objUrl = URL.createObjectURL(picked);
      previewRef.current = objUrl;
      setFile(picked);
      setIsVideo(kind === "video");
      setPreview(objUrl);
      setDims(null);
      setDuration(null);

      setReadingMeta(true);
      const meta = kind === "video" ? await readVideoMeta(objUrl) : await readImageMeta(objUrl);
      if (seq !== fileSeq.current) return; // a newer file was chosen meanwhile
      setReadingMeta(false);

      if (!meta) {
        if (kind === "image") {
          setFileError(`Could not read "${picked.name}" as an image. Try saving it as PNG or JPG.`);
          track("file_selected", { media: "image", source, accepted: false });
        } else {
          setFileNote("Could not read this video's length in the browser. Colab will check it and refuse it if it is over 60 seconds.");
          track("file_selected", { media: "video", source, accepted: true });
        }
        return;
      }

      setDims({ w: meta.width, h: meta.height });
      if (meta.duration != null) setDuration(meta.duration);

      if (kind === "image") {
        const max = maxScaleFor(meta.width, meta.height, MAX_IMAGE_OUT_PIXELS);
        if (max === 0) {
          setFileError(
            `This image is ${megapixels(meta.width, meta.height)} MP. Even 2x would pass the 80 MP limit of free Colab. Please shrink it first.`
          );
          track("file_selected", { media: "image", source, accepted: false });
          return;
        }
        const wanted = scaleRef.current;
        const clamped = clampScale(wanted, max);
        if (clamped !== wanted) {
          setScale(clamped);
          setFileNote(`${megapixels(meta.width, meta.height)} MP photo: scale set to ${clamped}x so the result stays under the 80 MP Colab limit.`);
        }
        track("file_selected", { media: "image", source, accepted: true });
        return;
      }

      // video
      if (meta.duration != null && meta.duration > VIDEO_BLOCK_SECONDS) {
        setBlockedLongVideo(meta.duration);
        setFileError(`This clip is ${formatDuration(meta.duration)}. Free Colab handles clips up to ${MAX_VIDEO_SECONDS} seconds. Trim it, or see the offline kit below.`);
        track("file_selected", { media: "video", source, accepted: false });
        return;
      }
      const max = maxScaleFor(meta.width, meta.height, MAX_VIDEO_OUT_PIXELS);
      if (max === 0) {
        setFileError(`This video is already ${meta.width}x${meta.height}. Free Colab caps video output at 4K, so there is nothing to upscale.`);
        track("file_selected", { media: "video", source, accepted: false });
        return;
      }
      const wanted = scaleRef.current;
      const clamped = clampScale(wanted, max);
      if (clamped !== wanted) {
        setScale(clamped);
        setFileNote(`Video output is capped at 4K, so the scale was set to ${clamped}x.`);
      }
      track("file_selected", { media: "video", source, accepted: true });
    },
    [busy, job]
  );

  // Images need known dimensions that fit the limit. Videos may run without metadata; Colab re-checks them.
  const sizeOk = isVideo ? !dims || maxScale >= 2 : !!dims && maxScale >= 2;
  const canRun = !!file && connected && !busy && !readingMeta && !fileError && sizeOk;

  const run = () => {
    if (!file || !canRun) return;
    usedScaleRef.current = scale;
    void job.start({
      file,
      isVideo,
      scale,
      fields: { model, scale, output_format: format, video_quality: videoQuality },
    });
  };

  const onDownload = () => {
    const n = bumpDownloadCount();
    track("result_download", { media: js.result?.isVideo ? "video" : "image", nth: n });
    if (n >= 2) setShowBatchPrompt(true);
  };

  const hint = dims
    ? `Input: ${dims.w} x ${dims.h}px  ->  Output (${scale}x): ${dims.w * scale} x ${dims.h * scale}px${
        duration != null && isVideo ? `  |  ${formatDuration(duration)}` : ""
      }`
    : "PNG, JPG, WebP images or MP4, MOV, WebM clips up to 60 s";

  const buttonLabel = busy
    ? "Upscaling on T4 GPU..."
    : conn.status === "lost"
      ? "GPU disconnected: re-run Step 2"
      : !connected
        ? "Connect Colab GPU above first"
        : `Upscale ${isVideo ? "video" : "image"} (${scale}x)`;

  const afterLabel = usedScaleRef.current ? `Real-ESRGAN ${usedScaleRef.current}x` : "Upscaled AI";

  return (
    <section aria-label="Image and video upscaler" className="mx-auto max-w-4xl">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6 space-y-6">
        <ConnectPanel conn={conn} />

        <p className="sm:hidden text-xs text-slate-400 flex flex-wrap items-center gap-2">
          Colab works best on a laptop.
          <ShareToLaptop where="connect" />
        </p>

        <div className="space-y-4">
          <fieldset className="space-y-2" disabled={busy}>
            <legend className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">AI model</legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {MODELS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={model === m.id}
                  onClick={() => setModel(m.id)}
                  className={`rounded-xl px-3.5 py-2.5 text-left border transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-60 ${
                    model === m.id ? "border-cyan-400 bg-cyan-500/15 text-white" : "border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
                  }`}
                >
                  <div className="text-xs font-bold">{m.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{m.desc}</div>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div className="flex items-center gap-2.5">
              <span id="scale-label" className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Scale
              </span>
              <Segmented label="Scale">
                {([2, 3, 4] as ScaleOption[]).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    aria-pressed={scale === sc}
                    disabled={busy || sc > maxScale}
                    title={sc > maxScale ? "Too large for this file on free Colab" : undefined}
                    onClick={() => setScale(sc)}
                    className={segClass(scale === sc, "cyan")}
                  >
                    {sc}x
                  </button>
                ))}
              </Segmented>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">{isVideo ? "Video quality" : "Output format"}</span>
              {!isVideo ? (
                <Segmented label="Output format">
                  {FORMATS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={format === opt.id}
                      disabled={busy}
                      onClick={() => setFormat(opt.id)}
                      className={segClass(format === opt.id, "emerald")}
                    >
                      {opt.label}
                    </button>
                  ))}
                </Segmented>
              ) : (
                <Segmented label="Video quality">
                  <button type="button" aria-pressed={videoQuality === "balanced"} disabled={busy} onClick={() => setVideoQuality("balanced")} className={segClass(videoQuality === "balanced", "emerald")}>
                    Balanced (Fast)
                  </button>
                  <button type="button" aria-pressed={videoQuality === "max"} disabled={busy} onClick={() => setVideoQuality("max")} className={segClass(videoQuality === "max", "emerald")}>
                    Max quality
                  </button>
                </Segmented>
              )}
            </div>
          </div>

          <DropZone disabled={busy} fileName={file?.name ?? null} hint={hint} onFiles={(f) => void handleFiles(f, "drop")} />

          {fileError && (
            <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm text-rose-200">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-400" aria-hidden="true" />
              <span>{fileError}</span>
            </div>
          )}
          {fileNote && !fileError && (
            <p role="status" className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 px-3.5 py-2.5 text-xs text-cyan-100">
              {fileNote}
            </p>
          )}

          {blockedLongVideo != null && <KitUpsell trigger="long_video" duration={formatDuration(blockedLongVideo)} />}
          {multiCount > 1 && <KitUpsell trigger="multi_file" count={multiCount} />}

          {file && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={!canRun}
                onClick={run}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-40 disabled:cursor-not-allowed transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                {buttonLabel}
              </button>
              {busy && (
                <button
                  type="button"
                  onClick={() => void job.cancel()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                >
                  <XCircle className="w-4 h-4" aria-hidden="true" />
                  Cancel
                </button>
              )}
            </div>
          )}

          {js.phase === "error" && js.error && (
            <div role="alert" className="flex flex-wrap items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm text-rose-200">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-400" aria-hidden="true" />
              <span className="flex-1 min-w-[12rem]">{js.error}</span>
              {js.resumable && (
                <button
                  type="button"
                  onClick={job.retryPolling}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/50 px-3 py-1.5 text-xs font-semibold text-rose-100 hover:bg-rose-500/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reconnect to job
                </button>
              )}
            </div>
          )}

          {js.phase === "cancelled" && (
            <p role="status" className="text-xs text-slate-400">
              Cancelled.
            </p>
          )}

          <JobProgress job={js} />

          {js.phase === "done" && js.result && (
            <ResultPanel result={js.result} beforeSrc={preview} afterLabel={afterLabel} showBatchPrompt={showBatchPrompt} onDownload={onDownload} />
          )}
        </div>
      </div>
    </section>
  );
}
