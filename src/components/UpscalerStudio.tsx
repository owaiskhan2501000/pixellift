"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Cloud,
  Download,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Film,
  Image as ImageIcon,
  RefreshCw,
  XCircle,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { SITE_CONFIG } from "@/lib/monetization";
import { BeforeAfterSlider } from "./BeforeAfterSlider";

type ScaleOption = 2 | 3 | 4;
type ColabModel = "general" | "photo" | "anime";
type ImageFormat = "auto" | "jpg" | "webp" | "png";
type VideoQuality = "balanced" | "max";

interface HealthInfo {
  status: string;
  gpu: string;
  vram_gb: number;
  models: string[];
}

async function makeSafePreviewUrl(blob: Blob, maxSide = 2200): Promise<string> {
  const rawUrl = URL.createObjectURL(blob);
  try {
    const img = new Image();
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej();
      img.src = rawUrl;
    });
    if (Math.max(img.naturalWidth, img.naturalHeight) <= maxSide) {
      return rawUrl;
    }
    const ratio = maxSide / Math.max(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * ratio);
    canvas.height = Math.round(img.naturalHeight * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) return rawUrl;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(rawUrl);
    return canvas.toDataURL("image/jpeg", 0.92);
  } catch {
    return rawUrl;
  }
}

export function UpscalerStudio() {
  const [colabUrl, setColabUrl] = useState("");
  const [sessionToken, setSessionToken] = useState("");
  const [setupExpanded, setSetupExpanded] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);

  const [cFile, setCFile] = useState<File | null>(null);
  const [cPreview, setCPreview] = useState<string | null>(null);
  const [cDims, setCDims] = useState<{ w: number; h: number } | null>(null);
  const [cIsVideo, setCIsVideo] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [cModel, setCModel] = useState<ColabModel>("general");
  const [cScale, setCScale] = useState<ScaleOption>(4);
  const [cFormat, setCFormat] = useState<ImageFormat>("auto");
  const [cVideoQuality, setCVideoQuality] = useState<VideoQuality>("balanced");

  const [cBusy, setCBusy] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [cProgress, setCProgress] = useState(0);
  const [cStatus, setCStatus] = useState("");
  const [cResultUrl, setCResultUrl] = useState<string | null>(null);
  const [cSliderAfterUrl, setCSliderAfterUrl] = useState<string | null>(null);
  const [cResultFilename, setCResultFilename] = useState<string>("upscaled_pixellift.jpg");
  const [cResultMeta, setCResultMeta] = useState<string | null>(null);
  const [cError, setCError] = useState<string | null>(null);

  const pollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const resultUrlRef = useRef<string | null>(null);
  const sliderAfterRef = useRef<string | null>(null);

  const cleanUrl = (raw: string) => raw.trim().replace(/\/+$/, "");

  const connectToColab = useCallback(async (rawUrl: string, rawToken: string) => {
    const base = cleanUrl(rawUrl);
    const tok = rawToken.trim();
    if (!base.startsWith("https://")) {
      setConnectError("Please paste the full https://....trycloudflare.com URL from Colab.");
      return;
    }
    if (!tok) {
      setConnectError("Please enter the Access Token printed in Colab (or click the 1-click link in Colab).");
      return;
    }
    setConnecting(true);
    setConnectError(null);
    setHealth(null);

    try {
      const res = await fetch(`${base}/health`, {
        method: "GET",
        headers: { "X-Token": tok },
      });
      if (res.status === 401) throw new Error("Invalid Access Token — copy the fresh 1-click link from Colab.");
      if (!res.ok) throw new Error(`Server responded with status ${res.status}`);
      const data: HealthInfo = await res.json();
      if (data.status !== "ok") throw new Error("Unexpected response from Colab server.");
      setHealth(data);
      setSetupExpanded(false);
      try {
        localStorage.setItem("pixellift_colab_url", base);
        localStorage.setItem("pixellift_colab_token", tok);
      } catch {
        // ignore
      }
    } catch (e) {
      setConnectError(
        e instanceof Error && e.message.includes("Token")
          ? e.message
          : "Could not connect. Make sure Step 2 in Colab is running and try the 1-click link."
      );
    } finally {
      setConnecting(false);
    }
  }, []);

  // Auto-connect from 1-Click Magic Link (#url=...&token=...)
  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    if (hash.includes("url=") && hash.includes("token=")) {
      const params = new URLSearchParams(hash);
      const u = params.get("url") || "";
      const t = params.get("token") || "";
      if (u && t) {
        setColabUrl(u);
        setSessionToken(t);
        window.history.replaceState(null, "", window.location.pathname);
        connectToColab(u, t);
        return;
      }
    }
    try {
      const savedU = localStorage.getItem("pixellift_colab_url") || "";
      const savedT = localStorage.getItem("pixellift_colab_token") || "";
      if (savedU) setColabUrl(savedU);
      if (savedT) setSessionToken(savedT);
    } catch {
      // ignore
    }
  }, [connectToColab]);

  useEffect(() => {
    return () => {
      if (pollTimeoutRef.current) clearTimeout(pollTimeoutRef.current);
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      if (sliderAfterRef.current?.startsWith("blob:")) URL.revokeObjectURL(sliderAfterRef.current);
    };
  }, []);

  const handleColabFile = (file: File | null) => {
    if (!file || cBusy) return;
    setCError(null);
    setCResultMeta(null);
    setCProgress(0);
    setCStatus("");
    setCDims(null);

    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    if (sliderAfterRef.current?.startsWith("blob:")) URL.revokeObjectURL(sliderAfterRef.current);
    resultUrlRef.current = null;
    sliderAfterRef.current = null;
    setCResultUrl(null);
    setCSliderAfterUrl(null);

    const isVid = file.type.startsWith("video/") || /\.(mp4|mov|webm|mkv|avi)$/i.test(file.name);
    const objUrl = URL.createObjectURL(file);
    previewUrlRef.current = objUrl;
    setCFile(file);
    setCIsVideo(isVid);
    setCPreview(objUrl);

    if (!isVid) {
      const img = new Image();
      img.onload = () => setCDims({ w: img.naturalWidth, h: img.naturalHeight });
      img.src = objUrl;
    } else {
      const vid = document.createElement("video");
      vid.preload = "metadata";
      vid.onloadedmetadata = () => {
        setCDims({ w: vid.videoWidth, h: vid.videoHeight });
        if (vid.duration > 62) {
          setCError(`Video is ${Math.round(vid.duration)}s long. Free Colab T4 supports clips up to 60 seconds.`);
        }
      };
      vid.src = objUrl;
    }
  };

  const cancelActiveJob = async () => {
    if (pollTimeoutRef.current) clearTimeout(pollTimeoutRef.current);
    if (activeJobId && colabUrl && sessionToken) {
      try {
        await fetch(`${cleanUrl(colabUrl)}/cancel/${activeJobId}`, {
          method: "POST",
          headers: { "X-Token": sessionToken.trim() },
        });
      } catch {
        // ignore
      }
    }
    setCBusy(false);
    setActiveJobId(null);
    setCStatus("Cancelled.");
  };

  const runColabUpscale = async () => {
    const base = cleanUrl(colabUrl);
    const tok = sessionToken.trim();
    if (!cFile || !health || !tok) return;

    setCBusy(true);
    setCError(null);
    setCResultUrl(null);
    setCSliderAfterUrl(null);
    setCResultMeta(null);
    setCProgress(1);
    setCStatus("Uploading to your private Colab GPU... 0%");

    try {
      const fd = new FormData();
      fd.append("file", cFile);
      fd.append("model", cModel);
      fd.append("scale", String(cScale));
      fd.append("output_format", cFormat);
      fd.append("video_quality", cVideoQuality);

      // XMLHttpRequest for real upload progress %
      const job_id: string = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", `${base}/upscale`);
        xhr.setRequestHeader("X-Token", tok);
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            const pct = Math.round((ev.loaded / ev.total) * 100);
            setCProgress(Math.max(1, Math.min(10, Math.round(pct * 0.1))));
            setCStatus(`Uploading to Colab GPU... ${pct}%`);
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const parsed = JSON.parse(xhr.responseText);
              resolve(parsed.job_id);
            } catch {
              reject(new Error("Invalid response from Colab."));
            }
          } else {
            reject(new Error(`Upload failed (${xhr.status}). Check if Colab is still running.`));
          }
        };
        xhr.onerror = () => reject(new Error("Network error uploading to Colab GPU."));
        xhr.send(fd);
      });

      setActiveJobId(job_id);

      // Non-overlapping recursive polling
      const pollOnce = async () => {
        try {
          const stRes = await fetch(`${base}/status/${job_id}`, {
            headers: { "X-Token": tok },
          });
          if (!stRes.ok) throw new Error("Lost connection to Colab GPU.");
          const st = await stRes.json();

          setCProgress(st.progress ?? 0);
          setCStatus(st.message || "Processing on Colab T4 GPU...");

          if (st.status === "completed") {
            const sizeLabel = st.output_size_mb ? ` (${st.output_size_mb} MB)` : "";
            setCStatus(`Downloading upscaled file${sizeLabel} from Colab...`);
            const dlRes = await fetch(`${base}/download/${job_id}`, {
              headers: { "X-Token": tok },
            });
            if (!dlRes.ok) throw new Error("Failed to download output file.");
            const blob = await dlRes.blob();

            if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
            const fullUrl = URL.createObjectURL(blob);
            resultUrlRef.current = fullUrl;

            if (!cIsVideo) {
              const safePreview = await makeSafePreviewUrl(blob);
              if (sliderAfterRef.current?.startsWith("blob:")) URL.revokeObjectURL(sliderAfterRef.current);
              sliderAfterRef.current = safePreview;
              setCSliderAfterUrl(safePreview);
            }

            setCResultFilename(
              st.output_filename || (cIsVideo ? "upscaled_4k.mp4" : "upscaled_4k.jpg")
            );
            setCResultMeta(
              st.output_dims && st.output_size_mb
                ? `${st.output_dims}  |  ${st.output_size_mb} MB`
                : null
            );
            setCResultUrl(fullUrl);
            setCProgress(100);
            setCStatus(st.message || "Done! Ready to download.");
            setActiveJobId(null);
            setCBusy(false);
            return;
          }

          if (st.status === "error" || st.status === "cancelled") {
            if (st.status === "error") setCError(st.error || "Upscaling failed on Colab.");
            setActiveJobId(null);
            setCBusy(false);
            return;
          }

          pollTimeoutRef.current = setTimeout(pollOnce, 900);
        } catch (pollErr) {
          setCError(pollErr instanceof Error ? pollErr.message : "Connection lost.");
          setActiveJobId(null);
          setCBusy(false);
        }
      };

      pollTimeoutRef.current = setTimeout(pollOnce, 700);
    } catch (err) {
      setCError(err instanceof Error ? err.message : "Upload failed.");
      setActiveJobId(null);
      setCBusy(false);
    }
  };

  return (
    <section className="mx-auto max-w-4xl">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-6">
        {/* Step 1: Collapsible Colab GPU Connection */}
        <div className="rounded-xl border border-cyan-500/30 bg-slate-950/80 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-xl bg-cyan-400 p-2 text-slate-950 shrink-0">
                <Cloud className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">
                  {health ? `Connected: ${health.gpu} (${health.vram_gb} GB VRAM)` : "Step 1: Connect Your Free Google Colab T4 GPU"}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {health
                    ? "Private token verified — ready for 4K images & short videos."
                    : "Open the notebook, run all cells, and click the 1-Click Connect Link printed at the bottom."}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!health && (
                <a
                  href={SITE_CONFIG.colabNotebookUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-300 transition"
                >
                  Open in Google Colab
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {health && (
                <button
                  type="button"
                  onClick={() => setSetupExpanded((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:text-white"
                >
                  {setupExpanded ? "Hide Setup" : "Change GPU"}
                  {setupExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>
          </div>

          {setupExpanded && (
            <>
              <ol className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-300">
                <li className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                  <span className="font-bold text-cyan-400">1. Enable T4 GPU:</span> In Colab, check{" "}
                  <code className="text-slate-100">Runtime &gt; Change runtime type &gt; T4 GPU</code>.
                </li>
                <li className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                  <span className="font-bold text-cyan-400">2. Run All Cells:</span> Click{" "}
                  <code className="text-slate-100">Runtime &gt; Run all</code> and wait ~45 seconds.
                </li>
                <li className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                  <span className="font-bold text-cyan-400">3. Click Magic Link:</span> Click the 1-click link in Colab to auto-connect (or paste manually below).
                </li>
              </ol>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-1">
                <input
                  type="url"
                  value={colabUrl}
                  onChange={(e) => setColabUrl(e.target.value)}
                  placeholder="https://xxxx.trycloudflare.com"
                  className="sm:col-span-6 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <input
                  type="password"
                  value={sessionToken}
                  onChange={(e) => setSessionToken(e.target.value)}
                  placeholder="Access Token"
                  className="sm:col-span-3 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={connecting || !colabUrl.trim() || !sessionToken.trim()}
                  onClick={() => connectToColab(colabUrl, sessionToken)}
                  className="sm:col-span-3 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-white disabled:opacity-50 transition"
                >
                  <RefreshCw className={`w-4 h-4 ${connecting ? "animate-spin" : ""}`} />
                  {connecting ? "Connecting..." : "Connect GPU"}
                </button>
              </div>
            </>
          )}

          {health && setupExpanded && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Connected to <strong>{health.gpu}</strong> ({health.vram_gb} GB VRAM)</span>
            </div>
          )}

          {connectError && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-400" />
              <span>{connectError}</span>
            </div>
          )}
        </div>

        {/* Step 2: Pro Controls */}
        <div className="space-y-4">
          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
              AI Model
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  { id: "general", title: "General v3 (Fast)", desc: "Best for videos & quick photos" },
                  { id: "photo", title: "Real-ESRGAN x4plus", desc: "Max photorealistic texture" },
                  { id: "anime", title: "Anime 6B", desc: "Crisp anime, 2D art & cartoons" },
                ] as { id: ColabModel; title: string; desc: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={cModel === m.id}
                  disabled={cBusy}
                  onClick={() => setCModel(m.id)}
                  className={`rounded-xl px-3.5 py-2.5 text-left border transition ${
                    cModel === m.id
                      ? "border-cyan-400 bg-cyan-500/15 text-white"
                      : "border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
                  }`}
                >
                  <div className="text-xs font-bold">{m.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{m.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Scale:
              </span>
              <div className="inline-flex rounded-xl border border-slate-700 bg-slate-950 p-1">
                {([2, 3, 4] as ScaleOption[]).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    aria-pressed={cScale === sc}
                    disabled={cBusy}
                    onClick={() => setCScale(sc)}
                    className={`px-3.5 py-1 rounded-lg text-xs font-semibold transition ${
                      cScale === sc
                        ? "bg-cyan-400 text-slate-950"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {sc}x
                  </button>
                ))}
              </div>
            </div>

            {!cIsVideo ? (
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Output Format:
                </span>
                <div className="inline-flex rounded-xl border border-slate-700 bg-slate-950 p-1">
                  {(
                    [
                      { id: "auto", label: "Auto (Same)" },
                      { id: "jpg", label: "JPG (Fast)" },
                      { id: "webp", label: "WebP" },
                      { id: "png", label: "PNG" },
                    ] as { id: ImageFormat; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={cFormat === opt.id}
                      disabled={cBusy}
                      onClick={() => setCFormat(opt.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                        cFormat === opt.id
                          ? "bg-emerald-400 text-slate-950"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Video Quality:
                </span>
                <div className="inline-flex rounded-xl border border-slate-700 bg-slate-950 p-1">
                  <button
                    type="button"
                    aria-pressed={cVideoQuality === "balanced"}
                    disabled={cBusy}
                    onClick={() => setCVideoQuality("balanced")}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                      cVideoQuality === "balanced"
                        ? "bg-emerald-400 text-slate-950"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    Balanced (Fast)
                  </button>
                  <button
                    type="button"
                    aria-pressed={cVideoQuality === "max"}
                    disabled={cBusy}
                    onClick={() => setCVideoQuality("max")}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                      cVideoQuality === "max"
                        ? "bg-emerald-400 text-slate-950"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    Max Quality
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Drag-and-Drop Upload Zone */}
          <label
            onDragOver={(e) => {
              e.preventDefault();
              if (!cBusy) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleColabFile(e.dataTransfer.files?.[0] || null);
            }}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition ${
              cBusy ? "opacity-60 cursor-not-allowed border-slate-800 bg-slate-950/40" : "cursor-pointer"
            } ${
              isDragging
                ? "border-cyan-400 bg-cyan-500/10"
                : "border-slate-700 bg-slate-950/60 hover:border-cyan-400/70"
            }`}
          >
            <div className="flex items-center gap-2 text-cyan-400 mb-3">
              <ImageIcon className="w-7 h-7" />
              <Film className="w-7 h-7" />
            </div>
            <span className="text-sm font-medium text-white">
              {cFile ? cFile.name : "Drag & drop or click to upload Image or Video"}
            </span>
            <span className="mt-1 text-xs text-slate-400">
              {cDims
                ? `Input: ${cDims.w} x ${cDims.h}px  ->  Output (${cScale}x): ${cDims.w * cScale} x ${cDims.h * cScale}px`
                : "PNG, JPG, WebP images or MP4/MOV/WebM clips up to 60s"}
            </span>
            <input
              type="file"
              accept="image/*,video/*"
              disabled={cBusy}
              className="sr-only"
              onChange={(e) => handleColabFile(e.target.files?.[0] || null)}
            />
          </label>

          {cError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm text-rose-200">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-400" />
              <span>{cError}</span>
            </div>
          )}

          {cFile && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={cBusy || !health}
                onClick={runColabUpscale}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-40 transition"
              >
                <Sparkles className="w-4 h-4" />
                {cBusy
                  ? "Upscaling on T4 GPU..."
                  : !health
                    ? "Connect Colab GPU Above First"
                    : `Upscale ${cIsVideo ? "Video" : "Image"} (${cScale}x)`}
              </button>

              {cBusy && (
                <button
                  type="button"
                  onClick={cancelActiveJob}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition"
                >
                  <XCircle className="w-4 h-4" />
                  Cancel
                </button>
              )}

              {cResultUrl && (
                <a
                  href={cResultUrl}
                  download={cResultFilename}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-5 py-3 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/25 transition"
                >
                  <Download className="w-4 h-4" />
                  Download {cResultFilename.split(".").pop()?.toUpperCase()}
                </a>
              )}

              {cResultMeta && (
                <span className="text-xs font-medium text-slate-400">{cResultMeta}</span>
              )}
            </div>
          )}

          {(cBusy || cProgress > 0) && (
            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/80 p-4">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="text-slate-200">{cStatus}</span>
                <span className="text-cyan-400 font-bold">{cProgress}%</span>
              </div>
              <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-500"
                  style={{ width: `${cProgress}%` }}
                />
              </div>
            </div>
          )}

          {cResultUrl && cPreview && cSliderAfterUrl && !cIsVideo && (
            <BeforeAfterSlider
              beforeSrc={cPreview}
              afterSrc={cSliderAfterUrl}
              beforeLabel="Original"
              afterLabel={`Real-ESRGAN ${cScale}x`}
            />
          )}

          {cResultUrl && cIsVideo && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Upscaled Video Preview
              </p>
              <video
                src={cResultUrl}
                controls
                className="w-full max-h-[500px] rounded-xl border border-slate-700 bg-black"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
