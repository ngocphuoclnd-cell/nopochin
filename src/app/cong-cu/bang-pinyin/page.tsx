import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PinyinChart } from "@/components/tools/PinyinChart";
import { ToneContour } from "@/components/tools/ToneContour";
import { MouthDiagram } from "@/components/starter/MouthDiagram";
import { SpeakButton } from "@/components/common/SpeakButton";

export const metadata: Metadata = { title: "Bảng pinyin & phát âm" };

const TONES = [
  { t: 1, hz: "妈", mark: "mā", name: "Thanh 1 – cao bằng (55)", vn: "Giống thanh ngang của tiếng Việt nhưng cao hơn và giữ đều, như khi ngân nga “aaa” ở giọng cao.", ex: "妈 mā – mẹ" },
  { t: 2, hz: "麻", mark: "má", name: "Thanh 2 – lên (35)", vn: "Gần thanh sắc: từ trung bình đi lên cao, như khi hỏi lại “Hả?” đầy ngạc nhiên.", ex: "麻 má – tê, gai" },
  { t: 3, hz: "马", mark: "mǎ", name: "Thanh 3 – xuống rồi lên (214)", vn: "Gần thanh hỏi nhưng trầm hơn. Trong câu, thường chỉ đọc nửa đầu (trầm xuống) — gọi là “nửa thanh 3”.", ex: "马 mǎ – con ngựa" },
  { t: 4, hz: "骂", mark: "mà", name: "Thanh 4 – xuống mạnh (51)", vn: "Từ cao rơi nhanh xuống thấp, dứt khoát, như khi ra lệnh “Đi!”. Đừng đọc thành thanh nặng của tiếng Việt (bị tắc họng).", ex: "骂 mà – mắng" },
  { t: 5, hz: "吗", mark: "ma", name: "Thanh nhẹ (khinh thanh)", vn: "Đọc ngắn, nhẹ, không nhấn. Thường gặp ở trợ từ (吗, 呢, 了) và âm tiết thứ hai của từ lặp (妈妈).", ex: "吗 ma – (trợ từ hỏi)" },
];

const TIPS = [
  { title: "zh · ch · sh · r (âm cong lưỡi)", body: "Cong đầu lưỡi lên chạm phần lợi cứng phía sau răng trên. zh ≈ “tr” Việt nhưng cong hơn và không bật hơi; ch = zh + bật hơi mạnh; sh ≈ “s” Việt (miền Bắc hay đọc sai thành “x”); r ≈ “r” nhẹ, rung ít, gần “j” trong “pleasure”." },
  { title: "z · c · s (âm đầu lưỡi thẳng)", body: "Lưỡi thẳng, đặt sau răng cửa dưới. z ≈ “ch” nhẹ không bật hơi (như “dz”); c = z + bật hơi mạnh (“ts”); s ≈ “x” Việt. Đừng nhầm c với “k”!" },
  { title: "j · q · x (âm mặt lưỡi)", body: "Mặt lưỡi áp lên ngạc cứng, môi dẹt như cười. j ≈ “ch” Việt mềm; q = j + bật hơi (giống “ch” bật mạnh); x ≈ “x” Việt nhưng mặt lưỡi cao hơn. Chỉ đi với i và ü (viết là u: ju, qu, xu = jü, qü, xü)." },
  { title: "Bật hơi: b/p, d/t, g/k", body: "Tiếng Trung phân biệt bằng bật hơi, không phải vô thanh/hữu thanh. b ≈ “p” Việt (không bật hơi), p = “p” bật hơi mạnh (đặt tờ giấy trước miệng sẽ rung). d ≈ “t” Việt, t = “th” Việt. g ≈ “c/k” Việt, k = “kh” nhưng không xát." },
  { title: "ü và e", body: "ü: tròn môi như đọc “u” nhưng lưỡi ở vị trí “i” — gần “uy” đọc liền. e: không phải “e” Việt mà gần “ơ” kéo về sau họng (饿 è ≈ “ơ”). ie, üe đọc là “iê”, “uyê”." },
  { title: "-n và -ng cuối", body: "an ≈ “an”, ang ≈ “ang”, nhưng en ≈ “ân”, eng ≈ “âng”, in ≈ “in”, ing ≈ “inh”, ong ≈ “ung”. Người Việt hay lẫn in/ing và en/eng — nghe kỹ trong bảng dưới." },
];

