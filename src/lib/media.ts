import type { ScaleOption } from "./colabClient";

export const IMAGE_EXTS = ["png", "jpg", "jpeg", "webp", "bmp", "tif", "tiff"] as const;
export const VIDEO_EXTS = ["mp4", "mov", "webm", "mkv", "m4v", "avi"] as const;
export const ACCEPT_ATTR = [...IMAGE_EXTS, ...VIDEO_EXTS].map((e) => `.${e}`).join(",");

export const MAX_VIDEO_SECONDS = 60;
/** Same slack as the notebook: containers often report 60.04 s for a "60 s" clip. */
export const VIDEO_BLOCK_SECONDS = MAX_VIDEO_SECONDS + 1;
export const MAX_IMAGE_OUT_PIXELS = 80_000_000;
export const MAX_VIDEO_OUT_PIXELS = 3840 * 2160;

export type MediaKind = "image" | "video";

function ext(name: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(name);
  return m ? m[1].toLowerCase() : "";
}

/** Extension allowlist (matches the server). Returns null for anything else, e.g. HEIC, GIF, PDF. */
export function classifyFile(file: File): MediaKind | null {
  const e = ext(file.name);
  if ((IMAGE_EXTS as readonly string[]).includes(e)) return "image";
  if ((VIDEO_EXTS as readonly string[]).includes(e)) return "video";
  return null;
}

export function unsupportedMessage(file: File): string {
  const e = ext(file.name);
  const hint = e === "heic" || e === "heif" ? " HEIC photos need converting to JPG first." : "";
  return `"${file.name}" is not supported${e ? ` (.${e})` : ""}.${hint} Use PNG, JPG, WebP, BMP, TIFF or MP4, MOV, WebM, MKV, M4V, AVI.`;
}

/** Largest allowed scale (4, 3 or 2) that stays under the pixel budget, or 0 if even 2x is too big. */
export function maxScaleFor(w: number, h: number, maxPixels: number): 0 | 2 | 3 | 4 {
  for (const s of [4, 3, 2] as const) {
    if (w * s * (h * s) <= maxPixels) return s;
  }
  return 0;
}

export function clampScale(want: ScaleOption, max: number): ScaleOption {
  if (max >= 2 && want > max) return max as ScaleOption;
  return want;
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
}

export function megapixels(w: number, h: number): string {
  return ((w * h) / 1_000_000).toFixed(1);
}

export interface MediaMeta {
  width: number;
  height: number;
  duration?: number;
}

export function readImageMeta(url: string): Promise<MediaMeta | null> {
  return new Promise((resolve) => {
    const img = new Image();
    const finish = (meta: MediaMeta | null) => {
      clearTimeout(timer);
      img.onload = img.onerror = null;
      img.src = "";
      resolve(meta);
    };
    const timer = setTimeout(() => finish(null), 15000);
    img.onload = () => finish({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => finish(null);
    img.src = url;
  });
}

export function readVideoMeta(url: string): Promise<MediaMeta | null> {
  return new Promise((resolve) => {
    const vid = document.createElement("video");
    vid.preload = "metadata";
    vid.muted = true;
    const finish = (meta: MediaMeta | null) => {
      clearTimeout(timer);
      vid.onloadedmetadata = vid.onerror = null;
      vid.removeAttribute("src");
      vid.load();
      resolve(meta);
    };
    const timer = setTimeout(() => finish(null), 15000);
    vid.onloadedmetadata = () => finish({
      width: vid.videoWidth, height: vid.videoHeight,
      duration: Number.isFinite(vid.duration) ? vid.duration : undefined,
    });
    vid.onerror = () => finish(null);
    vid.src = url;
  });
}

/** Fallback when the server has no /preview endpoint (older notebook): shrink in the browser. */
export async function makeSafePreviewUrl(blob: Blob, maxSide = 2200): Promise<string> {
  const rawUrl = URL.createObjectURL(blob);
  try {
    const meta = await readImageMeta(rawUrl);
    if (!meta || Math.max(meta.width, meta.height) <= maxSide) return rawUrl;
    const ratio = maxSide / Math.max(meta.width, meta.height);
    const img = new Image();
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error("decode"));
      img.src = rawUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(meta.width * ratio);
    canvas.height = Math.round(meta.height * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) return rawUrl;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(rawUrl);
    return await new Promise<string>((res) =>
      canvas.toBlob((b) => res(b ? URL.createObjectURL(b) : canvas.toDataURL("image/jpeg", 0.92)), "image/jpeg", 0.92)
    );
  } catch {
    return rawUrl;
  }
}
