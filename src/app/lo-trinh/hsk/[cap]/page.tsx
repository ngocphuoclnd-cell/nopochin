import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LEVELS, levelLabel } from "@/lib/levels";
import { LevelView } from "@/components/roadmap/LevelView";

export function generateStaticParams() {
  return LEVELS.map((l) => ({ cap: String(l.level) }));
}

export async function generateMetadata({ params }: { params: Promise<{ cap: string }> }): Promise<Metadata> {
  const { cap } = await params;
  return { title: `Lộ trình ${levelLabel(Number(cap))}` };
}

export default async function LevelPage({ params }: { params: Promise<{ cap: string }> }) {
  const { cap } = await params;
  const meta = LEVELS.find((l) => l.level === Number(cap));
  if (!meta) notFound();
  return <LevelView meta={meta} />;
}
