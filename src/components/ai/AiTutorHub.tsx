"use client";
import { useState } from "react";
import { Sparkles, MessagesSquare, PenLine } from "lucide-react";
import { AiSentenceCoach } from "./AiSentenceCoach";
import { AiRoleplayChat } from "./AiRoleplayChat";

export function AiTutorHub() {
  const [tab, setTab] = useState<"sentence" | "roleplay">("sentence");

  return (
    <div className="mx-auto max-w-4xl px-4 pt-8 pb-12 space-y-6">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase flex items-center gap-1.5">
          <Sparkles size={13} /> Trợ lý AI NopoChin · Gemini Flash
        </div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-2">Luyện đặt câu & Nhập vai AI</h1>
        <p className="text-muted mt-2 max-w-2xl">
          Chuyển từ học thuộc thụ động sang tự sản xuất câu. AI chấm điểm độ tự nhiên, chỉ ra đúng những chỗ bạn đang dịch từng chữ từ tiếng Việt sang tiếng Trung, và đối thoại nhập vai giới hạn theo đúng cấp HSK của bạn.
        </p>
      </div>

      <div className="inline-flex p-1 rounded-2xl bg-surface border border-border">
        <button
          type="button"
          onClick={() => setTab("sentence")}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 transition ${
            tab === "sentence" ? "bg-primary text-on-primary" : "text-muted hover:text-ink"
          }`}
        >
          <PenLine size={15} /> 1. Chấm đặt câu
        </button>
        <button
          type="button"
          onClick={() => setTab("roleplay")}
          data-testid="ai-tab-roleplay"
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 transition ${
            tab === "roleplay" ? "bg-primary text-on-primary" : "text-muted hover:text-ink"
          }`}
        >
          <MessagesSquare size={15} /> 2. Đối thoại nhập vai HSK
        </button>
      </div>

      {tab === "sentence" ? <AiSentenceCoach /> : <AiRoleplayChat />}
    </div>
  );
}
