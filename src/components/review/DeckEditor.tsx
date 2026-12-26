"use client";
import { useEffect, useState } from "react";
import { X, Upload, Wand2 } from "lucide-react";
import { useProgress, type CustomCard, type CustomDeck } from "@/store/progress";
import { redupNeutralPinyin } from "@/lib/pinyin";
import { ChineseImeInput } from "@/components/common/ChineseImeInput";

const uid = () => Math.random().toString(36).slice(2, 9);

/** Tách 1 dòng: "学习 | xué xí | học tập" hoặc "学习<TAB>học tập" hoặc "学习, học tập" */
export function parseLine(line: string): CustomCard | null {
  const t = line.trim();
  if (!t) return null;
  let parts = t.split(/\t|\s\|\s|\||;/).map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2) parts = t.split(/\s[-–:]\s|,\s?/).map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2) {
    // "学习 học tập" -> tách phần chữ Hán đầu
    const m = t.match(/^([\p{Script=Han}·，。！？\s]+)\s+(.+)$/u);
    if (m) parts = [m[1].trim(), m[2].trim()];
  }
  if (parts.length < 2) return null;
  const [front, ...rest] = parts;
  const looksPinyin = (s: string) => /^[a-zA-Züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ1-5\s']+$/.test(s) && /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ1-5]/.test(s);
  if (rest.length >= 2 && looksPinyin(rest[0])) return { id: uid(), front, pinyin: rest[0], back: rest.slice(1).join("; ") };
  return { id: uid(), front, back: rest.join("; ") };
}

