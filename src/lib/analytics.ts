import { track as vercelTrack } from "@vercel/analytics";

export type EventName =
  | "colab_open_click"
  | "connect_success"
  | "connect_fail"
  | "file_selected"
  | "upscale_start"
  | "upscale_done"
  | "upscale_error"
  | "result_download"
  | "session_lost"
  | "kit_prompt_shown"
  | "kit_click"
  | "share_laptop_click";

type Props = Record<string, string | number | boolean | null>;

/** Never throws, never sends file names or content. Custom events may need a paid Vercel plan. */
export function track(name: EventName, props?: Props) {
  try {
    vercelTrack(name, props);
  } catch {
    // analytics must never break the app
  }
}
