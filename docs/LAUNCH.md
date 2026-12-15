# PixelLift launch runbook

Owner-run plan. Nothing here has been posted or submitted. Research checked 2026-12-15.
Gate: complete [FIRST_RUN_CHECKLIST.md](FIRST_RUN_CHECKLIST.md) on a real Colab T4 and real Cloudflare tunnel; fix failures before launch.

**Policy gate:** Google's [current Colab FAQ](https://research.google.com/colaboratory/faq.html) disallows "bypassing the notebook UI to interact primarily via a web UI" on free managed runtimes without a positive compute-unit balance, and says these runtimes may be terminated without warning. This browser/tunnel workflow appears implicated. Do not launch it as an assured supported free-tier service; owner must resolve the policy fit (for example a permitted paid/own-compute path or notebook-first workflow) and revise free-tier messaging before promotion. Do not attempt to evade termination or restrictions. The original copy and requested artwork remain reference assets, not policy-approved launch claims.

## Read before using the original copy

The blockquotes below preserve AUDIT.md section 3 verbatim, not approved publication copy.
Fact-check findings are in the accompanying `report_docs.md`. Before posting, correct these qualifications:

- Free Colab GPU access is not guaranteed and requires a Google account; "no signup" means no PixelLift account.
- Video must meet BOTH 60 s AND 1,800 frames; output is capped at 4K. Images have an 80 MP output limit, not a universal 4K cap.
- Files bypass PixelLift's servers but pass through Cloudflare to Google Colab; this is not local-only processing.
- Audio, if present, is retained by transcoding to AAC, not necessarily copied losslessly.
- "Fastest" is not backed by a comparative benchmark. Describe General v3 as the default video model.
- The $12 kit is advertised by the app; independently test its checkout, contents and hardware support before selling it.
- The video before/after slider in the short is not implemented: the app shows a video player. Use a still image to demonstrate the slider.
- "Run all" is sped up: cold setup and processing are not promised to finish in 15 seconds.
- HN's current [general guidelines](https://news.ycombinator.com/newsguidelines.html) say not to post generated text or automate posting. The owner must write their own HN title/comment, using their own experience; do not paste these reference quotes.

## Original launch copy (reference only)

### Show HN title

> Show HN: PixelLift – 4K image/video upscaling on your own free Colab GPU

### First comment

> "I wanted a free upscaler with no watermark and no server holding anyone's files. The site is static; the compute is yours. A Colab notebook runs Real-ESRGAN (via spandrel) behind FastAPI on a T4, opens a Cloudflare quick tunnel and prints a one-click link; a random token rides in the URL fragment. Video frames are piped raw into FFmpeg (H.264, CRF 21 or 17), audio kept. Limits: 60 s clips, 80 MP output, Colab sessions drop. There's a $12 offline batch kit; the web app has no paywall. Tell me where the onboarding breaks."

### Reddit (r/StableDiffusion, r/aivideo)

> "Free way to take AI clips to 4K on a Colab T4, no watermark"

> "General v3 for video (fastest), x4plus for photos, Anime 6B for 2D. 2x on 1080p gives 4K. Balanced is CRF 21, Max is CRF 17, audio kept. Limits: 60 s per clip, 80 MP per image. Open source; it runs on your own free Colab GPU, so files never reach my server. [link]. Where did setup confuse you?"

### 15-second short

> 0-2 s blurry 540p anime frame, text "540p to 4K, free". 2-5 s "Open in Google Colab", Run all, sped up. 5-8 s click the 1-click link, "Connected: Tesla T4" appears. 8-12 s drop the file, Anime 6B, 4x, progress bar runs. 12-15 s drag the before/after slider, text "No watermark. No signup. Link in bio, open on a laptop."

## W1-W13 checklist

Timing is a planning choice, not a claim about optimal posting time. Locales and a custom-model field are future scope, not current features.