const SANDHI = [
  ["3 + 3 → 2 + 3", "你好 nǐ hǎo đọc thành ní hǎo. 很好 hěn hǎo → hén hǎo."],
  ["不 bù + thanh 4 → bú", "不是 bù shì → bú shì; 不要 → bú yào. Trước thanh 1, 2, 3 vẫn là bù."],
  ["一 yī + thanh 4 → yí", "一个 yí gè, 一样 yí yàng. Trước thanh 1, 2, 3 → yì: 一天 yì tiān. Khi đếm số hoặc đứng cuối vẫn là yī."],
  ["Nửa thanh 3", "Thanh 3 đứng trước thanh 1, 2, 4, nhẹ chỉ đọc phần trầm xuống: 老师 lǎo shī → “lảo” trầm, không vòng lên."],
];

export default function PinyinPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 space-y-10">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Phát âm chuẩn ngay từ đầu</div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-2">Bảng pinyin & thanh điệu</h1>
        <p className="text-muted mt-2 max-w-3xl">Phát âm sai từ đầu rất khó sửa về sau. Hãy dành 2–3 ngày đầu luyện kỹ 4 thanh điệu và các cặp âm dễ nhầm. Bấm vào bất kỳ ô nào trong bảng để nghe 4 thanh của âm tiết đó.</p>
        <div className="mt-4 rounded-2xl bg-gold-soft border border-gold/40 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm">
            <b className="text-primary">Bạn mới học từ số 0?</b> Đừng tự bơi một mình trong bảng 400 âm — hãy học từng bước theo khóa <b>7 Ngày Nhập Môn</b>.
          </div>
          <Link href="/lo-trinh/nhap-mon/" className="btn btn-primary !py-2 !px-4 text-xs">
            Vào khóa 7 Ngày Nhập Môn <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      <section className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {TONES.map((t, idx) => (
          <div key={t.t} className={`card p-4 ${idx === 4 ? "sm:col-span-2 lg:col-span-1" : ""}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className={`text-3xl font-extrabold t${t.t}`}>{t.mark}</span>
                <SpeakButton text={t.hz} />
              </div>
              <ToneContour tones={[t.t]} width={64} height={44} />
            </div>
            <div className="font-bold text-sm mt-2">{t.name}</div>
            <p className="text-xs text-muted mt-1">{t.vn}</p>
            <div className="text-xs mt-2 han-sans font-medium">{t.ex}</div>
          </div>
        ))}
      </section>

      <PinyinChart />

      <MouthDiagram initial="zhchsh" />

      <section className="grid md:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h2 className="text-2xl font-extrabold">Mẹo phát âm cho người Việt</h2>
          {TIPS.map((t) => (
            <details key={t.title} className="card p-4 group" open={t.title.startsWith("zh")}>
              <summary className="font-bold cursor-pointer list-none flex justify-between items-center">{t.title}<span className="text-muted group-open:rotate-45 transition text-xl leading-none">+</span></summary>
              <p className="text-sm text-muted mt-2">{t.body}</p>
            </details>
          ))}
        </div>
        <div className="space-y-3">
          <h2 className="text-2xl font-extrabold">Quy tắc biến điệu</h2>
          {SANDHI.map(([rule, ex]) => (
            <div key={rule} className="card p-4">
              <div className="font-bold text-primary">{rule}</div>
              <p className="text-sm text-muted mt-1 han-sans">{ex}</p>
            </div>
          ))}
          <div className="rounded-2xl bg-gold-soft p-4 text-sm">
            <b>Quy tắc đặt dấu thanh:</b> đặt trên a hoặc e nếu có; với “ou” đặt trên o; còn lại đặt trên nguyên âm cuối (guǐ, liù). Khi gõ trên máy, dùng số: <span className="kbd">hao3</span> = hǎo, <span className="kbd">lv4</span> = lǜ.
          </div>
        </div>
      </section>
    </div>
  );
}
