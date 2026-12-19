"use client";
import { Check } from "lucide-react";
import { useProgress } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";

export function DialogueDone({ slug }: { slug: string }) {
  const mounted = useMounted();
  const done = useProgress((s) => !!s.lessons[`d:${slug}`]?.passed);
  if (!mounted || !done) return null;
  return <span className="pill bg-jade-soft text-jade"><Check size={12} /> Xong</span>;
}
