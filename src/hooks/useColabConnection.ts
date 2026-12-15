"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SITE_CONFIG } from "@/lib/monetization";
import { track } from "@/lib/analytics";
import {
  ColabError,
  getHealth,
  isPlausibleToken,
  normalizeTunnelUrl,
  tunnelHost,
  type Credentials,
  type HealthInfo,
} from "@/lib/colabClient";
import {
  clearConn,
  getColabOpenedAt,
  loadConn,
  markColabOpened,
  purgeLegacyStorage,
  recentlyOpenedColab,
  saveConn,
} from "@/lib/session";

export type ConnStatus = "idle" | "connecting" | "connected" | "lost";
export type ConnectSource = "magic_link" | "magic_link_confirmed" | "manual" | "saved" | "other_tab" | "retry";

export interface PendingLink {
  url: string;
  token: string;
  host: string;
}

const HEARTBEAT_MS = 30_000;
const LOST_RETRY_MS = 10_000;
const WAITING_WINDOW_MS = 30 * 60 * 1000;
const CHANNEL = "pixellift-connection";

export function useColabConnection() {
  const [url, setUrl] = useState("");
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<ConnStatus>("idle");
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noGpu, setNoGpu] = useState(false);
  const [pending, setPending] = useState<PendingLink | null>(null);
  const [waitingSince, setWaitingSince] = useState<number | null>(null);
  const [creds, setCreds] = useState<Credentials | null>(null);

  const statusRef = useRef<ConnStatus>("idle");
  const seqRef = useRef(0);
  const channelRef = useRef<BroadcastChannel | null>(null);
  statusRef.current = status;

  const fail = useCallback((message: string, reason: string, source: ConnectSource) => {
    setError(message);
    track("connect_fail", { reason, source });
  }, []);

  const connect = useCallback(
    async (rawUrl: string, rawToken: string, source: ConnectSource): Promise<boolean> => {
      const base = normalizeTunnelUrl(rawUrl);
      const tok = rawToken.trim();
      if (!base) {
        fail(
          "Only Cloudflare quick tunnel links are accepted: https://xxxx.trycloudflare.com. Copy the link printed by Step 2 in Colab.",
          "bad_host",
          source
        );
        return false;
      }
      if (!isPlausibleToken(tok)) {
        fail("Please enter the Access Token printed in Colab (or click the 1-click link in Colab).", "bad_token", source);
        return false;
      }
      const seq = ++seqRef.current;
      const c: Credentials = { base, token: tok };
      setStatus("connecting");
      setError(null);
      setNoGpu(false);
      setPending(null);

      try {
        // getHealth retries 6 times with backoff, so a tunnel that is still warming up works.
        const info = await getHealth(c);
        if (seq !== seqRef.current) return false;
        if (!(info.vram_gb > 0)) {
          setNoGpu(true);
          setStatus("idle");
          setError(
            "Colab is running but has no GPU. Choose Runtime > Change runtime type > T4 GPU, click Save, then Run all again."
          );
          track("connect_fail", { reason: "no_gpu", source });
          return false;
        }
        setCreds(c);
        setUrl(base);
        setToken(tok);
        setHealth(info);
        setStatus("connected");
        setWaitingSince(null);
        saveConn({ url: base, token: tok });
        track("connect_success", { source, gpu: info.gpu });
        if (source !== "other_tab") {
          try {
            channelRef.current?.postMessage({ type: "conn", url: base, token: tok });
          } catch {
            // ignore
          }
        }
        return true;
      } catch (e) {
        if (seq !== seqRef.current) return false;
        const err = e instanceof ColabError ? e : null;
        const reason = err?.kind ?? "unknown";
        if (source === "saved" && reason !== "auth") {
          // A previous session in this tab: keep it and let the heartbeat bring it back.
          setCreds(c);
          setUrl(base);
          setToken(tok);
          setStatus("lost");
          track("session_lost", { reason, source });
          return false;
        }
        if (source === "saved") clearConn();
        setStatus("idle");
        fail(
          err?.kind === "auth"
            ? err.message
            : "Could not connect. Make sure Step 2 in Colab is still running, then use the newest 1-click link.",
          reason,
          source
        );
        return false;
      }
    },
    [fail]
  );

  /* -------- boot: magic link, saved session, other tab -------- */
  useEffect(() => {
    purgeLegacyStorage();

    const hash = window.location.hash.replace(/^#/, "");
    const params = new URLSearchParams(hash);
    const u = params.get("url") || "";
    const t = params.get("token") || "";
    let handled = false;

    if (u && t) {
      handled = true;
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      const norm = normalizeTunnelUrl(u);
      if (!norm) {
        fail(
          "That link points to a server that is not a Cloudflare quick tunnel (*.trycloudflare.com), so PixelLift ignored it.",
          "bad_host",
          "magic_link"
        );
      } else {
        setUrl(norm);
        setToken(t);
        if (recentlyOpenedColab()) {
          void connect(norm, t, "magic_link");
        } else {
          // Cold link: this browser never clicked "Open in Google Colab", so ask first.
          setPending({ url: norm, token: t, host: tunnelHost(norm) });
        }
      }
    }

    if (!handled) {
      const saved = loadConn();
      if (saved) {
        setUrl(saved.url);
        setToken(saved.token);
        void connect(saved.url, saved.token, "saved");
      } else {
        const opened = getColabOpenedAt();
        if (opened && Date.now() - opened < WAITING_WINDOW_MS) setWaitingSince(opened);
      }
    }

    // The magic link opens in a NEW tab. That tab tells this one (same origin only, nothing is stored).
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(CHANNEL);
      channelRef.current = channel;
      channel.onmessage = (ev: MessageEvent) => {
        const d = ev.data;
        if (!d || d.type !== "conn" || typeof d.url !== "string" || typeof d.token !== "string") return;
        if (statusRef.current === "connected" || statusRef.current === "connecting") return;
        if (!recentlyOpenedColab() || !normalizeTunnelUrl(d.url)) return;
        void connect(d.url, d.token, "other_tab");
      };
    }
    return () => {
      channel?.close();
      channelRef.current = null;
    };
  }, [connect, fail]);

  /* -------- heartbeat: /health every 30 s; every 10 s while disconnected -------- */
  useEffect(() => {
    if (!creds || (status !== "connected" && status !== "lost")) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const check = async () => {
      if (stopped) return;
      try {
        const info = await getHealth(creds, { retries: statusRef.current === "connected" ? 1 : 0, timeoutMs: 5000 });
        if (stopped) return;
        if (!(info.vram_gb > 0)) {
          setNoGpu(true);
          throw new ColabError("Colab no longer has a GPU. Choose T4 GPU and Run all again.", "client");
        }
        setNoGpu(false);
        setHealth(info);
        if (statusRef.current === "lost") {
          setStatus("connected");
          setError(null);
        }
      } catch (e) {
        if (stopped) return;
        if (statusRef.current === "connected") {
          setStatus("lost");
          track("session_lost", { reason: e instanceof ColabError ? e.kind : "unknown", source: "heartbeat" });
        }
      }
      if (!stopped) timer = setTimeout(check, statusRef.current === "connected" ? HEARTBEAT_MS : LOST_RETRY_MS);
    };

    timer = setTimeout(check, status === "connected" ? HEARTBEAT_MS : 3000);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        if (timer) clearTimeout(timer);
        timer = setTimeout(check, 200);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [creds, status]);

  const connectManual = useCallback(() => connect(url, token, "manual"), [connect, url, token]);
  const retry = useCallback(() => connect(url, token, "retry"), [connect, url, token]);
  const confirmPending = useCallback(() => {
    if (pending) void connect(pending.url, pending.token, "magic_link_confirmed");
  }, [pending, connect]);
  const dismissPending = useCallback(() => setPending(null), []);

  const disconnect = useCallback(() => {
    seqRef.current++;
    clearConn();
    setCreds(null);
    setHealth(null);
    setStatus("idle");
    setError(null);
  }, []);

  /** Call from the "Open in Google Colab" link. The link itself opens the tab. */
  const noteColabOpened = useCallback(() => {
    markColabOpened();
    setWaitingSince(Date.now());
    track("colab_open_click", { had_session: statusRef.current !== "idle" });
  }, []);

  return {
    url,
    setUrl,
    token,
    setToken,
    status,
    health,
    error,
    noGpu,
    pending,
    waitingSince,
    creds: status === "connected" || status === "lost" ? creds : null,
    colabUrl: SITE_CONFIG.colabNotebookUrl,
    connectManual,
    retry,
    confirmPending,
    dismissPending,
    disconnect,
    noteColabOpened,
  };
}

export type ColabConnection = ReturnType<typeof useColabConnection>;
