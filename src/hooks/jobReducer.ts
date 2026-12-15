/** Pure state machine for one upscale job. Late events from an old run are ignored. */

export type Phase = "idle" | "uploading" | "running" | "downloading" | "done" | "error" | "cancelled";

export interface ResultInfo {
  url: string;
  filename: string;
  meta: string | null;
  note: string | null;
  previewUrl: string | null;
  isVideo: boolean;
  /** width / height of the output, from the server's output_dims. */
  aspect: number | null;
}

export interface JobState {
  runId: number;
  phase: Phase;
  jobId: string | null;
  progress: number;
  message: string;
  etaSeconds: number | null;
  reconnecting: boolean;
  error: string | null;
  /** True when the job may still be alive on Colab and polling can be retried. */
  resumable: boolean;
  result: ResultInfo | null;
  isVideo: boolean;
  startedAt: number | null;
}

export const initialJobState: JobState = {
  runId: 0,
  phase: "idle",
  jobId: null,
  progress: 0,
  message: "",
  etaSeconds: null,
  reconnecting: false,
  error: null,
  resumable: false,
  result: null,
  isVideo: false,
  startedAt: null,
};

export type JobAction =
  | { type: "start"; runId: number; isVideo: boolean; message: string; jobId?: string | null }
  | { type: "upload"; runId: number; pct: number }
  | { type: "created"; runId: number; jobId: string }
  | { type: "status"; runId: number; jobId: string; progress: number; message: string; etaSeconds: number | null }
  | { type: "reconnecting"; runId: number; value: boolean }
  | { type: "downloading"; runId: number; message: string }
  | { type: "done"; runId: number; result: ResultInfo; message: string }
  | { type: "fail"; runId: number; error: string; resumable: boolean }
  | { type: "cancelled"; runId: number }
  | { type: "reset"; runId: number };

const TERMINAL: Phase[] = ["done", "error", "cancelled"];

export function jobReducer(state: JobState, action: JobAction): JobState {
  if (action.type === "start") {
    if (action.runId <= state.runId) return state;
    return {
      ...initialJobState,
      runId: action.runId,
      phase: action.jobId ? "running" : "uploading",
      jobId: action.jobId ?? null,
      progress: action.jobId ? 10 : 1,
      message: action.message,
      isVideo: action.isVideo,
      startedAt: Date.now(),
    };
  }
  if (action.type === "reset") {
    if (action.runId < state.runId) return state;
    return { ...initialJobState, runId: Math.max(state.runId, action.runId) };
  }
  if (action.runId !== state.runId) return state; // stale run
  if ("jobId" in action && state.jobId && action.jobId !== state.jobId) return state; // stale job
  const finished = TERMINAL.includes(state.phase);
  if (finished) return state;

  switch (action.type) {
    case "upload":
      if (finished) return state;
      return {
        ...state,
        phase: "uploading",
        progress: Math.max(state.progress, Math.min(10, Math.round(action.pct * 0.1))),
        message: `Uploading to your Colab GPU... ${action.pct}%`,
      };
    case "created":
      if (finished) return state;
      return { ...state, jobId: action.jobId, phase: "running", progress: 10, message: "Queued on Colab GPU..." };
    case "status":
      if (finished) return state;
      return {
        ...state,
        phase: "running",
        jobId: action.jobId,
        progress: Math.max(state.progress, Math.min(99, Math.round(action.progress))),
        message: action.message,
        etaSeconds: action.etaSeconds,
        reconnecting: false,
      };
    case "reconnecting":
      if (finished) return state;
      return { ...state, reconnecting: action.value };
    case "downloading":
      if (finished) return state;
      return { ...state, phase: "downloading", progress: 99, message: action.message, etaSeconds: null, reconnecting: false };
    case "done":
      return {
        ...state,
        phase: "done",
        progress: 100,
        message: action.message,
        result: action.result,
        etaSeconds: null,
        reconnecting: false,
        error: null,
        resumable: false,
      };
    case "fail":
      return { ...state, phase: "error", error: action.error, resumable: action.resumable, etaSeconds: null, reconnecting: false };
    case "cancelled":
      return { ...state, phase: "cancelled", message: "Cancelled.", etaSeconds: null, reconnecting: false, resumable: false };
    default:
      return state;
  }
}

export const isBusyPhase = (p: Phase) => p === "uploading" || p === "running" || p === "downloading";
