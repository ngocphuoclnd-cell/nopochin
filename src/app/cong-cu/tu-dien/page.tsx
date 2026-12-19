import { Suspense } from "react";
import type { Metadata } from "next";
import { DictionaryTool } from "@/components/dict/DictionaryTool";

export const metadata: Metadata = {
  title: "Từ điển Trung – Việt",
  description: "Tra hơn 122.000 mục từ Trung – Việt CVDICT bằng chữ Hán, pinyin hoặc tiếng Việt, kèm âm Hán Việt, chiết tự bộ thủ và thứ tự nét viết.",
};

export default function DictPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 space-y-6">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● 122.000+ mục từ · CVDICT</div>
        <h1 className="text-4xl font-extrabold tracking-tight mt-2">Từ điển Trung – Việt</h1>
        <p className="text-muted mt-2">Gõ chữ Hán, Pinyin (vd: <i>xuexi</i>, <i>xue2xi2</i>, <i>xuéxí</i>), âm Hán Việt (vd: <i>nhĩ hảo</i>, <i>tiên sinh</i>) hoặc nghĩa tiếng Việt (vd: <i>học tập</i>, <i>cơm</i>).</p>
      </div>
      <Suspense fallback={<div className="h-96 card animate-pulse" />}>
        <DictionaryTool />
      </Suspense>
    </div>
  );
}
