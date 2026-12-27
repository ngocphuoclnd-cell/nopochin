"use client";
import { useEffect, useRef, useState } from "react";
import { canRecord, recordOnce } from "@/lib/speech";
import { MOCK_CONFIG } from "@/lib/mockTest";
import { useDisplayZh } from "@/components/common/Tone";

export function AdvancedScope() {
  const cfg = MOCK_CONFIG[7];
  return (
    <aside className="rounded-2xl bg-primary-soft p-4 space-y-2 text-sm" data-testid="advanced-scope">
      <h2 className="font-bold text-base">HSK 7–9 · Luyện tập rút gọn</h2>
      <p>{cfg.nghe + cfg.doc + cfg.viet} câu trong {cfg.minutes} phút. Máy chấm nghe hiểu, đọc hiểu và viết ở mức sắp xếp câu, nhập chữ Hán.</p>
      <p><a className="underline" href="https://www.chinesetest.cn/HSK/7-9?lang=en" target="_blank" rel="noreferrer">Kỳ thi chính thức</a> có 91 câu, khoảng 200 phút, gồm nghe, đọc, viết, dịch và nói.</p>
      <p>Điểm luyện tập chưa đo khả năng dịch, nói hay viết bài dài. Mốc 60% không xác định bạn đỗ HSK 7, 8 hay 9.</p>
    </aside>
  );
}

const tasks = [
  {
    name: "Diễn đạt lại", prompt: "Viết lại trong 35–55 chữ Hán, giữ điều kiện và mức độ chắc chắn. 如果只看周末的销量，我们可能以为促销很成功，但整个月的收入并没有明显增加。",
    sample: "仅凭周末的销售数据，促销似乎成效显著，然而当月总收入并未明显上升。",
    accuracy: ["Giữ cả hai mốc thời gian.", "Phân biệt doanh số và thu nhập.", "Giữ cả phạm vi dữ liệu và sắc thái phỏng đoán."],
    depth: ["Xác định điều dễ bị hiểu nhầm.", "Nêu được sự đối lập.", "Chỉ rõ giới hạn của suy luận từ số liệu cuối tuần."],
    criterion: "Mức độ diễn đạt lại", feedback: ["Thử thay cấu trúc thay vì chép câu gốc.", "Đổi cách nối hai vế.", "Dùng cấu trúc mới tự nhiên mà không thêm kết luận."],
  },
  {
    criterion: "Văn phong bản dịch", feedback: ["Thay cách dịch từng chữ bằng cụm tự nhiên.", "Thống nhất thuật ngữ và cách gọi nhóm khảo sát.", "Giữ giọng báo cáo khách quan, phân biệt rõ dữ liệu với kết luận."],
    name: "Biên dịch", prompt: "Dịch sang tiếng Trung cho một báo cáo nghiên cứu. Dù số người tham gia khảo sát đã tăng gấp đôi, vẫn chưa thể kết luận rằng dịch vụ được cải thiện, bởi phần lớn phản hồi đến từ khách hàng lâu năm.",
    sample: "尽管参加调查的人数翻了一番，但由于大部分反馈来自老客户，目前尚不能断定服务已有改善。",
    accuracy: ["Kiểm tra lại con số và chủ thể.", "Đúng số lượng, cần giữ rõ mức độ dè dặt.", "翻了一番, 尚不能断定 và nguyên nhân đều được chuyển tải chính xác."],
    depth: ["Nối lại các ý rời rạc.", "Có nhượng bộ nhưng cần làm rõ quan hệ nhân quả.", "Bố cục làm rõ giới hạn của mẫu khảo sát, văn phong báo cáo tự nhiên."],
  },
  {
    criterion: "Phản biện", feedback: ["Nêu một ý kiến trái chiều.", "Giải thích vì sao ý kiến đó hợp lý.", "Đáp lại bằng chứng cứ và chỉ ra điều kiện khiến bạn đổi ý."],
    name: "Nói", prompt: "Trình bày bằng tiếng Trung trong 2 phút. Một thư viện muốn chuyển toàn bộ ngân sách sách in sang tài liệu số. Hãy bảo vệ quan điểm của bạn và trả lời một ý kiến phản đối.",
    sample: "数字资源便于检索，但设备成本可能把部分读者挡在门外。不妨先试行半年，再根据不同年龄段的借阅数据调整预算。",
    accuracy: ["Nghe lại các chỗ ngắt làm đổi nghĩa.", "Ý chính rõ, còn vấp ở thuật ngữ hoặc thanh điệu.", "Phát âm, nhịp ngắt và cách dùng từ giúp người nghe theo dõi trọn lập luận."],
    depth: ["Bổ sung lý do cho lựa chọn.", "Có ví dụ nhưng chưa phản hồi ý kiến đối lập.", "Cân nhắc cả chi phí lẫn quyền tiếp cận và đưa ra cách kiểm chứng đề xuất."],
  },
  {
    criterion: "Lập luận", feedback: ["Nêu rõ luận điểm chính.", "Nối mỗi luận cứ với một ví dụ cụ thể.", "Phân tích phản ví dụ và dùng tiêu chí đo lường để bảo vệ đề xuất."],
    name: "Viết dài", prompt: "Viết bài nghị luận 400–600 chữ Hán. Một thành phố muốn giới hạn khách du lịch để bảo tồn phố cổ. Hãy phân tích lợi ích, hệ quả đối với cư dân và đề xuất một phương án có thể đánh giá sau một năm.",
    sample: "限制客流固然有助于保护古迹，却未必能改善居民的生活。与其一刀切，不如分时预约，并跟踪商户收入和建筑损耗的变化。",
    accuracy: ["Rà lại câu thiếu chủ ngữ và lỗi dùng từ.", "Câu đúng ý nhưng liên kết đoạn hoặc thuật ngữ chưa nhất quán.", "Từ ngữ chính xác, quan hệ nhượng bộ và điều kiện rõ xuyên suốt bài."],
    depth: ["Nêu luận điểm và thêm dẫn chứng.", "Có hai góc nhìn, cần giải thích đánh đổi.", "Phản biện có căn cứ, đề xuất khả thi kèm chỉ số và mốc so sánh sau một năm."],
  },
];

