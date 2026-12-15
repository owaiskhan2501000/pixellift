export interface Faq {
  q: string;
  a: string;
}

export const HOME_FAQS: Faq[] = [
  {
    q: "Is PixelLift really free with no watermarks?",
    a: "Yes. PixelLift connects to your own free Google Colab T4 GPU using a private session token. There are no server fees, no PixelLift logins, and no watermarks. Colab itself needs a Google account. The web app has no paywall.",
  },
  {
    q: "Where do my photos and videos go?",
    a: "Files never touch PixelLift servers. The website is static; the compute is yours. Files travel through a temporary Cloudflare Quick Tunnel directly to your own Google Colab VM. The input is deleted right after processing. Results are deleted about 3 minutes after you download them, at most 30 minutes after finishing, swept by a timer, and always when the Colab runtime ends.",
  },
  {
    q: "How long can my video be on Free Google Colab T4?",
    a: "Both limits apply: up to 60 seconds AND 1,800 frames per clip (for example 60 s at 30 fps, or 30 s at 60 fps), with output capped at 4K. Colab runtimes can disconnect; keeping the tab open does not guarantee runtime availability.",
  },
  {
    q: "What are the image limits?",
    a: "Output is limited to 80 megapixels so Colab does not run out of RAM. If your photo is large, PixelLift lowers the scale automatically, for example a 12 MP phone photo is upscaled 2x instead of 4x.",
  },
  {
    q: "Which Real-ESRGAN model should I pick?",
    a: "Use General v3 for fast video and quick photos, Real-ESRGAN x4plus for maximum photorealistic texture, and Anime 6B for crisp anime, cartoons, and 2D art.",
  },
  {
    q: "Is PixelLift open source?",
    a: "Yes. The website and the Colab notebook are MIT licensed. The upscaling models are the official Real-ESRGAN weights, loaded through spandrel.",
  },
];
