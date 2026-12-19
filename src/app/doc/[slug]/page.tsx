import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import index from "@/data/reading-index.json";
import { Reader, type ReadingDoc } from "@/components/reader/Reader";

export function generateStaticParams() {
  return index.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const d = index.find((x) => x.slug === slug);
  return { title: d ? `${d.title} – ${d.titleVi}` : "Bài đọc", description: d?.summary };
}

export default async function ReadingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!index.some((d) => d.slug === slug)) notFound();
  const doc = JSON.parse(await readFile(path.join(process.cwd(), "src/data/reading", `${slug}.json`), "utf8")) as ReadingDoc;
  const i = index.findIndex((d) => d.slug === slug);
  const next = index[i + 1];
  return <Reader doc={doc} next={next ? { slug: next.slug, title: next.title, titleVi: next.titleVi } : undefined} />;
}
