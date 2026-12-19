import type { Metadata } from "next";

export const metadata: Metadata = { title: "Nguồn dữ liệu & bản quyền" };

const SOURCES = [
  { name: "Complete HSK Vocabulary", by: "Yanis Zafirópulos (drkameleon)", license: "MIT", url: "https://github.com/drkameleon/complete-hsk-vocabulary", use: "Danh sách từ vựng HSK 2.0 & 3.0, pinyin, lượng từ, tần suất." },
  { name: "CVDICT – Từ điển Trung–Việt", by: "Phong Phan (ph0ngp), dựa trên CC-CEDICT", license: "CC BY-SA 4.0", url: "https://github.com/ph0ngp/CVDICT", use: "Nghĩa tiếng Việt của từ và từ điển tra cứu. Dữ liệu từ điển phái sinh trên NopoChin cũng được chia sẻ theo CC BY-SA 4.0." },
  { name: "CC-CEDICT", by: "MDBG & cộng đồng", license: "CC BY-SA 4.0", url: "https://cc-cedict.org/", use: "Nghĩa tiếng Anh dự phòng." },
  { name: "Hán Việt Tự Điển – Thiều Chửu", by: "Thiều Chửu (Nguyễn Hữu Kha); bản số hóa: catusf/tudien", license: "Phạm vi công cộng / CC0", url: "https://github.com/catusf/tudien", use: "Âm Hán Việt và nghĩa gốc của chữ." },
  { name: "Unicode Unihan Database", by: "Unicode, Inc.", license: "Unicode License", url: "https://www.unicode.org/charts/unihan.html", use: "Âm Hán Việt dự phòng, cách đọc phổ biến của chữ." },
  { name: "Make Me a Hanzi", by: "Shaunak Kishore", license: "Arphic Public License / LGPL", url: "https://github.com/skishore/makemeahanzi", use: "Bộ thủ, cấu tạo và gợi ý tự nguyên của chữ." },
  { name: "Hanzi Writer & hanzi-writer-data", by: "David Chanin", license: "MIT / Arphic Public License", url: "https://hanziwriter.org/", use: "Animation thứ tự nét và luyện viết." },
  { name: "Tatoeba", by: "Cộng đồng Tatoeba", license: "CC BY 2.0 FR", url: "https://tatoeba.org/", use: "Câu ví dụ song ngữ và câu luyện shadowing." },
  { name: "ts-fsrs", by: "Open Spaced Repetition", license: "MIT", url: "https://github.com/open-spaced-repetition/ts-fsrs", use: "Thuật toán lặp lại ngắt quãng FSRS." },
  { name: "pinyin-pro", by: "zh-lx", license: "MIT", url: "https://github.com/zh-lx/pinyin-pro", use: "Chuyển chữ Hán sang pinyin cho câu ví dụ và bài đọc." },
  { name: "MP3 Chinese Pinyin Sound", by: "Davin Fifield & cộng đồng", license: "Unlicense / Phạm vi công cộng", url: "https://github.com/davinfifield/mp3-chinese-pinyin-sound", use: "Bộ âm thanh Pinyin giọng chuẩn phổ thông cố định cho Bảng Pinyin và khóa Nhập môn 7 ngày." },
];

export default function LicensePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 pt-8 space-y-6">
      <div>
        <h1 className="text-4xl font-extrabold tracking-tight">Nguồn dữ liệu & bản quyền</h1>
        <p className="text-muted mt-2">NopoChin được xây dựng trên các dữ liệu mở dưới đây. Xin cảm ơn các tác giả và cộng đồng. Bài đọc, bài ngữ pháp và mẹo phát âm trên NopoChin do NopoChin tự biên soạn.</p>
      </div>
      <div className="card divide-y divide-border">
        {SOURCES.map((s) => (
          <div key={s.name} className="p-4 grid md:grid-cols-[1fr_auto] gap-2">
            <div>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-bold hover:text-primary">{s.name}</a>
              <div className="text-xs text-muted">{s.by}</div>
              <div className="text-sm mt-1">{s.use}</div>
            </div>
            <span className="pill bg-gold-soft h-fit">{s.license}</span>
          </div>
        ))}
      </div>
      <p className="text-sm text-muted">Bảng Pinyin và khóa Nhập môn sử dụng bản thu âm tiết chuẩn cố định kết hợp giọng đọc Neural của trình duyệt/hệ điều hành (Web Speech API) cho câu dài và chế độ ngoại tuyến.</p>
    </div>
  );
}
