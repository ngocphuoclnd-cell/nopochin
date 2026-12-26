"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Send, Volume2, Mic, Square, RotateCcw, Sparkles, Eye, Loader2, Headphones } from "lucide-react";
import {
  ROLEPLAY_SCENARIOS,
  countHanChars,
  countWrittenConnectors,
  getLocalGeminiKey,
  loadPinyinFn,
  replyRoleplayOffline,
  type RoleplayOutput,
} from "@/lib/aiTutor";
import { levelLabel } from "@/lib/levels";
import { hasStoredSupabaseSession, loadSupabase } from "@/lib/supabase";
import { speak } from "@/lib/tts";
import { canRecord, recordOnce } from "@/lib/speech";
import { commitTrailingPinyin } from "@/lib/ime";
import { ChineseImeInput } from "@/components/common/ChineseImeInput";
import { useDisplayZh } from "@/components/common/Tone";
import { useMounted } from "@/lib/useMounted";
import { useProgress } from "@/store/progress";

interface ChatMsg {
  role: "assistant" | "user";
  zh: string;
  py: string;
  vi?: string;
  correctionZh?: string;
  correctionVi?: string;
  source?: "gemini" | "offline";
}

export function AiRoleplayChat() {
  const mounted = useMounted();
  const dzh = useDisplayZh();
  const [scenIdx, setScenIdx] = useState(0);
  const scenario = ROLEPLAY_SCENARIOS[scenIdx];
  const [level, setLevel] = useState(scenario.level);
  const [showVi, setShowVi] = useState(true);
  const [handsFree, setHandsFree] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>(() => [
    {
      role: "assistant",
      zh: ROLEPLAY_SCENARIOS[0].openingZh,
      py: ROLEPLAY_SCENARIOS[0].openingPy,
      vi: ROLEPLAY_SCENARIOS[0].openingVi,
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [quotaRemaining, setQuotaRemaining] = useState<number | undefined>(undefined);
  const [noteVi, setNoteVi] = useState<string | undefined>(undefined);
  const [errorMsg, setErrorMsg] = useState("");
  const [recording, setRecording] = useState(false);
  const [stopFn, setStopFn] = useState<(() => void) | null>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const addXp = useProgress((s) => s.addXp);
  const logActivity = useProgress((s) => s.logActivity);

  useEffect(() => {
    const box = chatScrollRef.current;
    if (box) box.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
  }, [messages.length, busy]);

  const sessionStats = useMemo(() => {
    const userMsgs = messages.filter((m) => m.role === "user");
    const allUserText = userMsgs.map((m) => m.zh).join(" ");
    return {
      turns: userMsgs.length,
      hanCount: countHanChars(allUserText),
      connectors: countWrittenConnectors(allUserText).length,
    };
  }, [messages]);

  const selectScenario = (idx: number) => {
    const s = ROLEPLAY_SCENARIOS[idx];
    setScenIdx(idx);
    setLevel(s.level);
    setInput("");
    setErrorMsg("");
    setNoteVi(undefined);
    setMessages([{ role: "assistant", zh: s.openingZh, py: s.openingPy, vi: s.openingVi }]);
  };

  const sendMessage = async (overrideText?: string) => {
    const text = commitTrailingPinyin(overrideText ?? input).trim();
    if (!text || busy) return;
    const pyFn = await loadPinyinFn().catch(() => undefined);
    const userTurn: ChatMsg = { role: "user", zh: text, py: pyFn ? pyFn(text) : "" };
    const nextHistory = [...messages, userTurn];
    setMessages(nextHistory);
    setInput("");
    setErrorMsg("");
    setBusy(true);

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const localKey = getLocalGeminiKey();
      if (localKey) headers["x-user-gemini-key"] = localKey;
      if (hasStoredSupabaseSession()) {
        const sb = await loadSupabase();
        if (sb) {
          const { data } = await sb.auth.getSession();
          if (data.session?.access_token) headers.authorization = `Bearer ${data.session.access_token}`;
        }
      }

      const res = await fetch("/api/ai-tutor/", {
        method: "POST",
        headers,
        body: JSON.stringify({
          mode: "roleplay",
          scenarioId: scenario.id,
          level,
          history: messages.slice(-16).map((m) => ({ role: m.role, zh: m.zh })),
          userMessage: text,
        }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        if (res.status === 401 && errData.error) {
          setErrorMsg(errData.error);
          return;
        }
        throw new Error("http_error");
      }
      const out = (await res.json()) as RoleplayOutput;
      setQuotaRemaining(out.quotaRemaining);
      setNoteVi(out.noteVi);
      setMessages((cur) => {
        const updated = [...cur];
        const lastUser = updated[updated.length - 1];
        if (lastUser && lastUser.role === "user") {
          updated[updated.length - 1] = {
            ...lastUser,
            correctionZh: out.correctionZh,
            correctionVi: out.correctionVi,
          };
        }
        updated.push({
          role: "assistant",
          zh: out.replyZh,
          py: out.replyPy,
          vi: out.replyVi,
          source: out.source,
        });
        return updated;
      });
      speak(out.replyZh, { rate: level >= 6 ? 0.95 : 0.9 });
      addXp(level >= 6 ? 6 : 4);
      logActivity("speak", 1);
    } catch {
      const fb = replyRoleplayOffline({
        scenarioId: scenario.id,
        scenarioTitle: scenario.title,
        aiPersona: scenario.aiPersona,
        level,
        history: messages.slice(-16).map((m) => ({ role: m.role, zh: m.zh })),
        userMessage: text,
      }, pyFn);
      setNoteVi(fb.noteVi);
      setMessages((cur) => {
        const updated = [...cur];
        const lastUser = updated[updated.length - 1];
        if (lastUser && lastUser.role === "user" && (fb.correctionZh || fb.correctionVi)) {
          updated[updated.length - 1] = {
            ...lastUser,
            correctionZh: fb.correctionZh,
            correctionVi: fb.correctionVi,
          };
        }
        updated.push({
          role: "assistant",
          zh: fb.replyZh,
          py: fb.replyPy,
          vi: fb.replyVi,
          source: "offline",
        });
        return updated;
      });
    } finally {
      setBusy(false);
    }
  };

  const handleVoice = async () => {
    try {
      setRecording(true);
      const { stop, result } = await recordOnce(handsFree ? 10000 : 7000, () => setRecording(false));
      setStopFn(() => stop);
      const r = await result;
      if (r.url) URL.revokeObjectURL(r.url);
      if (r.transcript) {
        if (handsFree) {
          void sendMessage(r.transcript);
        } else {
          setInput(r.transcript);
        }
      }
    } catch {
      setRecording(false);
    }
  };

  return (
    <section className="card p-5 md:p-6 space-y-4" data-testid="ai-roleplay-chat">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.18em] text-primary flex items-center gap-1.5">
            <Sparkles size={14} /> Đối thoại nhập vai 16 lượt · HSK 1–9
          </div>
          <h2 className="text-xl md:text-2xl font-extrabold mt-0.5">{scenario.title}</h2>
          <p className="text-xs text-muted">Vai của AI: {scenario.aiPersona}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={level}
            onChange={(e) => setLevel(Number(e.target.value))}
            aria-label="Giới hạn cấp độ HSK của AI"
            className="rounded-xl border border-border bg-bg px-2.5 py-1.5 text-xs font-bold"
          >
            {[1, 2, 3, 4, 5, 6, 7].map((lv) => (
              <option key={lv} value={lv}>Từ vựng ≤ {levelLabel(lv)}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setHandsFree((v) => !v)}
            data-testid="roleplay-handsfree-toggle"
            className={`btn !py-1.5 !px-3 text-xs ${handsFree ? "bg-jade text-white" : "btn-ghost"}`}
            title="Khi bật: nói xong tự gửi câu ngay và tự đọc câu trả lời của AI"
          >
            <Headphones size={13} /> {handsFree ? "Rảnh tay: Bật" : "Rảnh tay"}
          </button>
          <button type="button" onClick={() => setShowVi((v) => !v)} className="btn btn-ghost !py-1.5 !px-3 text-xs">
            <Eye size={13} /> {showVi ? "Ẩn dịch Việt" : "Hiện dịch Việt"}
          </button>
          <button type="button" onClick={() => selectScenario(scenIdx)} className="btn btn-ghost !py-1.5 !px-3 text-xs">
            <RotateCcw size={13} /> Làm mới
          </button>
        </div>
      </div>

      {/* Chọn bối cảnh */}
      <div className="flex flex-wrap gap-1.5">
        {ROLEPLAY_SCENARIOS.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => selectScenario(idx)}
            className={`pill shrink-0 !px-3 !py-1.5 text-xs ${idx === scenIdx ? "bg-primary text-on-primary" : "bg-bg-soft hover:bg-primary-soft"}`}
          >
            {levelLabel(s.level)} · {s.title}
          </button>
        ))}
      </div>

      {/* Thống kê phiên đàm thoại */}
      {sessionStats.turns > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="pill bg-bg-soft font-bold">Lượt của bạn: {sessionStats.turns}/16</span>
          <span className="pill bg-bg-soft font-bold">Đã sản xuất: {sessionStats.hanCount} chữ Hán</span>
          {sessionStats.connectors > 0 && (
            <span className="pill bg-jade-soft text-jade font-bold">Liên từ mạch lạc: {sessionStats.connectors}</span>
          )}
        </div>
      )}

      {/* Khung hội thoại */}
      <div ref={chatScrollRef} className="rounded-2xl bg-bg border border-border p-4 space-y-3 max-h-[420px] overflow-y-auto scrollbar-thin">
        {messages.map((m, idx) => (
          <div key={idx} className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}>
            <div
              className={`max-w-[85%] rounded-2xl p-3.5 space-y-1 ${
                m.role === "user" ? "bg-primary text-on-primary" : "bg-surface border border-border"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="han text-xl leading-relaxed">{dzh(m.zh)}</span>
                <button
                  type="button"
                  aria-label="Nghe lời thoại này"
                  onClick={() => speak(m.zh, { rate: level >= 6 ? 0.95 : 0.9 })}
                  className={`shrink-0 p-1 rounded-lg ${m.role === "user" ? "text-on-primary/90 hover:bg-white/15" : "text-primary hover:bg-bg-soft"}`}
                >
                  <Volume2 size={15} />
                </button>
              </div>
              <div className={`text-xs ${m.role === "user" ? "text-on-primary/80" : "text-muted"}`}>{m.py}</div>
              {showVi && m.vi && <div className="text-sm pt-0.5">{m.vi}</div>}
            </div>
            {m.role === "user" && (m.correctionZh || m.correctionVi) && (
              <div className="max-w-[85%] mt-1.5 rounded-xl bg-gold-soft/80 border border-gold/40 px-3 py-2 text-xs text-ink han-sans">
                <b>💡 Gợi ý nói tự nhiên hơn:</b> {m.correctionZh && <span className="font-bold text-primary mr-1">{dzh(m.correctionZh)}</span>}
                {m.correctionVi && <span>— {m.correctionVi}</span>}
              </div>
            )}
          </div>
        ))}
        {busy && (
          <div className="text-xs text-muted flex items-center gap-1.5">
            <Loader2 size={14} className="animate-spin text-primary" /> Đối tác đang trả lời…
          </div>
        )}
      </div>

      {/* Thanh nhập lời thoại tích hợp bộ gõ Pinyin bản xứ */}
      <div className="flex items-start gap-2">
        {mounted && canRecord() && (
          recording ? (
            <button type="button" aria-label="Dừng ghi âm" onClick={() => stopFn?.()} className="btn bg-danger text-white !px-3 !py-3 animate-pulse">
              <Square size={16} />
            </button>
          ) : (
            <button
              type="button"
              aria-label="Nói tiếng Trung bằng micro"
              onClick={handleVoice}
              className={`btn !px-3 !py-3 ${handsFree ? "bg-jade text-white" : "btn-ghost"}`}
              title={handsFree ? "Chế độ rảnh tay: bấm nói xong tự gửi ngay" : "Nói tiếng Trung bằng micro"}
            >
              <Mic size={16} />
            </button>
          )
        )}
        <ChineseImeInput
          wrapperClassName="flex-1 min-w-0"
          value={input}
          onChange={setInput}
          onEnterSubmit={(finalVal) => sendMessage(finalVal)}
          inputTestId="ai-roleplay-input"
          candidatesTestId="ai-roleplay-ime-candidates"
          candTestIdPrefix="ai-roleplay-cand-"
          modeToggleTestId="ai-roleplay-ime-mode"
          placeholder="Gõ Pinyin không dấu (vd: woxiangheyibeinaicha + Space) hoặc chữ Hán…"
          className="w-full rounded-2xl border-2 border-border focus:border-primary bg-surface px-4 py-2.5 han-sans outline-none"
        />
        <button
          type="button"
          disabled={!input.trim() || busy}
          onClick={() => sendMessage()}
          data-testid="ai-roleplay-send"
          className="btn btn-primary !py-3 shrink-0 disabled:opacity-45"
        >
          <Send size={16} /> Gửi
        </button>
      </div>
      {(quotaRemaining !== undefined || noteVi || errorMsg) && (
        <div className="space-y-1 text-[11px]">
          {errorMsg && <div className="text-danger font-semibold">{errorMsg}</div>}
          {quotaRemaining !== undefined && <div className="text-muted">Còn {quotaRemaining} lượt AI hôm nay</div>}
          {noteVi && <div className="text-muted">{noteVi}</div>}
        </div>
      )}
    </section>
  );
}
