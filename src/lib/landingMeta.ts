import type { Metadata } from "next";
import type { Landing } from "./landing";
import { pageMetadata } from "./seo";

/** Metadata for a landing page, including its OWN canonical (never inherited from the home page). */
export function landingMetadata(l: Landing): Metadata {
  return pageMetadata({ path: `/${l.path}`, title: l.title, description: l.description, keywords: l.keywords });
}
