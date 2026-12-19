import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import index from "@/data/dialogues-index.json";
import { DialogueLesson, type DialogueDoc } from "@/components/dialogue/DialogueLesson";

export function generateStaticParams() {
  return index.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const d = index.find((x) => x.slug === slug);
  return { title: d ? `${d.title} (${d.titleZh})` : "Giao tiếp", description: d?.summary };
}

export default async function DialoguePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const i = index.findIndex((d) => d.slug === slug);
  if (i < 0) notFound();
  const doc = JSON.parse(await readFile(path.join(process.cwd(), "src/data/dialogues", `${slug}.json`), "utf8")) as DialogueDoc;
  const next = index[i + 1];
  return <DialogueLesson doc={doc} total={index.length} next={next ? { slug: next.slug, title: next.title } : undefined} />;
}
