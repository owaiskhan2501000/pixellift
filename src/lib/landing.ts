import type { ColabModel } from "./colabClient";
import type { Faq } from "./faqs";

export interface SamplePair {
  before: string;
  after: string;
  beforeAlt: string;
  afterAlt: string;
  /** width / height of both images, reserves layout space. */
  aspect: number;
  caption: string;
}

export interface Landing {
  /** URL path without leading slash, e.g. "anime-upscaler" or "vs/waifu2x". */
  path: string;
  kind: "tool" | "vs";
  title: string; // <title> (the layout template appends the site name)
  h1: string;
  description: string;
  keywords: string[];
  intro: string;
  defaultModel: ColabModel;
  sample: SamplePair;
  bullets: string[];
  faqs: Faq[];
  /** Extra comparison rows for /vs pages. */
  compare?: { rows: { label: string; pixellift: string; other: string }[]; otherName: string; verdict: string };
  related: string[];
}

export const SAMPLES: Record<"anime" | "photo" | "video", SamplePair> = {
  anime: {
    before: "/samples/anime-before.jpg",
    after: "/samples/anime-after.webp",
    beforeAlt: "Low resolution 400x225 flat illustration of a torii gate at dusk",
    afterAlt: "The same illustration upscaled 4x to 1600x900 with Real-ESRGAN Anime 6B",
    aspect: 16 / 9,
    caption: "400x225 illustration upscaled 4x with Anime 6B. Drag the handle.",
  },
  photo: {
    before: "/samples/photo-before.jpg",
    after: "/samples/photo-after.webp",
    beforeAlt: "Low resolution 480x320 photo of a mountain lake",
    afterAlt: "The same photo upscaled 4x to 1920x1280 with Real-ESRGAN x4plus",
    aspect: 3 / 2,
    caption: "480x320 photo upscaled 4x with x4plus. Drag the handle.",
  },
  video: {
    before: "/samples/video-before.jpg",
    after: "/samples/video-after.webp",
    beforeAlt: "Low resolution 360x240 video frame of a wooden dock on a lake",
    afterAlt: "The same frame upscaled 4x to 1440x960 with Real-ESRGAN General v3",
    aspect: 3 / 2,
    caption: "A 360x240 frame upscaled 4x with General v3, the model used for video.",
  },
};

const LIMITS_FAQ: Faq = {
  q: "What are the limits?",
  a: "Videos must meet both the 60-second and 1,800-frame limits, with output capped at 4K. Image output is limited to 80 megapixels. Free Colab GPU availability varies and sessions can disconnect.",
};
const PRIVACY_FAQ: Faq = {
  q: "Do my files get uploaded to a PixelLift server?",
  a: "No. The website is static and the compute is yours: files go through a temporary Cloudflare tunnel straight to the Colab GPU in your own Google account. The input is deleted right after processing. Results are deleted about 3 minutes after you download them, at most 30 minutes after finishing, swept by a timer, and always when the Colab runtime ends.",
};

