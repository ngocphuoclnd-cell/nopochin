import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { STARTER_DAYS } from "@/lib/starterCourse";
import { StarterLessonView } from "@/components/starter/StarterLessonView";

export function generateStaticParams() {
  return STARTER_DAYS.map((d) => ({ ngay: String(d.day) }));
}

export async function generateMetadata({ params }: { params: Promise<{ ngay: string }> }): Promise<Metadata> {
  const { ngay } = await params;
  const d = STARTER_DAYS.find((x) => String(x.day) === ngay);
  return {
    title: d ? `Nhập môn Ngày ${d.day}: ${d.title}` : "Nhập môn Tiếng Trung",
    description: d?.goal,
  };
}

export default async function StarterDayPage({ params }: { params: Promise<{ ngay: string }> }) {
  const { ngay } = await params;
  const d = STARTER_DAYS.find((x) => String(x.day) === ngay);
  if (!d) notFound();
  return <StarterLessonView day={d} />;
}
