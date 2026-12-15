/**
 * Everything that talks to the user's Colab server lives here, so the UI code
 * never builds URLs, headers or retry loops by hand.
 */

export type ColabModel = "general" | "photo" | "anime";
export type ImageFormat = "auto" | "jpg" | "webp" | "png";
export type VideoQuality = "balanced" | "max";
export type ScaleOption = 2 | 3 | 4;

export interface HealthInfo {
  status: string;
  gpu: string;
  vram_gb: number;
  models: string[];
  version?: string;
  busy?: boolean;
}

export type JobStatusName = "uploading" | "queued" | "processing" | "completed" | "error" | "cancelled";

export interface JobStatus {
  job_id: string;
  status: JobStatusName;
  progress: number;
  message: string;
  media_type?: "image" | "video";
  output_filename?: string | null;
  output_mime?: string | null;
  output_size_mb?: number | null;
  output_dims?: string | null;
  error?: string | null;
  eta_seconds?: number | null;
  note?: string | null;
}

export interface Credentials {
  base: string;
  token: string;
}

/** Only Cloudflare quick tunnels are ever contacted. */
export const TUNNEL_URL_RE = /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$(?![\s\S])/i;
const TOKEN_RE = /^[A-Za-z0-9_-]{8,128}$/;

export function normalizeTunnelUrl(raw: string): string | null {
  return TUNNEL_URL_RE.test(raw || "") ? raw.toLowerCase() : null;
}

export function isPlausibleToken(raw: string): boolean {
  return TOKEN_RE.test((raw || "").trim());
}

export function tunnelHost(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export type ColabErrorKind = "auth" | "notfound" | "client" | "network" | "server" | "aborted";

export class ColabError extends Error {
  readonly kind: ColabErrorKind;
  readonly status?: number;
  constructor(message: string, kind: ColabErrorKind, status?: number) {
    super(message);
    this.name = "ColabError";
    this.kind = kind;
    this.status = status;
  }
  /** Fatal errors are never retried: the session is gone or the request itself is wrong. */
  get fatal(): boolean {
    return this.kind !== "network" && this.kind !== "server";
  }
}

export function errorFromStatus(status: number, detail?: string): ColabError {
  if (status === 401) {
    return new ColabError("Invalid or expired access token. Use the fresh 1-click link from Colab.", "auth", status);
  }
  if (status === 404) {
    return new ColabError(detail || "Not found on your Colab GPU (it may have restarted).", "notfound", status);
  }
  if (status === 408 || status === 429 || status >= 500) {
    return new ColabError(`Colab server answered ${status}.`, "server", status);
  }
  return new ColabError(detail || `Request rejected (${status}).`, "client", status);
}

function abortError() {
  return new ColabError("Cancelled.", "aborted");
}

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export function backoffDelay(attempt: number, baseMs = 500, maxMs = 8000): number {
  return Math.min(maxMs, baseMs * 2 ** attempt);
}

export interface RetryOptions {
  /** How many times to retry after the first attempt. */
  retries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  /** Per-request timeout. */
  timeoutMs?: number;
  signal?: AbortSignal;
  onRetry?: (attempt: number, err: ColabError) => void;
}

async function readDetail(res: Response): Promise<string | undefined> {
  try {
    const data = await res.clone().json();
    return typeof data?.detail === "string" ? data.detail : undefined;
  } catch {
    return undefined;
  }
}

async function fetchOnce(url: string, init: RequestInit, timeoutMs: number, outer?: AbortSignal): Promise<Response> {
  const ctrl = new AbortController();
  const onOuterAbort = () => ctrl.abort();
  if (outer?.aborted) throw abortError();
  outer?.addEventListener("abort", onOuterAbort, { once: true });
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } catch {
    if (outer?.aborted) throw abortError();
    throw new ColabError("Network error talking to your Colab GPU.", "network");
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener("abort", onOuterAbort);
  }
}

/**
 * fetch with auth header, per-request timeout, exponential backoff (capped at 8 s)
 * and fail-fast on 401/404/other 4xx.
 */
export async function colabRequest(
  creds: Credentials,
  path: string,
  init: RequestInit = {},
  opts: RetryOptions = {}
): Promise<Response> {
  const { retries = 20, baseDelayMs = 500, maxDelayMs = 8000, timeoutMs = 25000, signal, onRetry } = opts;
  const headers = { ...(init.headers as Record<string, string> | undefined), "X-Token": creds.token };
  let last: ColabError | null = null;

  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetchOnce(`${creds.base}${path}`, { ...init, headers }, timeoutMs, signal);
      if (res.ok) return res;
      const err = errorFromStatus(res.status, await readDetail(res));
      if (err.fatal) throw err;
      last = err;
    } catch (e) {
      if (!(e instanceof ColabError)) throw e;
      if (e.fatal) throw e;
      last = e;
    }
    if (attempt >= retries) throw last ?? new ColabError("Lost connection to Colab.", "network");
    onRetry?.(attempt + 1, last);
    await sleep(backoffDelay(attempt, baseDelayMs, maxDelayMs), signal);
  }
}