| Week | Action from audit | Done when |
|---|---|---|
| W1 | Audit section 4: FFmpeg, poll/resume, tunnel readiness, host confirm, limits; README/topics/footer; OG/icon/sample/canonical/JSON-LD; analytics/upsells; record 3 real shorts; anime template; prepare W3 | P0 fixes pass, owner records real first-run evidence, README/SEO are checked, events are observed or their plan limitation recorded, and 3 real-run shorts exist. |
| W2 | Soft launch on r/SideProject, r/GoogleColab, r/webdev Showoff Saturday; guide first, link last; 3 shorts/week on Shorts, TikTok, Reels | Permitted value-first posts and 3 real shorts per platform have tagged links and a feedback log. |
| W3 | Show HN Tue-Thu morning ET; answer comments; r/opensource | Owner-written HN submission and permitted open-source post are live; every substantive question has a response. |
| W4 | Landing pages; value posts on r/StableDiffusion and r/aivideo | All six tool/comparison URLs are checked; community posts show genuine inputs, settings, outputs and limits. |
| W5 | r/GameUpscale, r/AMV; Japanese pages /ja and /ja/vs/waifu2x; Zenn or note write-up | Rules permit posts, Japanese copy has native review, localized routes work, and one walkthrough is published. |
| W6 | Product Hunt with slider GIFs; AlternativeTo | Listings use inspected assets, disclose Colab requirements, and inbound links are tagged. |
| W7 | /vs pages; ES and PT-BR pages; one YouTube tutorial each | Sourced comparison copy ships, both locales have reviewed routes, and two real-run tutorials are published. |
| W8 | r/DataHoarder, r/estoration, genealogy forums; public-domain archival footage | Rights/source records exist, outputs are labelled AI reconstructions, and each permitted post teaches a repeatable workflow. |
| W9 | Bring your own model; OpenModelDB community | Model-URL feature has security, license, compatibility and size-limit tests before any claim or community post. Not implemented today. |
| W10 | German pages; privacy angle on r/de_EDV and ComputerBase | Reviewed German routes work; posts state Cloudflare/Google processing, not local-only privacy. |
| W11 | Traditional Chinese first; Bahamut, PTT; Offline Kit-only mainland/Bilibili angle | Native review and current access/rules checks pass; kit compatibility and delivery are tested before mainland promotion. |
| W12 | First half of W12-13 outreach: tutorial creators per language | Owner verifies relevance and permission, prepares individualized real samples, and records outreach; no bulk unsolicited messages. |
| W13 | Finish 20 small tutorial creators per language across W12-13; double down on best two channels by connect_success | Combined outreach count and replies are logged; best channels are selected only from usable attribution, otherwise improve measurement first. |

### Inbound UTM pattern

Use `https://pixellift-rust.vercel.app/<route>?utm_source=<channel>&utm_medium=<type>&utm_campaign=<audience>&utm_content=wNN_<asset>`.
Append `&` if a query already exists. Never publish a magic link, token or private tunnel URL. Do not change outbound kit tags (`utm_source=pixellift`).

| Channel | Source / medium / campaign |
|---|---|
| Reddit | `reddit / post / <sub>`; e.g. `?utm_source=reddit&utm_medium=post&utm_campaign=stablediffusion&utm_content=w04_guide` |
| Hacker News | `hackernews / community / show_hn` |
| YouTube Shorts / tutorials | `youtube / short` or `youtube / tutorial`, campaign `<language>_<topic>` |
| TikTok / Reels | `tiktok / short / <language>`; `instagram / reel / <language>` |
| Zenn / note | `zenn / article / ja`; `note / article / ja` |
| Product Hunt / AlternativeTo | `producthunt / listing / launch`; `alternativeto / listing / alternative` |
| Genealogy forums | `<forum_slug> / community / archival` |
| ComputerBase | `computerbase / community / de_privacy` |
| Bahamut / PTT / Bilibili | `bahamut / community / zh_tw`; `ptt / community / zh_tw`; `bilibili / tutorial / offline_kit` |
| Creator referrals | `youtube / creator / <language>_<creator_slug>` |
| Awesome lists | `github / referral / <list_slug>` only if maintainer permits query tags; otherwise keep clean repository links. |

UTMs alone do not attribute `connect_success`. Verify the analytics plan and query-to-event attribution before ranking channels; never log tokens or filenames.

## Before you post

- [ ] Clean-browser first-run smoke test (5-minute observation window): no saved PixelLift storage, open the public site, click "Open in Google Colab", sign in to Google if needed, select T4, Run all, follow the fresh link, upload one small image, download and inspect it. Record setup time; if it exceeds 5 minutes, record where it stopped, not a false pass. No guaranteed free GPU or cold-start time.
- [ ] Complete the longer failure/resume/video matrix in FIRST_RUN_CHECKLIST.md, not just the smoke test.
- [ ] Read the rules below immediately before each post: **verify current rules before posting**. A rules page is not permission; check pinned threads, flairs, affiliation/self-promotion limits and moderator guidance.
- [ ] Use original/public-domain or permissioned media, disclose ownership, show exact settings, add captions, avoid quality/speed superiority claims, and be available for questions.
- [ ] Confirm you may publish `public/samples/*-before.jpg`: the photo and the video frame are real photographs and the anime one is an illustration; their source and licence are not documented in this repo. If unsure, replace them with your own or public-domain images and rerun `tests/backend/harness/regenerate_sample_afters.py`.
- [ ] Owner verifies live repo/notebook links, license, kit checkout/price and all screenshots. Do not ask for votes or post duplicate promotional copy across communities.

