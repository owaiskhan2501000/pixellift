import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LandingPage } from "@/components/LandingPage";
import { VS_LANDINGS, getLanding } from "@/lib/landing";
import { landingMetadata } from "@/lib/landingMeta";

export const dynamicParams = false;

export function generateStaticParams() {
  return VS_LANDINGS.map((l) => ({ slug: l.path.replace(/^vs\//, "") }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const landing = getLanding(`vs/${params.slug}`);
  return landing && landing.kind === "vs" ? landingMetadata(landing) : {};
}

export default function VsLandingRoute({ params }: { params: { slug: string } }) {
  const landing = getLanding(`vs/${params.slug}`);
  if (!landing || landing.kind !== "vs") notFound();
  return <LandingPage landing={landing} />;
}
