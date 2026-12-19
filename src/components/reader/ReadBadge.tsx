"use client";
import { Check } from "lucide-react";
import { useProgress } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";

export function ReadBadge({ slug }: { slug: string }) {
  const mounted = useMounted();
  const read = useProgress((s) => !!s.lessons[`r:${slug}`]?.passed);
  if (!mounted || !read) return null;
  return <span className="pill bg-jade-soft text-jade"><Check size={12} /> Đã đọc</span>;
}