### Actual rules pages

- HN: [Show HN](https://news.ycombinator.com/showhn.html), [general guidelines](https://news.ycombinator.com/newsguidelines.html). Tryable work, personal involvement, no vote solicitation; owner-written text only.
- Reddit-wide: [spam](https://support.reddithelp.com/hc/en-us/articles/360043504051-Spam), [self-promotion guidance](https://www.reddit.com/wiki/selfpromotion/). Community rules override generic advice; do not assume a universal 10% allowance.
- [r/StableDiffusion](https://www.reddit.com/r/StableDiffusion/about/rules/): check open-source/local AI relevance, self-promotion and required workflow/flair.
- [r/aivideo](https://www.reddit.com/r/aivideo/about/rules/): check showcase vs promotional/tool posts and disclosure requirements.
- [r/SideProject](https://www.reddit.com/r/SideProject/about/rules/), [r/GoogleColab](https://www.reddit.com/r/GoogleColab/about/rules/), [r/webdev](https://www.reddit.com/r/webdev/about/rules/) (verify current Showoff Saturday thread).
- [r/opensource](https://www.reddit.com/r/opensource/about/rules/), [r/GameUpscale](https://www.reddit.com/r/GameUpscale/about/rules/), [r/AMV](https://www.reddit.com/r/AMV/about/rules/).
- [r/DataHoarder](https://www.reddit.com/r/DataHoarder/about/rules/), [r/estoration](https://www.reddit.com/r/estoration/about/rules/), [r/de_EDV](https://www.reddit.com/r/de_EDV/about/rules/).

Each subreddit link above is its rules/self-promotion checkpoint, not a claim that promotion is currently allowed. If unclear, owner asks moderators before posting. Re-read non-Reddit forum rules at the chosen board.

## GitHub metadata (owner action only)

Checked 2026-12-15: the public repo `owaiskhan2501000/pixellift` exists (MIT, default branch `main`, no description or topics yet) and still holds the older v2.1 code until you push this version. Run these exact commands only after confirming you own/control the repository:

```sh
gh repo edit owaiskhan2501000/pixellift --add-topic real-esrgan
gh repo edit owaiskhan2501000/pixellift --add-topic image-upscaler
gh repo edit owaiskhan2501000/pixellift --add-topic video-upscaler
gh repo edit owaiskhan2501000/pixellift --add-topic super-resolution
gh repo edit owaiskhan2501000/pixellift --add-topic google-colab
```

Social preview: open `https://github.com/owaiskhan2501000/pixellift/settings`; under General, find Social preview; choose Edit, Upload an image; select `docs/social-preview.png` (1280x640); adjust crop if GitHub requests it, save, then inspect a shared repository link. Requires repository admin permission. This is distinct from the site's Open Graph image.

README GIF caption (already added to README.md, wording kept in sync):

> Supplied 400x225 illustration: Original is pre-upscaled with plain bicubic to the 1600x900 output size, then both sides are downsampled identically for this 720px-wide animation. Right: supplied Real-ESRGAN Anime 6B 4x output. This is an illustration sample, not a real photo or a newly measured benchmark.

## Awesome-list contribution targets

Activity = latest default-branch commit, not push time. Stars and dates are a 2026-12-15 snapshot, not guaranteed acceptance. All six have a commit within the preceding 12 months and explicitly invite tool contributions. Small lists are included because they fit; prioritize relevance over reach. Owner reviews every contribution and discloses affiliation; no submissions were made.

### 1. mahseema/awesome-ai-tools

- Repo: https://github.com/mahseema/awesome-ai-tools
- Stars: 6,712. Last commit: 2025-12-31.
- Rules: [README](https://github.com/mahseema/awesome-ai-tools#readme) explicitly invites free PRs; no separate root CONTRIBUTING.md found. Follow existing concise bullet format, use a working link and avoid duplicate entries.
- Section: Image > Services. Entry:

```md
- [PixelLift](https://github.com/owaiskhan2501000/pixellift) - Real-ESRGAN image and short-video upscaling through a browser interface connected to the user's Colab GPU.
```

### 2. awesome-ai-tools/curated-ai-image-video

- Repo: https://github.com/awesome-ai-tools/curated-ai-image-video
- Stars: 1. Last commit: 2026-03-26.
- Rules: [CONTRIBUTING.md](https://github.com/awesome-ai-tools/curated-ai-image-video/blob/main/CONTRIBUTING.md): public usable tool, official working URLs, accurate pricing, correct category, alphabetical order, no duplicates/spam.
- Section: Upscaling & Enhancement. Entry:

```md
| **[PixelLift](https://pixellift-rust.vercel.app)** | Real-ESRGAN image and short-video upscaling on the user's Colab GPU; 60 s and 1,800-frame video limits. | Free web app; optional $12 offline kit | [GitHub](https://github.com/owaiskhan2501000/pixellift) |
```

### 3. helenyunw/awesome-ai-image-tools

- Repo: https://github.com/helenyunw/awesome-ai-image-tools
- Stars: 0. Last commit: 2026-03-12.
- Rules: [Contributing](https://github.com/helenyunw/awesome-ai-image-tools#contributing) invites issues/PRs for missing AI image tools; use its asterisk bullet and description format. No root CONTRIBUTING.md found.
- Section: Upscaling & Enhancement. Entry:

```md
* [PixelLift](https://github.com/owaiskhan2501000/pixellift) - Open-source Real-ESRGAN image upscaler with a browser interface and a user-run Colab GPU backend.
```

### 4. jbgf/awesome-ai-image-tools

- Repo: https://github.com/jbgf/awesome-ai-image-tools
- Stars: 1. Last commit: 2026-01-03.
- Rules: [Contributions are welcome](https://github.com/jbgf/awesome-ai-image-tools#contributions-are-welcome) explicitly accepts new-tool PRs/issues; no root CONTRIBUTING.md. Keep existing dash-link-description format.
- Section: propose `## Upscaling & Enhancement` before Official site (current list has only a GPT Image 1.5 category; do not put PixelLift there). Entry:

```md
- [PixelLift](https://github.com/owaiskhan2501000/pixellift) - Real-ESRGAN image upscaling using a user-run Colab GPU and a browser interface.
```

### 5. ikaijua/Awesome-AITools

- Repo: https://github.com/ikaijua/Awesome-AITools
- Stars: 6,440. Last commit: 2026-12-14.
- Rules: [CONTRIBUTING.md](https://github.com/ikaijua/Awesome-AITools/blob/main/CONTRIBUTING.md): affiliation disclosure, demonstrable uniqueness and popularity/traction, usable maintained tool; update both EN/CN READMEs plus CHANGELOG, exactly four columns, run repository normalizer/checks. Conditional target: gather genuine user evidence first; do not invent traction.
- Section: AI Image Creation and UI Design (EN); matching image-tools section in CN, with human-reviewed translation. English entry:

```md
| PixelLift | Real-ESRGAN image and short-video upscaling with a browser interface connected to the user's Colab GPU. | [URL](https://pixellift-rust.vercel.app) [GitHub](https://github.com/owaiskhan2501000/pixellift) | Free web app; optional paid offline kit |
```

### 6. josephmisiti/awesome-machine-learning

- Repo: https://github.com/josephmisiti/awesome-machine-learning
- Stars: 75,017. Last commit: 2026-12-13.
- Rules: [IMPORTANT NOTE ON PRs](https://github.com/josephmisiti/awesome-machine-learning#important-note-on-prs): since April 2026 the maintainer requires the human contributor to email `joseph dot misiti @ hey dot com`, proving they are human and linking their PR. This is an owner-only, personally reviewed contribution, not an automated submission. Do not email or submit on the owner's behalf. No root CONTRIBUTING.md found.
- Section: Python > Computer Vision; match existing link-description bullets. Entry:

```md
* [PixelLift](https://github.com/owaiskhan2501000/pixellift) - Real-ESRGAN image and short-video upscaling with a user-run Colab notebook and browser interface.
```

Not selected: altryne/awesome-ai-art-image-synthesis and firmai/awesome-google-colab lack sufficiently recent maintained-list evidence; the 500-AI resource list's default-branch commit is 2025-08-01 despite a recent push; steven2358/awesome-generative-ai currently restricts automated PRs to collaborators; ai-collection/ai-collection requires a website submission, not a README PR. Do not bypass these policies.