export function DeckEditor({ deck, onClose }: { deck: CustomDeck | null; onClose: () => void }) {
  const upsertDeck = useProgress((s) => s.upsertDeck);
  const [name, setName] = useState(deck?.name ?? "");
  const [cards, setCards] = useState<CustomCard[]>(deck?.cards ?? []);
  const [tab, setTab] = useState<"paste" | "manual">(deck ? "manual" : "paste");
  const [paste, setPaste] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const addParsed = async (text: string) => {
    const parsed = text.split(/\r?\n/).map(parseLine).filter(Boolean) as CustomCard[];
    setBusy(true);
    // tự điền pinyin nếu thiếu
    const { pinyin } = await import("pinyin-pro");
    for (const c of parsed) if (!c.pinyin && /\p{Script=Han}/u.test(c.front)) c.pinyin = redupNeutralPinyin(c.front, pinyin(c.front));
    setBusy(false);
    setCards((cs) => [...cs, ...parsed].slice(0, 5000));
    setPaste("");
    setTab("manual");
  };

  const onFile = async (f: File) => {
    const text = await f.text();
    await addParsed(text.replace(/"([^"]*)"/g, (_, s) => s.replace(/,/g, "，")));
  };

  const fillPinyin = async () => {
    const { pinyin } = await import("pinyin-pro");
    setCards((cs) => cs.map((c) => (c.pinyin || !/\p{Script=Han}/u.test(c.front) ? c : { ...c, pinyin: redupNeutralPinyin(c.front, pinyin(c.front)) })));
  };

  const save = () => {
    const clean = cards.filter((c) => c.front.trim() && c.back.trim());
    upsertDeck({ id: deck?.id ?? uid(), name: name.trim() || "Bộ thẻ mới", createdAt: deck?.createdAt ?? new Date().toISOString(), cards: clean });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-3" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={deck ? "Sửa bộ thẻ" : "Tạo bộ thẻ mới"} className="card !bg-surface w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl animate-pop min-w-0" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="font-extrabold text-lg">{deck ? "Sửa bộ thẻ" : "Tạo bộ thẻ mới"}</div>
          <button onClick={onClose} aria-label="Đóng"><X size={18} /></button>
        </div>
        <div className="p-4 space-y-4 overflow-y-auto">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên bộ thẻ, vd: Hán ngữ 1 – Bài 3" className="w-full rounded-xl border border-border bg-bg px-3 py-2.5 outline-none focus:border-primary" />
          <div className="flex gap-2">
            {([["paste", "Dán danh sách / File"], ["manual", `Danh sách thẻ (${cards.length})`]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setTab(k)} className={`pill !px-3 !py-1.5 ${tab === k ? "bg-primary text-on-primary" : "bg-bg-soft"}`}>{l}</button>
            ))}
          </div>
          {tab === "paste" ? (
            <div className="space-y-3">
              <textarea
                value={paste}
                onChange={(e) => setPaste(e.target.value)}
                rows={9}
                placeholder={"Mỗi dòng một thẻ. Dán thẳng từ Excel/Word/Google Docs:\n学习 | xué xí | học tập\n老师\tthầy cô giáo\n朋友, bạn bè\n(Thiếu pinyin sẽ được tự điền)"}
                className="w-full rounded-xl border border-border bg-bg p-3 outline-none focus:border-primary han-sans text-sm"
              />
              <div className="flex flex-wrap gap-2">
                <button disabled={!paste.trim() || busy} onClick={() => addParsed(paste)} className="btn btn-primary">{busy ? "Đang xử lý…" : "Thêm vào bộ thẻ"}</button>
                <label className="btn btn-ghost cursor-pointer">
                  <Upload size={15} /> Nhập file CSV/TXT
                  <input type="file" accept=".csv,.txt,.tsv" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
                </label>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {cards.length === 0 && <div className="text-sm text-muted">Chưa có thẻ. Thêm thẻ bên dưới hoặc dán danh sách.</div>}
              {cards.map((c, i) => (
                <div key={c.id} className="grid grid-cols-[1fr_1fr_auto] sm:grid-cols-[1.15fr_1fr_1.3fr_auto] gap-2 items-start rounded-xl sm:rounded-none bg-bg-soft/50 sm:bg-transparent p-2 sm:p-0">
                  <ChineseImeInput
                    value={c.front}
                    commitFirstOnEnter
                    enableChinesePunctuation={false}
                    showModeToggle={false}
                    compactBar
                    onChange={(v) => setCards((cs) => cs.map((x, j) => (j === i ? { ...x, front: v } : x)))}
                    onPickCandidate={(cand, nextVal) =>
                      setCards((cs) =>
                        cs.map((x, j) =>
                          j === i
                            ? { ...x, front: nextVal, pinyin: x.pinyin || cand.pinyin || x.pinyin }
                            : x,
                        ),
                      )
                    }
                    placeholder="Chữ Hán (gõ Pinyin)"
                    className="w-full min-w-0 rounded-lg border border-border bg-bg px-2 py-1.5 han-sans outline-none focus:border-primary"
                  />
                  <input value={c.pinyin ?? ""} onChange={(e) => setCards((cs) => cs.map((x, j) => (j === i ? { ...x, pinyin: e.target.value } : x)))} placeholder="Pinyin" className="min-w-0 rounded-lg border border-border bg-bg px-2 py-1.5 text-sm" />
                  <input value={c.back} onChange={(e) => setCards((cs) => cs.map((x, j) => (j === i ? { ...x, back: e.target.value } : x)))} placeholder="Nghĩa" className="min-w-0 col-span-2 sm:col-span-1 row-start-2 sm:row-start-auto rounded-lg border border-border bg-bg px-2 py-1.5 text-sm" />
                  <button onClick={() => setCards((cs) => cs.filter((_, j) => j !== i))} className="p-1.5 text-danger row-start-1 sm:row-start-auto col-start-3 sm:col-start-4 justify-self-end" aria-label="Xóa thẻ"><X size={16} /></button>
                </div>
              ))}
              <div className="flex gap-2 pt-1">
                <button onClick={() => setCards((cs) => [...cs, { id: uid(), front: "", back: "" }])} className="btn btn-ghost !py-1.5 text-sm">+ Thêm thẻ</button>
                <button onClick={fillPinyin} className="btn btn-ghost !py-1.5 text-sm"><Wand2 size={14} /> Tự điền pinyin</button>
              </div>
            </div>
          )}
        </div>
        <div className="p-4 border-t border-border flex justify-end gap-2">
          <button onClick={onClose} className="btn btn-ghost">Hủy</button>
          <button onClick={save} disabled={!cards.length} className="btn btn-primary">Lưu bộ thẻ ({cards.length})</button>
        </div>
      </div>
    </div>
  );
}
