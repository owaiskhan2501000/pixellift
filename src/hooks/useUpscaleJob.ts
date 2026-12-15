"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";
import { track } from "@/lib/analytics";
import {
  ColabError,
  cancelJob,
  downloadResult,
  fetchPreview,
  getStatus,
  sleep,
  uploadToColab,
  type Credentials,
  type JobStatus,
  type UploadFields,
} from "@/lib/colabClient";
import { makeSafePreviewUrl } from "@/lib/media";
import { clearJob, loadJob, saveJob } from "@/lib/session";
import { initialJobState, isBusyPhase, jobReducer, type ResultInfo } from "./jobReducer";

const POLL_MS = 900;
/** After this many consecutive failed polls the UI shows "reconnecting". */
const SHOW_RECONNECT_AFTER = 2;

function aspectOf(dims?: string | null): number | null {
  const m = /^(\d+)x(\d+)$/.exec(dims || "");
  return m ? Number(m[1]) / Number(m[2]) : null;
}

function revoke(url: string | null | undefined) {
  if (url && url.startsWith("blob:")) URL.revokeObjectURL(url);
}

export interface StartArgs {
  file: File;
  isVideo: boolean;
  scale: number;
  fields: UploadFields;
}

export function useUpscaleJob(creds: Credentials | null) {
  const [state, dispatch] = useReducer(jobReducer, initialJobState);
  const runIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const credsRef = useRef<Credentials | null>(creds);
  const resultRef = useRef<ResultInfo | null>(null);
  const resumeTriedRef = useRef(false);
  const loadJobStart = useRef<number | null>(null);
  const activeScaleRef = useRef<number>(4);
  credsRef.current = creds;

  const releaseResult = useCallback(() => {
    const r = resultRef.current;
    if (r) {
      revoke(r.url);
      revoke(r.previewUrl);
    }
    resultRef.current = null;
  }, []);

  /** Poll until the job ends. Survives tunnel hiccups: getStatus retries 20 times with backoff. */
  const follow = useCallback(
    async (runId: number, jobId: string, isVideo: boolean, scale: number, signal: AbortSignal) => {
      const c = credsRef.current;
      if (!c) return;
      try {
        for (;;) {
          if (signal.aborted) return;
          let st: JobStatus;
          try {
            st = await getStatus(c, jobId, {
              signal,
              retries: 20,
              onRetry: (n) => {
                if (n >= SHOW_RECONNECT_AFTER) dispatch({ type: "reconnecting", runId, value: true });
              },
            });
          } catch (e) {
            if (e instanceof ColabError && e.kind === "aborted") return;
            const err = e instanceof ColabError ? e : null;
            if (err?.kind === "auth") {
              clearJob();
              dispatch({ type: "fail", runId, error: err.message, resumable: false });
              track("upscale_error", { reason: "auth" });
            } else if (err?.kind === "notfound") {
              clearJob();
              dispatch({
                type: "fail",
                runId,
                error: "Your Colab GPU no longer knows this job. It probably restarted or the session ended. Run Step 2 again and re-upload the file.",
                resumable: false,
              });
              track("session_lost", { reason: "job_gone", source: "poll" });
            } else {
              dispatch({
                type: "fail",
                runId,
                error: "Lost connection to your Colab GPU for too long. If Colab is still running, the job may still finish. Try again to reconnect.",
                resumable: true,
              });
              track("session_lost", { reason: err?.kind ?? "network", source: "poll" });
            }
            return;
          }
          dispatch({
            type: "status",
            runId,
            jobId,
            progress: st.progress ?? 0,
            message: st.message || "Processing on Colab GPU...",
            etaSeconds: st.eta_seconds ?? null,
          });

          if (st.status === "completed") {
            dispatch({
              type: "downloading",
              runId,
              message: `Downloading upscaled file${st.output_size_mb ? ` (${st.output_size_mb} MB)` : ""} from Colab...`,
            });
            let blob: Blob;
            try {
              blob = await downloadResult(c, jobId, { signal });
            } catch (e) {
              if (e instanceof ColabError && e.kind === "aborted") return;
              dispatch({
                type: "fail",
                runId,
                error: "Could not download the finished file. Your result is still on Colab for a few minutes, so try again.",
                resumable: true,
              });
              track("upscale_error", { reason: "download" });
              return;
            }
            if (signal.aborted) return;

            let previewUrl: string | null = null;
            if (!isVideo) {
              const small = await fetchPreview(c, jobId, { signal });
              previewUrl = small ? URL.createObjectURL(small) : await makeSafePreviewUrl(blob);
            }
            if (signal.aborted || runId !== runIdRef.current) {
              revoke(previewUrl);
              return;
            }
            releaseResult();
            const result: ResultInfo = {
              url: URL.createObjectURL(blob),
              filename: st.output_filename || (isVideo ? "upscaled_pixellift.mp4" : "upscaled_pixellift.jpg"),
              meta: st.output_dims && st.output_size_mb ? `${st.output_dims}  |  ${st.output_size_mb} MB` : null,
              note: st.note || null,
              previewUrl,
              isVideo,
              aspect: aspectOf(st.output_dims),
            };
            resultRef.current = result;
            clearJob();
            dispatch({ type: "done", runId, result, message: st.message || "Done! Ready to download." });
            track("upscale_done", {
              media: isVideo ? "video" : "image",
              scale,
              seconds: Math.round((Date.now() - (loadJobStart.current ?? Date.now())) / 1000),
            });
            return;
          }

          if (st.status === "error") {
            clearJob();
            dispatch({ type: "fail", runId, error: st.error || "Upscaling failed on Colab.", resumable: false });
            track("upscale_error", { reason: "server", media: isVideo ? "video" : "image" });
            return;
          }
          if (st.status === "cancelled") {
            clearJob();
            dispatch({ type: "cancelled", runId });
            return;
          }
          await sleep(POLL_MS, signal);
        }
      } catch (e) {
        if (signal.aborted) return;
        dispatch({ type: "fail", runId, error: "Could not prepare the result. Reconnect to your job to try again.", resumable: true });
        track("upscale_error", { reason: "result" });
      }
    },
    [releaseResult]
  );

  const start = useCallback(
    async ({ file, isVideo, scale, fields }: StartArgs) => {
      const c = credsRef.current;
      if (!c) return;
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const runId = ++runIdRef.current;
      releaseResult();
      loadJobStart.current = Date.now();
      activeScaleRef.current = scale;
      dispatch({ type: "start", runId, isVideo, message: "Uploading to your Colab GPU... 0%" });
      track("upscale_start", { media: isVideo ? "video" : "image", scale, model: fields.model });

      try {
        const { job_id } = await uploadToColab(c, file, fields, {
          signal: ctrl.signal,
          onProgress: (pct) => dispatch({ type: "upload", runId, pct }),
        });
        if (ctrl.signal.aborted) {
          void cancelJob(c, job_id);
          return;
        }
        dispatch({ type: "created", runId, jobId: job_id });
        saveJob({ jobId: job_id, url: c.base, isVideo, scale, startedAt: Date.now() });
        await follow(runId, job_id, isVideo, scale, ctrl.signal);
      } catch (e) {
        if (e instanceof ColabError && e.kind === "aborted") return;
        const msg = e instanceof Error ? e.message : "Upload failed.";
        dispatch({ type: "fail", runId, error: msg, resumable: false });
        track("upscale_error", { reason: e instanceof ColabError ? e.kind : "upload" });
      }
    },
    [follow, releaseResult]
  );

  /** Re-attach to a job that Colab is still running (page reload, tunnel hiccup, other tab). */
  const resume = useCallback(
    async (jobId: string, isVideo: boolean, scale: number) => {
      const c = credsRef.current;
      if (!c) return;
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const runId = ++runIdRef.current;
      releaseResult();
      loadJobStart.current = Date.now();
      activeScaleRef.current = scale;
      dispatch({ type: "start", runId, isVideo, jobId, message: "Reconnecting to your running job..." });
      await follow(runId, jobId, isVideo, scale, ctrl.signal);
    },
    [follow, releaseResult]
  );

  const retryPolling = useCallback(() => {
    const id = state.jobId;
    if (id) void resume(id, state.isVideo, activeScaleRef.current);
  }, [resume, state.jobId, state.isVideo]);

  const cancel = useCallback(async () => {
    const jobId = state.jobId;
    const runId = runIdRef.current;
    abortRef.current?.abort(); // also aborts an upload in flight
    clearJob();
    dispatch({ type: "cancelled", runId });
    const c = credsRef.current;
    if (c && jobId) await cancelJob(c, jobId);
  }, [state.jobId]);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    releaseResult();
    clearJob();
    dispatch({ type: "reset", runId: ++runIdRef.current });
  }, [releaseResult]);

  /** After the user picks a new file: drop the old result but leave a running job alone. */
  const clearResult = useCallback(() => {
    if (isBusyPhase(state.phase)) return;
    reset();
  }, [reset, state.phase]);

  // Resume a stored job once the connection is back.
  useEffect(() => {
    if (!creds || resumeTriedRef.current) return;
    const stored = loadJob();
    resumeTriedRef.current = true;
    if (!stored || stored.url !== creds.base) {
      if (stored) clearJob();
      return;
    }
    if (Date.now() - stored.startedAt > 3 * 60 * 60 * 1000) {
      clearJob();
      return;
    }
    void resume(stored.jobId, stored.isVideo, stored.scale);
  }, [creds, resume]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      const r = resultRef.current;
      if (r) {
        revoke(r.url);
        revoke(r.previewUrl);
      }
    },
    []
  );

  return { state, start, resume, retryPolling, cancel, reset, clearResult, busy: isBusyPhase(state.phase) };
}

export type UpscaleJob = ReturnType<typeof useUpscaleJob>;
