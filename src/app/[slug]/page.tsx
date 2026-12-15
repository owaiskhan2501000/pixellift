import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LandingPage } from "@/components/LandingPage";
import { TOOL_LANDINGS, getLanding } from "@/lib/landing";
import { landingMetadata } from "@/lib/landingMeta";

export const dynamicParams = false;

export function generateStaticParams() {
  return TOOL_LANDINGS.map((l) => ({ slug: l.path }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const landing = getLanding(params.slug);
  return landing && landing.kind === "tool" ? landingMetadata(landing) : {};
}

export default function ToolLandingRoute({ params }: { params: { slug: string } }) {
  const landing = getLanding(params.slug);
  if (!landing || landing.kind !== "tool") notFound();
  return <LandingPage landing={landing} />;
}
