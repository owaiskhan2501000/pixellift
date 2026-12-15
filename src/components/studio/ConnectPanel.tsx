"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, ChevronDown, ChevronUp, Cloud, ExternalLink, Loader2, RefreshCw, WifiOff } from "lucide-react";
import type { ColabConnection } from "@/hooks/useColabConnection";
import { formatDuration } from "@/lib/media";
import { KitUpsell } from "./KitUpsell";

const WAIT_STEPS = [
  { t: 0, label: "Colab is opening in a new tab" },
  { t: 20, label: "Run all: installing and downloading the models (about 45 s)" },
  { t: 75, label: "Step 2 starts the server and opens the tunnel" },
  { t: 100, label: "Click the 1-click link printed at the bottom of Colab" },
];

function WaitingPanel({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const elapsed = Math.max(0, Math.floor((now - since) / 1000));
  const current = WAIT_STEPS.filter((s) => elapsed >= s.t).length - 1;

  return (
    <div role="status" aria-live="polite" className="rounded-lg border border-cyan-500/30 bg-cyan-500/5 p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          Waiting for your Colab GPU
        </p>
        <span className="font-mono text-xs text-cyan-300 tabular-nums">{formatDuration(elapsed)}</span>
      </div>
      <ol className="space-y-1.5 text-xs">
        {WAIT_STEPS.map((s, i) => (
          <li key={s.label} className={`flex items-start gap-2 ${i <= current ? "text-slate-200" : "text-slate-400"}`}>
            <span aria-hidden="true" className={`mt-0.5 inline-block w-3.5 text-center ${i < current ? "text-emerald-400" : i === current ? "text-cyan-300" : ""}`}>
              {i < current ? "✓" : i === current ? "●" : "○"}
            </span>
            {s.label}
          </li>
        ))}
      </ol>
      {elapsed > 150 && (
        <p className="text-xs text-amber-200">
          Taking a while? Check that the runtime type is T4 GPU (Runtime &gt; Change runtime type), then Run all again. Step 1 stops with a message if no GPU is enabled.
        </p>
      )}
      <p className="text-[11px] text-slate-400">This page connects by itself when you click the 1-click link in Colab.</p>
    </div>
  );
}

export function ConnectPanel({ conn }: { conn: ColabConnection }) {
  const [expanded, setExpanded] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const [reservedHeight, setReservedHeight] = useState<number>();
  // Preserve the space actually used by setup/waiting at this viewport when connecting.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const observer = new ResizeObserver(([entry]) => {
      const height = Math.round(entry.target.getBoundingClientRect().height);
      setReservedHeight((old) => Math.max(old ?? 0, height));
    });
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);
  const { status, health } = conn;
  const connected = status === "connected";
  const lost = status === "lost";
  const connecting = status === "connecting";
  const showSetup = !connected || expanded;

  const heading = connected
    ? `Connected: ${health?.gpu} (${health?.vram_gb} GB VRAM)`
    : lost
      ? "GPU disconnected"
      : connecting
        ? "Connecting to your Colab GPU..."
        : "Step 1: Connect Your Free Google Colab T4 GPU";
  const sub = connected
    ? "Private token verified. Ready for 4K images and clips up to 60 s."
    : lost
      ? "Re-run Step 2 in Colab and click the new link. Your file stays here."
      : connecting
        ? "The tunnel can take a few seconds to wake up. Retrying automatically."
        : "Open the notebook, Run all, then click the 1-click link printed at the bottom.";

  return (
    <section ref={panelRef} style={{ minHeight: reservedHeight }} aria-labelledby="connect-heading" className="rounded-xl border border-cyan-500/30 bg-slate-950/80 p-5 space-y-4 min-h-[15rem]">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className={`mt-0.5 rounded-xl p-2 shrink-0 text-slate-950 ${lost ? "bg-amber-300" : "bg-cyan-400"}`}>
            {lost ? <WifiOff className="w-5 h-5" aria-hidden="true" /> : <Cloud className="w-5 h-5" aria-hidden="true" />}
          </div>
          <div>
            <h2 id="connect-heading" className="text-base font-semibold text-white">
              {heading}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{sub}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!connected && (
            <a
              href={conn.colabUrl}
              target="_blank"
              rel="noreferrer"
              onClick={conn.noteColabOpened}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-300 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200"
            >
              Open in Google Colab
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
          {lost && (
            <button
              type="button"
              onClick={() => void conn.retry()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-slate-200 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry now
            </button>
          )}
          {connected && (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              {expanded ? "Hide setup" : "Change GPU"}
              {expanded ? <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" /> : <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />}
            </button>
          )}
        </div>
      </div>

      {conn.pending && (
        <div role="alertdialog" aria-labelledby="pending-title" className="rounded-lg border border-amber-400/40 bg-amber-400/10 p-4 space-y-3">
          <p id="pending-title" className="text-sm font-semibold text-amber-100">
            Connect to <span className="font-mono">{conn.pending.host}</span>?
          </p>
          <p className="text-xs text-amber-100/80 leading-relaxed">
            You opened a PixelLift link, but this browser did not start from &quot;Open in Google Colab&quot; recently. Only connect if the link was printed by
            <em> your own</em> Colab notebook: your files would be uploaded to that server.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={conn.confirmPending}
              className="rounded-lg bg-amber-300 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-100"
            >
              Yes, it is my Colab
            </button>
            <button
              type="button"
              onClick={conn.dismissPending}
              className="rounded-lg border border-slate-600 px-4 py-2 text-xs font-semibold text-slate-200 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              No, ignore it
            </button>
          </div>
        </div>
      )}

      {!connected && !connecting && !conn.pending && conn.waitingSince && !lost && <WaitingPanel since={conn.waitingSince} />}

      {showSetup && !conn.pending && (
        <>
          <ol className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-300">
            <li className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
              <span className="font-bold text-cyan-400">1. Enable T4 GPU:</span> In Colab, check{" "}
              <code className="text-slate-100">Runtime &gt; Change runtime type &gt; T4 GPU</code>.
            </li>
            <li className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
              <span className="font-bold text-cyan-400">2. Run All Cells:</span> Click <code className="text-slate-100">Runtime &gt; Run all</code> and wait about 45 seconds.
            </li>
            <li className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
              <span className="font-bold text-cyan-400">3. Click Magic Link:</span> Click the 1-click link in Colab to auto-connect (or paste manually below).
            </li>
          </ol>

          <form
            className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-1"
            onSubmit={(e) => {
              e.preventDefault();
              void conn.connectManual();
            }}
          >
            <div className="sm:col-span-6">
              <label htmlFor="colab-url" className="sr-only">
                Colab tunnel URL
              </label>
              <input
                id="colab-url"
                type="url"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                value={conn.url}
                onChange={(e) => conn.setUrl(e.target.value)}
                placeholder="https://xxxx.trycloudflare.com"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 focus:border-cyan-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/50"
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="colab-token" className="sr-only">
                Access token
              </label>
              <input
                id="colab-token"
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={conn.token}
                onChange={(e) => conn.setToken(e.target.value)}
                placeholder="Access Token"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 focus:border-cyan-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/50"
              />
            </div>
            <button
              type="submit"
              disabled={connecting || !conn.url.trim() || !conn.token.trim()}
              className="sm:col-span-3 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-white disabled:opacity-50 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            >
              <RefreshCw className={`w-4 h-4 ${connecting ? "animate-spin" : ""}`} aria-hidden="true" />
              {connecting ? "Connecting..." : "Connect GPU"}
            </button>
          </form>
        </>
      )}

      {connected && (
        <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-300">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            Live connection to <strong>{health?.gpu}</strong>
          </span>
          {health?.busy && <span className="text-emerald-200/80">GPU busy with a job</span>}
          <button type="button" onClick={conn.disconnect} className="ml-auto text-emerald-200/80 underline underline-offset-2 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 rounded">
            Disconnect
          </button>
        </div>
      )}

      {lost && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3.5 py-2.5 text-xs text-amber-100">
          <WifiOff className="w-4 h-4 mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />
          <span>
            GPU disconnected, re-run Step 2. Colab free sessions end after idle time or about 12 hours. Checking again every 10 seconds, so this reconnects by itself if it was just a hiccup.
          </span>
        </div>
      )}

      {conn.error && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-400" aria-hidden="true" />
          <span>{conn.error}</span>
        </div>
      )}

      {(lost || conn.noGpu) && <KitUpsell trigger="session_lost" />}
    </section>
  );
}
