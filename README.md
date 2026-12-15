# PixelLift - Free AI Image & Video Upscaler (Real-ESRGAN, up to 4K)

[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/owaiskhan2501000/pixellift/blob/main/notebooks/PixelLift_Colab_GPU_Backend.ipynb)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

**Live app:** https://pixellift-rust.vercel.app

PixelLift is a free, open-source **image upscaler and video upscaler** built on **Real-ESRGAN**.
The website is a static Next.js front-end; the heavy lifting runs on **your own Google Colab GPU** (a free T4 when Google
assigns you one), connected through a temporary Cloudflare quick tunnel. No watermark, no PixelLift account and no upload
to PixelLift servers. You do need a Google account for Colab, and your files travel through Cloudflare to your Colab VM.

![PixelLift bicubic baseline versus Real-ESRGAN Anime 6B](public/samples/before-after.gif)

*400x225 illustration. Left: plain bicubic upscale to the 1600x900 output size (the baseline). Right: Real-ESRGAN Anime 6B 4x result. An illustration sample, not a real photo and not a benchmark.*

> **Colab terms.** Google's [Colab FAQ](https://research.google.com/colaboratory/faq.html) says free runtimes without a
> positive compute-unit balance may be terminated at any time without warning for uses such as "bypassing the notebook UI
> to interact primarily via a web UI", and disallows "web service offerings not related to interactive compute" and
> "connecting to remote proxies" on all managed runtimes (checked 2026-12-15). PixelLift's browser + tunnel workflow may
> fall under these rules, so Google can end your runtime without notice. For anything important use your own GPU machine,
> paid compute units, or the offline kit. Paid plans lift the free-tier restrictions only, not the all-runtime ones.

## How it works

1. Click **Open in Google Colab** on the site, make sure the runtime is a **T4 GPU** and run the notebook (`Runtime -> Run all`).
2. The notebook starts a FastAPI server, opens a Cloudflare quick tunnel, checks that the tunnel really answers, and prints a "magic link" back to the site.
3. The site connects (only to `https://*.trycloudflare.com`), you drop in an image or short video, and watch live per-tile / per-frame progress.
4. Download the result. The input file is deleted right after processing. Finished outputs are deleted about 3-4 minutes after you download them (a background sweep runs every 60 s), and any leftovers 30 minutes after finishing.

The **Open in Colab** button loads the notebook from this repository's `main` branch. Push the website and the notebook
together, or the button opens an older notebook than the site expects.

## Limits (Colab T4)

| What | Limit |
|---|---|
| Image output | 80 megapixels. The browser and the server lower the scale automatically (largest of 4x / 3x / 2x that fits); refused if even 2x is too large |
| Video | 60 s **and** 1,800 frames (both must hold), output capped at the 4K pixel budget (3840x2160) |
| Upload size | 200 MiB per image, 1 GiB per video |
| Formats | Images: JPG, PNG, WebP, BMP, TIFF. Video: MP4, MOV, WebM, MKV, AVI, M4V |
| Session | Colab runtimes can disconnect or be reclaimed; PixelLift detects it and keeps your file. Keep the Colab tab open |
| GPU | A T4 is not guaranteed on the free tier. With no GPU the notebook stops with a clear message |

For long videos or 100+ photos there is an optional offline batch toolkit (see the site).

## Samples

| Photo | Anime | Video frame |
|---|---|---|
| ![photo](public/samples/photo-before.jpg) ![photo after](public/samples/photo-after.webp) | ![anime](public/samples/anime-before.jpg) ![anime after](public/samples/anime-after.webp) | ![video](public/samples/video-before.jpg) ![video after](public/samples/video-after.webp) |

(Left = original, right = Real-ESRGAN 4x output. Files are in `public/samples/`. The right-hand images are generated from the left-hand JPEGs by the notebook's own code on CPU (FP32) and saved as lossy WebP; re-check them with `tests/backend/harness/regenerate_sample_afters.py --check`. A T4 runs FP16, so fine texture can differ slightly.)

## Features

- Models: Real-ESRGAN General v3 (lightest, default for video), x4plus (photoreal), Anime 6B
- Resilient polling: retry with backoff, job resume after page refresh, GPU-disconnect detection with the file kept
- Per-tile progress, cancel, automatic OOM fallback to smaller tiles, video ETA
- Accessible UI (labels, `role=alert`, `aria-live`, keyboard-operable before/after slider), mobile friendly
- SEO landing pages: `/anime-upscaler`, `/4k-video-upscaler`, `/photo-enhancer`, `/vs/waifu2x`, `/vs/topaz-video-ai`, `/vs/upscayl`

## Security notes

- The client only connects to hosts matching `^https://[a-z0-9-]+\.trycloudflare\.com$`.
- Auto-connect from a URL hash happens only if you clicked "Open in Google Colab" in this browser within the last 3 hours; otherwise you must confirm the host.
- The access token lives in `sessionStorage` (never `localStorage`); only a timestamp is stored in `localStorage`.
- Backend: token header (`X-Token`), CORS limited to `SITE_ORIGIN`, API docs disabled, pinned `cloudflared` with checksum.
- Set `SITE_ORIGIN` in the notebook form if you host the front-end on your own domain.

## Development

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run build
```

Tech: Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Vercel Analytics + Speed Insights.

```
src/lib/colabClient.ts      API client (retry/backoff, abort)
src/lib/landing.ts          SEO landing page registry (also feeds sitemap)
src/hooks/                  useColabConnection, useUpscaleJob (+ reducer)
src/components/studio/      ConnectPanel, DropZone, JobProgress, ResultPanel, KitUpsell
notebooks/                  Colab GPU backend (FastAPI + Real-ESRGAN via spandrel + FFmpeg)
tests/backend/              CPU tests that execute the real notebook code (see tests/backend/README.md)
docs/                       LAUNCH.md (launch plan), FIRST_RUN_CHECKLIST.md, social-preview.png
```

Set the site values in `src/lib/monetization.ts` (`siteUrl`, `githubUrl`, `colabNotebookUrl`) before deploying to your own domain.

## Verification status (v2.3)

- Tested: notebook code on CPU with the real Real-ESRGAN weights and real FFmpeg (`tests/backend`); production build, head metadata of every page, and a browser run against that CPU backend.
- **Not tested yet: a real Colab T4 + real Cloudflare tunnel end to end.** Run `docs/FIRST_RUN_CHECKLIST.md` once before promoting the project.

## Suggested GitHub topics

`real-esrgan` `image-upscaler` `video-upscaler` `super-resolution` `google-colab` `ai-upscaler` `nextjs`

## Credits & license

MIT. Models: [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) (BSD-3-Clause) loaded via [spandrel](https://github.com/chaiNNer-org/spandrel).
