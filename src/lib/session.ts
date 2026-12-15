/**
 * Browser storage helpers.
 *  - sessionStorage: tunnel URL + token + running job (per tab, gone when the tab closes)
 *  - localStorage:   ONLY a timestamp saying "this browser clicked Open in Google Colab"
 */

const K_CONN = "pixellift_conn";
const K_JOB = "pixellift_job";
const K_DOWNLOADS = "pixellift_downloads";
const K_OPENED = "pixellift_colab_opened_at";

/** How long after "Open in Google Colab" a magic link may auto-connect. */
export const COLAB_OPEN_WINDOW_MS = 3 * 60 * 60 * 1000;

export interface StoredConn {
  url: string;
  token: string;
}

export interface StoredJob {
  jobId: string;
  url: string;
  isVideo: boolean;
  scale: number;
  startedAt: number;
}

function ss(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function ls(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readJson<T>(store: Storage | null, key: string): T | null {
  try {
    const raw = store?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(store: Storage | null, key: string, value: unknown) {
  try {
    store?.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked
  }
}

export function loadConn(): StoredConn | null {
  const c = readJson<StoredConn>(ss(), K_CONN);
  return c && typeof c.url === "string" && typeof c.token === "string" ? c : null;
}
export function saveConn(c: StoredConn) {
  writeJson(ss(), K_CONN, c);
}
export function clearConn() {
  try {
    ss()?.removeItem(K_CONN);
  } catch {
    // ignore
  }
}

export function loadJob(): StoredJob | null {
  const j = readJson<StoredJob>(ss(), K_JOB);
  return j && typeof j.jobId === "string" ? j : null;
}
export function saveJob(j: StoredJob) {
  writeJson(ss(), K_JOB, j);
}
export function clearJob() {
  try {
    ss()?.removeItem(K_JOB);
  } catch {
    // ignore
  }
}

export function getDownloadCount(): number {
  return readJson<number>(ss(), K_DOWNLOADS) ?? 0;
}
export function bumpDownloadCount(): number {
  const n = getDownloadCount() + 1;
  writeJson(ss(), K_DOWNLOADS, n);
  return n;
}

export function markColabOpened(now = Date.now()) {
  writeJson(ls(), K_OPENED, now);
}
export function getColabOpenedAt(): number | null {
  const t = readJson<number>(ls(), K_OPENED);
  return typeof t === "number" ? t : null;
}
export function recentlyOpenedColab(now = Date.now()): boolean {
  const t = getColabOpenedAt();
  return t !== null && now - t >= 0 && now - t <= COLAB_OPEN_WINDOW_MS;
}

/** Older versions stored the token in localStorage. Remove it. */
export function purgeLegacyStorage() {
  try {
    ls()?.removeItem("pixellift_colab_url");
    ls()?.removeItem("pixellift_colab_token");
  } catch {
    // ignore
  }
}
