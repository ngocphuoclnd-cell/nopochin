"use client";

import { useMemo, useState } from "react";
import { useDisplayZh } from "@/components/common/Tone";
import { levelLabel } from "@/lib/levels";
import { speak } from "@/lib/tts";
import { useProgress } from "@/store/progress";

type Entry = [level: string, hz: string, py: string, vi: string, wordId: string | null, lesson: number | null, multiple: boolean, separateSense: boolean];
const examples: Record<string, [string, string]> = {
  没事: ["我没事，你别担心。", "Mình không sao, bạn đừng lo."],
  哪个: ["你喜欢哪个？", "Bạn thích cái nào?"],
  那个: ["那个杯子是我的。", "Cái cốc kia là của mình."],
  你好: ["你好，我叫小林。", "Xin chào, mình tên là Tiểu Lâm."],
  一下: ["请等一下。", "Vui lòng đợi một lát."],
  这个: ["这个多少钱？", "Cái này bao nhiêu tiền?"],
};

function normalize(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/\p{M}|[\s-]/gu, "").replaceAll("đ", "d");
}

function Card({ entry, serial }: { entry: Entry; serial: number }) {
  const [level, hz, py, vi, wordId, lesson, multiple, separate] = entry;
  const id = wordId && !separate ? `w:${wordId}` : `s:syllabus-${serial}`;
  const saved = useProgress(s => !!s.cards[id]);
  const [show, setShow] = useState(false);
  const display = useDisplayZh();
  const example = examples[hz];
  return <article className="text-center bg-bg-soft rounded-2xl p-4 space-y-3" data-testid="syllabus-card">
    <p className="text-sm text-muted">#{serial} · HSK {level.replaceAll("7-9", "7–9")} · {wordId ? `${levelLabel(Number(wordId[1]))} bài ${lesson}${multiple ? " · Tách nghĩa" : ""}` : "Thẻ bổ sung"}</p>
    <p lang="zh" className="han-sans text-4xl leading-relaxed">{display(hz)}</p>
    {show && <div aria-live="polite">
      <p className="font-bold text-primary">{py}</p><p>{vi}</p>
      {example && <p className="mt-2"><span lang="zh">{display(example[0])}</span><br />{example[1]}</p>}
    </div>}
    <div className="flex flex-wrap gap-2 justify-center">
      <button type="button" className="btn btn-primary" onClick={() => setShow(!show)}>{show ? "Ẩn nghĩa" : "Xem nghĩa"}</button>
      {(!wordId || !separate) && <button type="button" className="btn btn-ghost" onClick={() => void speak(example?.[0] ?? hz)}>{example ? "Nghe ví dụ" : "Nghe từ"}</button>}
      <button type="button" className="btn btn-ghost" disabled={saved} onClick={() =>
        useProgress.getState().addToReview(id, id.startsWith("s:") ? { id, hz, py, vi } : undefined)
      }>{saved ? "Đã lưu vào ôn tập" : "Thêm vào ôn tập"}</button>
    </div>
  </article>;
}

export function SyllabusDeck() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Entry[]>();
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState("extra");
  const [level, setLevel] = useState("");
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const entries = useMemo(() => data?.map((entry, i) => ({
    serial: i + 1, entry, search: normalize(entry.slice(1, 4).join("|")),
  })) ?? [], [data]);
  const matches = useMemo(() => {
    const term = normalize(query.trim().replace(/^#/, ""));
    const filtered = entries.filter(({ entry, serial, search }) =>
      (!level || entry[0].startsWith(level)) &&
      (mode === "all" || (mode === "extra" ? !entry[4] : entry[6])) &&
      (/^\d+$/.test(term) ? serial === Number(term) : search.includes(term)));
    // Surface exact headwords before compounds containing the same characters.
    return term ? filtered.sort((a,b) => Number(b.entry[1] === term) - Number(a.entry[1] === term)) : filtered;
  }, [entries, query, level, mode]);
  const current = matches[index];
  async function load() {
    setFailed(false);
    try {
      const response = await fetch("/data/syllabus.json");
      if (!response.ok) throw new Error();
      const rows: Entry[] = await response.json();
      if (!Array.isArray(rows) || rows.length !== 11000) throw new Error();
      setData(rows);
    } catch { setFailed(true); }
  }
  return <section className="card p-5 space-y-3" data-testid="syllabus">
    <h2 className="text-xl font-bold">Tra cứu đề cương HSK 3.0</h2>
    <p className="text-sm">11.000 mục trong <a className="underline" href="https://download.chinesetest.cn/newhsk-site/Syllabus/H_DG_1110.pdf" target="_blank" rel="noreferrer">đề cương</a> tương ứng 10.896 mặt chữ. Lộ trình có 10.057 thẻ chính và 839 thẻ bổ sung. 99 mặt chữ có nhiều mục được tách riêng khi ôn theo đề cương.</p>
    <button className="btn btn-ghost" type="button" aria-expanded={open} onClick={() => {
      if (!open && !data) void load();
      setOpen(!open);
    }}>{open ? "Đóng bộ thẻ" : "Học thẻ bổ sung và tra cứu"}</button>
    {open && (failed ? <button type="button" onClick={load}>Chưa tải được thẻ. Thử lại</button> : !data ? <p>Đang tải…</p> : <>
      <div className="grid gap-2 sm:grid-cols-3">
        <input type="search" aria-label="Tra đề cương" placeholder="Số thứ tự, chữ, pinyin, nghĩa" className="border border-border bg-bg rounded-xl min-w-0 p-3"
          value={query} onChange={e => { setQuery(e.target.value); setIndex(0); if (e.target.value) { setMode("all"); setLevel(""); } }} />
        <select aria-label="Bộ thẻ" className="bg-bg rounded-xl p-3 border border-border" value={mode} onChange={e => { setMode(e.target.value); setIndex(0); }}>
          <option value="extra">Thẻ bổ sung</option><option value="multi">Nhiều cách dùng</option><option value="all">Toàn bộ đề cương</option>
        </select>
        <select aria-label="Cấp đề cương" className="bg-bg rounded-xl p-3 border border-border" value={level} onChange={e => { setLevel(e.target.value); setIndex(0); }}>
          <option value="">Tất cả cấp</option>{[1,2,3,4,5,6,7].map(l => <option key={l} value={l}>{levelLabel(l)}</option>)}
        </select>
      </div>
      <p className="text-xs text-muted">Tìm kiếm trên toàn bộ đề cương, sau đó lọc theo cấp xuất hiện đầu tiên. Cấp trong ngoặc chỉ cách dùng bổ sung. Số bài theo lộ trình có thể khác cấp đề cương.</p>
      {current ? <>
        <Card key={current.serial} {...current} />
        <div className="flex flex-wrap gap-2 items-center justify-center">
          <button className="btn btn-ghost" type="button" disabled={!index} onClick={() => setIndex(index - 1)}>Thẻ trước</button>
          <span aria-live="polite">{index + 1}/{matches.length}</span>
          <button className="btn btn-ghost" type="button" disabled={index + 1 === matches.length} onClick={() => setIndex(index + 1)}>Thẻ sau</button>
        </div>
      </> : <p>Không có mục phù hợp. Hãy thử đổi bộ thẻ hoặc cấp độ.</p>}
    </>)}
  </section>;
}
