export const SITE_CONFIG = {
  siteName: "PixelLift",
  siteUrl: "https://pixellift-rust.vercel.app",
  colabNotebookUrl:
    "https://colab.research.google.com/github/owaiskhan2501000/pixellift/blob/main/notebooks/PixelLift_Colab_GPU_Backend.ipynb",
  supportUrl: "https://owaiskhan84.gumroad.com/l/offline-4k-upscaler-kit",
  githubUrl: "https://github.com/owaiskhan2501000/pixellift",
  /** Last content change; used by the sitemap instead of a hard-coded date in the route. */
  lastModified: "2026-12-15",
  contactEmail: "owaiskhan2501000@gmail.com",
  tagline: "Free 4K AI Image & Video Upscaler — No Watermark",
  description:
    "Upscale images and short videos up to 4K with Real-ESRGAN using your own free Google Colab T4 GPU. Zero watermarks, no signup, and files never touch PixelLift servers.",
} as const;

/** Kit link with a source tag so Gumroad / analytics can tell which prompt converted. */
export function kitUrl(source: string): string {
  return `${SITE_CONFIG.supportUrl}?utm_source=pixellift&utm_medium=site&utm_campaign=${encodeURIComponent(source)}`;
}

export interface RecommendedResource {
  id: string;
  title: string;
  description: string;
  href: string;
  cta: string;
  badge: string;
}

export const RECOMMENDED_RESOURCES: RecommendedResource[] = [
  {
    id: "offline-4k-kit",
    title: "Offline 4K Batch Image & Video Upscaler Kit",
    description:
      "Need to upscale 100+ photos or long videos without Colab session limits? Get the 1-click offline Real-ESRGAN + FFmpeg batch toolkit for Windows & Mac.",
    href: "https://owaiskhan84.gumroad.com/l/offline-4k-upscaler-kit",
    cta: "Get the $12 Kit",
    badge: "$12 Pro Kit",
  },
  {
    id: "ratecheck-tool",
    title: "RateCheck — Freelance Rate Reality Calculator",
    description:
      "Freelance editor, designer, or developer? Check if you are undercharging and generate instant day, project, and retainer quotes.",
    href: "https://ratecheck-six.vercel.app",
    cta: "Try RateCheck Free",
    badge: "Free Tool",
  },
  {
    id: "resumepulse-tool",
    title: "ResumePulse — Free ATS Resume Checker",
    description:
      "Check your resume against real ATS parsing rules in your browser with zero uploads and instant keyword scoring.",
    href: "https://resumepulse-eight.vercel.app",
    cta: "Try ResumePulse Free",
    badge: "Free Tool",
  },
];
