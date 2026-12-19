"use client";
import { Check } from "lucide-react";
import { useProgress } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";

export function GrammarDone({ slug }: { slug: string }) {
  const mounted = useMounted();
  const done = useProgress((s) => !!s.lessons[`g:${slug}`]?.passed);
  if (!mounted || !done) return null;
  return <Check size={16} className="text-jade shrink-0" />;
}
