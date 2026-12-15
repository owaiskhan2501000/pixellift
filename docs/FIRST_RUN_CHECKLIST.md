# PixelLift: owner first-run acceptance test

Not run in our sandbox: requires your Google account, an actual Colab T4 and a real Cloudflare quick tunnel. Do not mark a row passed from code review or simulation. Use non-sensitive test media. Times below are observation budgets, not speed guarantees.

**Before testing/promoting:** the [Colab FAQ](https://research.google.com/colaboratory/faq.html) restricts primarily web-UI use on free managed runtimes without a positive compute-unit balance. Resolve a permitted runtime/workflow first; do not try to bypass restrictions. A successful run is not proof of policy compliance.

## Setup and the first download

1. **Fresh browser (30 s):** clear PixelLift site storage or use a clean profile. Open the public site on a laptop. Expect **"Step 1: Connect Your Free Google Colab T4 GPU"**, **"Open in Google Colab"**, and disabled **"Connect Colab GPU above first"**. Keep this original tab open.
2. **Colab (1-5+ min):** click **"Open in Google Colab"**, sign in to Google if required; choose **Runtime > Change runtime type > T4 GPU > Save**, then **Runtime > Run all**. Approve only the notebook you inspected. Expect a waiting panel in the website; free GPU availability is not guaranteed. If no T4 is assigned, stop: setup is not a pass.
3. **Notebook ready (1-5+ min cold setup):** expect **"Opening secure Cloudflare tunnel..."**, **"Tunnel created. Waiting until it is reachable from the internet (up to ~2 min)..."**, then **"CLICK THIS 1-CLICK LINK TO AUTO-CONNECT:"**. Keep Step 2 running. The link must use the correct site origin and `#url=...&token=...`; do not share it or include it in reports.
4. **Connect (5-60 s):** click that fresh link. Expect **"Connected: Tesla T4 (… GB VRAM)"** (exact GPU name/VRAM come from Colab), then **"Private token verified. Ready for 4K images and clips up to 60 s."**. Check the original website tab also connects. A cold browser must instead show the confirm card described below.
5. **Small image (seconds to minutes):** select a small image, choose 4x, click **"Upscale image (4x)"**. Expect **"Upscaling on T4 GPU..."**, changing percentage, then **"Download JPG"** (or chosen format). Download, open it locally, check dimensions are exactly 4x, inspect the slider, and check there is no watermark. Record elapsed time.

## Acceptance matrix

Run each case with a fresh input after the previous case settles. Record actual output, time and pass/fail. Image output <=80 MP; video must meet both <=60 s and <=1,800 frames and stay <=4K.

| Case / budget | Exact text or outcome to check | Actual / pass-fail |
|---|---|---|
| Image 4x / 1-3+ min | Step 5; source 400x225 becomes 1600x900, slider **"Original"** / **"Real-ESRGAN 4x"**, working download. | Not run |
| 12 MP photo / 1-10+ min | Use exactly 4000x3000, first select 4x, then choose photo. Expect **"12.0 MP photo: scale set to 2x so the result stays under the 80 MP Colab limit."**; **"Upscale image (2x)"**, output 8000x6000 (48 MP). The scale note appears before upload, not necessarily in the result. | Not run |
| 20 s 1080p video / several minutes | Use 1920x1080, 30 fps with audible audio, 2x; **"Upscale video (2x)"**, frame progress/ETA, **"Upscaled video preview"**, **"Download MP4"**; downloaded 3840x2160, about 20 s, audible audio, no watermark. Test Balanced (CRF 21), then Max (17) if time permits. | Not run |
| 70 s video / <30 s | **"This clip is 1:10. Free Colab handles clips up to 60 seconds. Trim it, or see the offline kit below."**; Upscale disabled; browser Network shows no POST /upscale. | Not run |
| Cancel / <1 min after start | During image/video processing click **"Cancel"**; expect **"Cancelled."**, no completed download; next small job succeeds. Also cancel during upload; it must not silently continue as a second job. | Not run |
| Reload mid-job / <1 min reconnect | After POST returns a job ID and processing begins, reload the SAME website tab. Expect **"Reconnecting to your running job..."** then real progress and one download; no duplicate upload. A result slider may lack the original image after reload. | Not run |
| Close Colab tab mid-job / 1-3 min observation | Closing the tab alone may NOT stop its runtime. Observe first; do not falsely report a failure if it continues. Reopen Colab, deliberately **Runtime > Disconnect and delete runtime** to test loss. Expect website **"GPU disconnected"** and **"Re-run Step 2 in Colab and click the new link. Your file stays here."**; selected file remains in the website tab, not necessarily across a page reload. | Not run |
| Cold magic link / <30 s | In a separate clean profile that never clicked the Colab button, open YOUR fresh link. Expect **"Connect to xxxx.trycloudflare.com?"**, **"Yes, it is my Colab"**, **"No, ignore it"**; no health/upload request before confirmation. Check hostname matches your notebook, then confirm. | Not run |

## If anything breaks

6. **Capture (1-2 min):** record case, time, browser/OS, input dimensions/duration/fps (not private media), model, scale, output format/quality, observed text, and the job ID from `/upscale` response or `/status/<id>` request. Copy the notebook's printed error/traceback and relevant browser status code; capture the UI screenshot. Never copy the magic link, fragment token, Access Token line, `X-Token` header or unredacted storage/Network export.
7. **FFmpeg failures (1 min):** the notebook log is `/content/pixellift_jobs/<job id>/<name>.log`. In Colab's Files panel open that job folder and copy the log's last 50 lines (redact personal paths/names). Empty log with a stuck writer is still useful evidence. Colab runtime deletion destroys these files: capture before deliberately disconnecting.
8. **Recover and decide (1-5+ min):** keep the website tab/file, re-run Step 2 for a new link; after deleting the runtime, Run all is needed. Retry one small image. Launch only when every mandatory matrix row has real evidence; otherwise record FAIL/BLOCKED, owner action, and reproducible steps. No secrets in the evidence.
