# Changelog

## 2.3.0 - 2026-12-15

Verification pass over v2.2: code read item by item, then CPU backend tests (real Real-ESRGAN weights, real FFmpeg) and
production-build browser tests. What changed:

**Backend (notebook)**
- The server now lowers the image scale itself (v2.2 only rejected oversized requests); the result carries a note and an honest filename. It refuses only when even 2x does not fit.
- Cleanup: a background sweep every 60 s (v2.2 pruned only when the next job arrived). Also fixed: a cancel/prune race, progress moving backwards after an OOM retry, 300-character filenames, a 2x video named as 4x, a small explicit tile silently replaced, an unreaped failed `cloudflared` attempt, an opaque missing-weights error.
- Upload caps: 200 MiB per image, 1 GiB per video (HTTP 413).
- New `tests/backend` (70 checks) including a reproduction of the original FFmpeg pipe deadlock.

**Frontend**
- Social metadata: home and the six landing pages had no `og:image` or `site_name` (page-level `openGraph` replaced the layout one); privacy and terms reused the home card. One helper now emits complete cards on every page.
- Strict tunnel URL validation (no trailing slash or newline), a heartbeat that reports `vram_gb: 0` is treated as disconnected, heartbeat timeout 5 s.
- The long-video gate waits for the file's metadata before enabling Upscale.
- Job reducer: stale start/reset events ignored, terminal states sticky, progress never goes backwards.
- Mobile layout shift on connect fixed (CLS 0.498 to 0).
- Drop zone text no longer splits a word mid-line on phones (`break-all` to `break-words`).
- Slider Home/End reach 0 and 100; low-contrast disclaimer text fixed (4.1:1 to 7.7:1).
- A failure while preparing the result shows a resumable error instead of a frozen 99%; resumed video downloads report the right media type; metadata decoder blobs are released.
- Privacy and FAQ retention wording matches the backend.

**Docs and copy**
- README rewritten (GIF, limits, Colab terms, verification status). Added `docs/LAUNCH.md`, `docs/FIRST_RUN_CHECKLIST.md`, `docs/social-preview.png`, `public/samples/before-after.gif`.
- `/vs` pages: factual corrections to competitor cells (current waifu2x/nunif supports 4x and video, Upscayl needs a Vulkan GPU, Topaz Video has optional cloud rendering) and the limits wording (60 s AND 1,800 frames).
- Terms page: note about Google's Colab FAQ restrictions.
- Sample images: the v2.2 `*-after.webp` files only partly matched what the notebook produces from the shipped `*-before.jpg` (PSNR against a fresh CPU output: anime 34.4 dB, photo 29.4 dB, video frame 35.5 dB). All three are now regenerated from those JPEGs with the notebook's own code; `tests/backend/harness/regenerate_sample_afters.py --check` re-verifies them.

**Not covered:** a real Colab T4 + Cloudflare tunnel run, Vercel custom-event ingestion, offline-kit checkout.
