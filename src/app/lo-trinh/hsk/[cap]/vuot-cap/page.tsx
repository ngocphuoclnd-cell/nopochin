import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { LEVELS } from "@/lib/levels";
import { PlacementTest } from "@/components/quiz/PlacementTest";

export function generateStaticParams() {
  return LEVELS.map((l) => ({ cap: String(l.level) }));
}

export const metadata: Metadata = { title: "Thi vượt cấp" };

export default async function PlacementPage({ params }: { params: Promise<{ cap: string }> }) {
  const { cap } = await params;
  if (!LEVELS.some((l) => l.level === Number(cap))) notFound();
  return <PlacementTest level={Number(cap)} />;
}