export const LANDINGS: Landing[] = [
  {
    path: "anime-upscaler",
    kind: "tool",
    title: "Free Anime Upscaler: 4K Anime Images & Video (No Watermark)",
    h1: "Free Anime Upscaler to 4K",
    description:
      "Upscale anime, manga and 2D art to 4K with Real-ESRGAN Anime 6B on your own free Google Colab GPU. No watermark, no signup, files never touch our servers.",
    keywords: ["anime upscaler", "anime 4k upscaler", "real-esrgan anime 6b", "upscale anime free", "anime video upscaler"],
    intro:
      "Real-ESRGAN Anime 6B is trained for line art and flat colour, so edges stay crisp instead of turning into mush. PixelLift runs it on a free Colab T4 that you control.",
    defaultModel: "anime",
    sample: SAMPLES.anime,
    bullets: [
      "Anime 6B is preselected: made for cartoons, 2D art and screenshots",
      "540p or 1080p anime clips to 4K, audio kept",
      "No watermark, no signup, no paywall in the web app",
    ],
    faqs: [
      {
        q: "Which model is best for anime?",
        a: "Real-ESRGAN Anime 6B. It is a smaller network tuned for illustrations, so it keeps clean lines. For live action footage use General v3, for photos use x4plus.",
      },
      {
        q: "Can I upscale an anime episode?",
        a: "Clips up to 60 seconds and 1,800 frames fit on free Colab. For full episodes the Offline Kit runs the same models on your own computer without session limits.",
      },
      LIMITS_FAQ,
      PRIVACY_FAQ,
    ],
    related: ["4k-video-upscaler", "photo-enhancer", "vs/waifu2x"],
  },
  {
    path: "4k-video-upscaler",
    kind: "tool",
    title: "Free 4K Video Upscaler: 1080p to 4K with Real-ESRGAN",
    h1: "Free 4K Video Upscaler",
    description:
      "Upscale video from 540p or 1080p to 4K with Real-ESRGAN General v3 on your own free Colab T4. H.264 output, audio kept, no watermark, no signup.",
    keywords: ["4k video upscaler", "free video upscaler", "upscale video to 4k free", "ai video upscaler colab", "1080p to 4k"],
    intro:
      "Frames are upscaled on a Colab T4 and piped raw into FFmpeg, so the video is encoded once. Pick Balanced (CRF 21) or Max quality (CRF 17).",
    defaultModel: "general",
    sample: SAMPLES.video,
    bullets: [
      "General v3 is the lightest, quickest model: the right default for video",
      "2x on a 1080p clip gives 4K; output is capped at 4K",
      "Raw frames go straight into FFmpeg: no double encoding, audio kept",
    ],
    faqs: [
      {
        q: "How long does a video take?",
        a: "It depends on resolution and Colab load. PixelLift shows the frame count and a time estimate while it runs. Short clips at 720p are quickest; 1080p at 2x is slower.",
      },
      {
        q: "What settings should I use for 4K?",
        a: "For a 1080p clip choose 2x, which gives 3840x2160. For 540p or 720p sources use 4x or 3x. Balanced is CRF 21 and Max is CRF 17.",
      },
      LIMITS_FAQ,
      PRIVACY_FAQ,
    ],
    related: ["anime-upscaler", "photo-enhancer", "vs/topaz-video-ai"],
  },
  {
    path: "photo-enhancer",
    kind: "tool",
    title: "Free AI Photo Enhancer & Upscaler (Real-ESRGAN x4plus)",
    h1: "Free AI Photo Enhancer",
    description:
      "Enhance and upscale photos 2x to 4x with Real-ESRGAN x4plus on your own free Google Colab GPU. Keeps PNG transparency, no watermark, no signup.",
    keywords: ["photo enhancer", "ai photo upscaler", "upscale photo free", "real-esrgan x4plus", "enhance image resolution"],
    intro:
      "Real-ESRGAN x4plus adds photorealistic texture to small or blurry photos. Large photos are scaled down automatically so the result stays inside the free Colab memory limit.",
    defaultModel: "photo",
    sample: SAMPLES.photo,
    bullets: [
      "x4plus is preselected: maximum photorealistic texture",
      "A 12 MP phone photo is upscaled 2x automatically so it fits the 80 MP limit",
      "PNG and WebP keep transparency; JPG, WebP or PNG output",
    ],
    faqs: [
      {
        q: "Why was my scale lowered to 2x?",
        a: "Output is limited to 80 megapixels so free Colab does not run out of RAM. A 12 MP phone photo (4032x3024) at 4x would be about 195 MP, so PixelLift picks the largest scale that fits.",
      },
      {
        q: "Does it keep transparent backgrounds?",
        a: "Yes for PNG and WebP output. JPG has no transparency, so it is flattened on white and you are told.",
      },
      LIMITS_FAQ,
      PRIVACY_FAQ,
    ],
    related: ["anime-upscaler", "4k-video-upscaler", "vs/upscayl"],
  },
  {
    path: "vs/waifu2x",
    kind: "vs",
    title: "PixelLift vs waifu2x: Models, Setup and Limits",
    h1: "PixelLift vs waifu2x",
    description:
      "Compare PixelLift (Real-ESRGAN on your free Colab GPU) with waifu2x for anime and photo upscaling: models, video support, scale, privacy and setup.",
    keywords: ["waifu2x alternative", "pixellift vs waifu2x", "waifu2x video", "real-esrgan vs waifu2x"],
    intro:
      "waifu2x and its current nunif implementation support anime and photos, with video workflows too. PixelLift offers three Real-ESRGAN models through a user-run Colab backend.",
    defaultModel: "anime",
    sample: SAMPLES.anime,
    bullets: ["Same anime focus with the Anime 6B model", "Video support with audio kept", "Runs on your own Colab GPU, nothing to install on your computer"],
    compare: {
      otherName: "waifu2x",
      rows: [
        { label: "Model", pixellift: "Real-ESRGAN (General v3, x4plus, Anime 6B)", other: "waifu2x/nunif art and photo models; varies by build" },
        { label: "Scale", pixellift: "2x, 3x, 4x", other: "Current nunif CLI supports 2x and 4x; older builds vary" },
        { label: "Video", pixellift: "Yes: up to 60 s AND 1,800 frames, at most 4K; first audio track retained as AAC", other: "Current nunif CLI supports video input; older workflows use FFmpeg separately" },
        { label: "Where it runs", pixellift: "Your Google Colab GPU runtime; free GPU access is not guaranteed", other: "Local, cloud and in-browser implementations; requirements vary" },
        { label: "Cost", pixellift: "Free, no watermark", other: "Free (open source)" },
        { label: "Setup", pixellift: "Google account, GPU runtime, Run all, then follow and if prompted confirm your notebook link", other: "Depends on the build you choose" },
      ],
      verdict:
        "Compare setup, model choice and limits on your own media. PixelLift uses a Colab runtime without a local install; current waifu2x builds also offer 4x and video workflows.",
    },
    faqs: [
      {
        q: "Is Real-ESRGAN better than waifu2x?",
        a: "They target different strengths. Real-ESRGAN is trained for real-world degradation (compression, blur) and handles photos and video as well as anime. Try both on your own image: the slider makes the difference easy to see.",
      },
      PRIVACY_FAQ,
    ],
    related: ["anime-upscaler", "vs/upscayl", "photo-enhancer"],
  },
  {
    path: "vs/topaz-video-ai",
    kind: "vs",
    title: "PixelLift vs Topaz Video AI: Free Alternative for Short Clips",
    h1: "PixelLift vs Topaz Video AI",
    description:
      "A free alternative to Topaz Video AI for short clips: upscale to 4K on your own Colab GPU with Real-ESRGAN, no watermark. See what you give up and what you gain.",
    keywords: ["topaz video ai alternative", "free topaz video ai alternative", "pixellift vs topaz", "free video upscaler no watermark"],
    intro:
      "Topaz Video (formerly Video AI) is paid desktop software with multiple models and optional cloud rendering. PixelLift processes short clips in a Colab runtime without a local install.",
    defaultModel: "general",
    sample: SAMPLES.video,
    bullets: ["Free, no watermark, no signup", "Good for clips up to 60 seconds", "For long videos and batches, the Offline Kit runs locally"],
    compare: {
      otherName: "Topaz Video AI",
      rows: [
        { label: "Price", pixellift: "Free web app ($12 optional offline kit)", other: "Paid subscription for current Topaz Video; see official pricing and terms" },
        { label: "Install", pixellift: "No local install; notebook installs dependencies in Colab", other: "Desktop install" },
        { label: "Clip length", pixellift: "Up to 60 s AND 1,800 frames per clip; output at most 4K", other: "Local processing depends on system resources; see current desktop and cloud limits" },
        { label: "Models", pixellift: "3 Real-ESRGAN models", other: "Many specialised models" },
        { label: "Extras", pixellift: "Image before/after slider; video CRF 21 or 17", other: "Stabilisation, interpolation, many output controls" },
        { label: "Privacy", pixellift: "Files pass through Cloudflare to your Google Colab VM, bypassing PixelLift servers", other: "Local rendering available; optional cloud rendering also offered" },
      ],
      verdict:
        "Choose based on required features, runtime and clip limits. PixelLift supports short clips on Colab; Topaz offers additional video controls and local or optional cloud rendering. Test your own footage.",
    },
    faqs: [
      {
        q: "Is PixelLift as good as Topaz Video AI?",
        a: "PixelLift offers three Real-ESRGAN models without interpolation or stabilisation. Quality depends on your footage; compare downloaded video outputs yourself. The built-in comparison slider is for images only.",
      },
      LIMITS_FAQ,
    ],
    related: ["4k-video-upscaler", "vs/upscayl", "anime-upscaler"],
  },
  {
    path: "vs/upscayl",
    kind: "vs",
    title: "PixelLift vs Upscayl Desktop: Setup and Limits",
    h1: "PixelLift vs Upscayl",
    description:
      "Upscayl is a free desktop app, PixelLift runs on a free Colab GPU. Compare install, GPU needs, video support and privacy to pick the right free upscaler.",
    keywords: ["upscayl alternative", "pixellift vs upscayl", "upscayl online", "upscayl no gpu"],
    intro:
      "Upscayl Desktop is free and open source and requires a supported Vulkan-compatible GPU. PixelLift uses a Google Colab GPU runtime, so no local GPU is needed; account access and GPU availability still apply.",
    defaultModel: "photo",
    sample: SAMPLES.photo,
    bullets: ["No GPU in your computer needed", "Nothing to install on your computer", "Same family of Real-ESRGAN models"],
    compare: {
      otherName: "Upscayl",
      rows: [
        { label: "Where it runs", pixellift: "Colab GPU runtime (Google account); free GPU availability varies", other: "Your own computer's GPU" },
        { label: "Install", pixellift: "No local install; dependencies installed in Colab", other: "Desktop app download" },
        { label: "Needs a GPU", pixellift: "No local GPU needed; a Colab GPU runtime is required", other: "Requires a supported Vulkan-compatible GPU; many integrated GPUs do not work" },
        { label: "Video", pixellift: "Up to 60 s AND 1,800 frames; output at most 4K", other: "Desktop app processes images; built-in video support is not currently documented" },
        { label: "Limits", pixellift: "Colab availability/session limits; 80 MP image output; 60 s AND 1,800-frame video, at most 4K", other: "Supported hardware, formats and backend limits" },
        { label: "Cost", pixellift: "Free, no watermark", other: "Free and open source" },
      ],
      verdict:
        "Upscayl Desktop is an option for image processing on supported local GPUs. PixelLift avoids a local install by using Colab; setup and processing times vary, and managed networks may block Colab or tunnels.",
    },
    faqs: [
      {
        q: "Can I use PixelLift without a GPU?",
        a: "Your computer needs no local GPU. Processing requires a Colab GPU runtime in your Google account; free GPU access and model availability are not guaranteed.",
      },
      PRIVACY_FAQ,
    ],
    related: ["photo-enhancer", "vs/waifu2x", "vs/topaz-video-ai"],
  },
];

export function getLanding(path: string): Landing | undefined {
  return LANDINGS.find((l) => l.path === path);
}

export const TOOL_LANDINGS = LANDINGS.filter((l) => l.kind === "tool");
export const VS_LANDINGS = LANDINGS.filter((l) => l.kind === "vs");