export async function getHealth(creds: Credentials, opts: RetryOptions = {}): Promise<HealthInfo> {
  const res = await colabRequest(creds, "/health", { method: "GET" }, { retries: 6, timeoutMs: 12000, ...opts });
  let data: HealthInfo;
  try {
    data = await res.json();
  } catch {
    throw new ColabError("Unexpected response from the server behind that link.", "client");
  }
  if (!data || data.status !== "ok") {
    throw new ColabError("Unexpected response from the server behind that link.", "client");
  }
  return data;
}

export async function getStatus(creds: Credentials, jobId: string, opts: RetryOptions = {}): Promise<JobStatus> {
  const res = await colabRequest(creds, `/status/${encodeURIComponent(jobId)}`, {}, { retries: 20, ...opts });
  return (await res.json()) as JobStatus;
}

export async function downloadResult(creds: Credentials, jobId: string, opts: RetryOptions = {}): Promise<Blob> {
  const res = await colabRequest(
    creds,
    `/download/${encodeURIComponent(jobId)}`,
    {},
    { retries: 8, timeoutMs: 15 * 60 * 1000, ...opts }
  );
  return res.blob();
}

/** Small (<= 2200 px) copy of an image result. Returns null on older notebooks that lack /preview. */
export async function fetchPreview(creds: Credentials, jobId: string, opts: RetryOptions = {}): Promise<Blob | null> {
  try {
    const res = await colabRequest(creds, `/preview/${encodeURIComponent(jobId)}`, {}, { retries: 3, timeoutMs: 60000, ...opts });
    return await res.blob();
  } catch (e) {
    if (e instanceof ColabError && e.kind === "aborted") throw e;
    return null;
  }
}

export async function cancelJob(creds: Credentials, jobId: string): Promise<void> {
  try {
    await colabRequest(creds, `/cancel/${encodeURIComponent(jobId)}`, { method: "POST" }, { retries: 2, timeoutMs: 8000 });
  } catch {
    // best effort
  }
}

export interface UploadFields {
  model: ColabModel;
  scale: number;
  output_format: ImageFormat;
  video_quality: VideoQuality;
}

/** XMLHttpRequest so we get real upload progress, and it can be aborted. */
export function uploadToColab(
  creds: Credentials,
  file: File,
  fields: UploadFields,
  hooks: { onProgress?: (pct: number) => void; signal?: AbortSignal } = {}
): Promise<{ job_id: string; media_type: "image" | "video" }> {
  return new Promise((resolve, reject) => {
    const { signal, onProgress } = hooks;
    if (signal?.aborted) return reject(abortError());
    const fd = new FormData();
    fd.append("file", file);
    (Object.keys(fields) as (keyof UploadFields)[]).forEach((k) => fd.append(k, String(fields[k])));

    const xhr = new XMLHttpRequest();
    const onAbort = () => xhr.abort();
    signal?.addEventListener("abort", onAbort, { once: true });
    const done = () => signal?.removeEventListener("abort", onAbort);

    xhr.open("POST", `${creds.base}/upscale`);
    xhr.setRequestHeader("X-Token", creds.token);
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) onProgress?.(Math.round((ev.loaded / ev.total) * 100));
    };
    xhr.onload = () => {
      done();
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const parsed = JSON.parse(xhr.responseText);
          if (!parsed.job_id) throw new Error("no job id");
          resolve(parsed);
        } catch {
          reject(new ColabError("Invalid response from Colab.", "client"));
        }
        return;
      }
      let detail: string | undefined;
      try {
        detail = JSON.parse(xhr.responseText)?.detail;
      } catch {
        // not json
      }
      const err = errorFromStatus(xhr.status, typeof detail === "string" ? detail : undefined);
      reject(
        xhr.status >= 500
          ? new ColabError(`Upload failed (${xhr.status}). Check that Colab is still running.`, "server", xhr.status)
          : err
      );
    };
    xhr.onerror = () => {
      done();
      reject(new ColabError("Network error uploading to your Colab GPU. Is Step 2 still running?", "network"));
    };
    xhr.onabort = () => {
      done();
      reject(abortError());
    };
    xhr.send(fd);
  });
}
