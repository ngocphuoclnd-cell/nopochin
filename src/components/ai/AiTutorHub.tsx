"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Sparkles, MessagesSquare, PenLine, ArrowLeftRight, FileText } from "lucide-react";
import { AiSentenceCoach } from "./AiSentenceCoach";
import { AiRoleplayChat } from "./AiRoleplayChat";
import { AiTranslationCoach } from "./AiTranslationCoach";
import { AiEssayStudio } from "./AiEssayStudio";

type AiTab = "sentence" | "roleplay" | "translate" | "essay";

function parseTab(raw: string | null): AiTab | null {
  if (raw === "sentence" || raw === "roleplay" || raw === "translate" || raw === "essay") return raw;
  return null;
}

export function AiTutorHub() {
  const searchParams = useSearchParams();
  const queryTab = parseTab(searchParams.get("tab"));
  const initialTarget = searchParams.get("target")?.trim().slice(0, 80) || undefined;
  const initialSource = searchParams.get("source")?.trim().slice(0, 500) || undefined;
  const initialRef = searchParams.get("ref")?.trim().slice(0, 500) || undefined;
  const rawDir = searchParams.get("dir");
  const initialDir = rawDir === "zh2vi" || rawDir === "vi2zh" ? rawDir : undefined;
  const rawLv = Number(searchParams.get("lv"));
  const initialLevel = Number.isFinite(rawLv) && rawLv >= 1 && rawLv <= 7 ? Math.floor(rawLv) : undefined;
  const [selectedTab, setSelectedTab] = useState<AiTab | null>(null);
  const tab: AiTab = selectedTab ?? queryTab ?? "sentence";
  const setTab = (next: AiTab) => setSelectedTab(next);

  return (
    <div className="mx-auto max-w-4xl px-4 pt-8 pb-12 space-y-6">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase flex items-center gap-1.5">
          <Sparkles size={13} /> Trợ lý AI NopoChin · 4 Xưởng Đầu ra HSK 1–9
        </div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-2">
          Đặt câu · Nhập vai · Biên dịch · Viết luận AI
        </h1>
        <p className="text-muted mt-2 max-w-2xl">
          Chuyển từ học thuộc thụ động sang tự sản xuất ngôn ngữ chuẩn C1–C2: sửa bẫy dịch Việt – Trung, đàm thoại 16 lượt rảnh tay, biên dịch song ngữ và chấm bài luận HSK 4–9 / tóm tắt HSK 6 缩写.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-surface border border-border">
        <button
          type="button"
          onClick={() => setTab("sentence")}
          data-testid="ai-tab-sentence"
          className={`px-3.5 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 transition ${
            tab === "sentence" ? "bg-primary text-on-primary" : "text-muted hover:text-ink"
          }`}
        >
          <PenLine size={15} /> 1. Chấm đặt câu
        </button>
        <button
          type="button"
          onClick={() => setTab("roleplay")}
          data-testid="ai-tab-roleplay"
          className={`px-3.5 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 transition ${
            tab === "roleplay" ? "bg-primary text-on-primary" : "text-muted hover:text-ink"
          }`}
        >
          <MessagesSquare size={15} /> 2. Nhập vai HSK 1–9
        </button>
        <button
          type="button"
          onClick={() => setTab("translate")}
          data-testid="ai-tab-translate"
          className={`px-3.5 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 transition ${
            tab === "translate" ? "bg-primary text-on-primary" : "text-muted hover:text-ink"
          }`}
        >
          <ArrowLeftRight size={15} /> 3. Biên – Phiên dịch
        </button>
        <button
          type="button"
          onClick={() => setTab("essay")}
          data-testid="ai-tab-essay"
          className={`px-3.5 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 transition ${
            tab === "essay" ? "bg-primary text-on-primary" : "text-muted hover:text-ink"
          }`}
        >
          <FileText size={15} /> 4. Viết luận & Tóm tắt
        </button>
      </div>

      {tab === "sentence" && (
        <AiSentenceCoach
          key={`sent-${initialTarget ?? ""}-${initialLevel ?? ""}`}
          initialTarget={initialTarget}
          initialLevel={initialLevel}
        />
      )}
      {tab === "roleplay" && <AiRoleplayChat />}
      {tab === "translate" && (
        <AiTranslationCoach
          key={`tr-${initialDir ?? ""}-${initialSource ?? ""}`}
          initialDir={initialDir}
          initialSource={initialSource}
          initialRef={initialRef}
          initialLevel={initialLevel}
        />
      )}
      {tab === "essay" && <AiEssayStudio />}
    </div>
  );
}
