import type { Metadata } from "next";
import resources from "../../../content/resources.json";
import { ResourceLibrary } from "@/components/resources/ResourceLibrary";

export const metadata: Metadata = { title: "Học liệu" };

export default function ResourcesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 space-y-6">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Thư viện học liệu</div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-2">Học liệu</h1>
        <p className="text-muted mt-2 max-w-3xl">Tuyển chọn tài nguyên miễn phí, hợp pháp và chất lượng để học song song với NopoChin: từ điển, ngữ pháp, kênh luyện nghe, truyện đọc và ứng dụng.</p>
      </div>
      <ResourceLibrary items={resources} />
    </div>
  );
}