function OralRecorder() {
  const [status, setStatus] = useState<"ready" | "waiting" | "recording" | "error">("ready");
  const [url, setUrl] = useState("");
  const stop = useRef<(() => void) | null>(null);
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; stop.current?.(); };
  }, []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function start() {
    if (!canRecord()) return setStatus("error");
    setStatus("waiting");
    try {
      const session = await recordOnce(120000, undefined, false);
      stop.current = session.stop;
      if (!active.current) session.stop();
      else setStatus("recording");
      const audio = await session.result;
      if (!active.current) return URL.revokeObjectURL(audio.url);
      setUrl(audio.url);
      setStatus("ready");
    } catch {
      if (active.current) setStatus("error");
    }
  }

  return <div className="space-y-2">
    <p>Bản ghi chỉ phát lại trên thiết bị, tự xóa khi rời phần luyện tập.</p>
    <button type="button" className="btn btn-ghost" disabled={status === "waiting"} onClick={() => status === "recording" ? stop.current?.() : start()}>
      {status === "recording" ? "Dừng ghi" : "Ghi âm tối đa 2 phút"}
    </button>
    {status === "error" && <p role="status">Không mở được mic. Bạn có thể nói trực tiếp và ghi lại dàn ý bên dưới.</p>}
    {url && <audio aria-label="Nghe lại bài nói" controls src={url} className="max-w-full" />}
  </div>;
}

function Rubric({ label, descriptions }: { label: string; descriptions: string[] }) {
  const dzh = useDisplayZh();
  const [rating, setRating] = useState<number>();
  return <fieldset className="min-w-0">
    <legend className="font-bold mb-1">{label}</legend>
    <div className="flex flex-wrap gap-2">
      {["1 · Cần sửa", "2 · Khá", "3 · Tốt"].map((name, i) =>
        <button type="button" key={name} aria-pressed={rating === i} onClick={() => setRating(i)}
          className={rating === i ? "btn btn-primary" : "btn btn-ghost"}>{name}</button>)}
    </div>
    <p className="mt-2" aria-live="polite">{dzh(descriptions[rating ?? 2])}</p>
  </fieldset>;
}

function PracticeTask({ task }: { task: typeof tasks[number] }) {
  const dzh = useDisplayZh();
  const [draft, setDraft] = useState("");
  const [expanded, setExpanded] = useState(false);
  return <details className="border-t border-border py-3" onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary className="cursor-pointer font-bold">{task.name}</summary>
    <div className="space-y-3 mt-3 text-sm">
      <p>{task.prompt}</p>
      {task.name === "Nói" && expanded && <OralRecorder />}
      <textarea className="w-full rounded-xl bg-bg border border-border p-3 text-base" rows={task.name === "Viết dài" ? 8 : 3}
        aria-label={task.name} lang="zh" value={draft} onChange={e => setDraft(e.target.value)} />
      <p>{draft.match(/\p{Script=Han}/gu)?.length ?? 0} chữ Hán</p>
      <details><summary className="cursor-pointer text-primary">Xem gợi ý diễn đạt</summary><p lang="zh" className="text-lg">{dzh(task.sample)}</p></details>
      <Rubric label="Độ chính xác" descriptions={task.accuracy} />
      <Rubric label="Chiều sâu" descriptions={task.depth} />
      <Rubric label={task.criterion} descriptions={task.feedback} />
    </div>
  </details>;
}

export function AdvancedPractice() {
  return <section className="card p-5 my-4" data-testid="advanced-practice">
    <h2 className="font-bold text-lg">Luyện bổ sung · Tự đánh giá</h2>
    <p className="text-muted text-sm mb-3">Chọn mức ở từng tiêu chí để xem nhận xét. Bài tự luyện không cộng vào điểm thi. Hãy sao chép bài làm trước khi chuyển màn hình.</p>
    {tasks.map(task => <PracticeTask key={task.name} task={task} />)}
  </section>;
}
