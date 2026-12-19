# NopoChin — Học tiếng Trung HSK 3.0 cho người Việt (v2.0)

Web app học tiếng Trung miễn phí theo chuẩn **HSK 3.0** (cấp 1–6 và 7–9): **10.057 từ vựng (100% có nghĩa tiếng Việt)** kèm âm Hán Việt, **100% câu ví dụ toàn bộ HSK 1–9 có dịch tiếng Việt**, ôn tập thông minh **FSRS**, **24 tình huống giao tiếp đời sống & công sở** (có nhập vai nhận dạng giọng nói), **95 điểm ngữ pháp HSK 1–6**, **24 bài đọc phân cấp HSK 1–9**, **thi thử HSK 1–6 có tính giờ**, **bảng 60 bộ thủ cốt lõi & trắc nghiệm chiết tự**, bộ lọc đối chiếu HSK 2.0, luyện thanh điệu, cặp âm dễ nhầm, số đếm, luyện viết chữ Hán, in vở ô 米字格, từ điển Trung–Việt 122.452 mục, học **Offline (PWA)** và **đồng bộ đa thiết bị (Supabase)**.

- **Công nghệ:** Next.js 16 (App Router, SSG), React 19, TypeScript, Tailwind CSS v4, Zustand (`localStorage` + đồng bộ Supabase + sao lưu JSON), `ts-fsrs` v6, `hanzi-writer`, `pinyin-pro`, Service Worker PWA.
- **Lưu tiến độ & Đồng bộ đa thiết bị (Giai đoạn 2):** Kiến trúc **Offline-first** — dữ liệu luôn ghi tức thì vào `localStorage` (`0ms`) và tự động hợp nhất 2 chiều không mất dữ liệu (`src/lib/syncMerge.ts`) lên **Supabase Postgres** (bảo vệ bằng Row Level Security tại `supabase/migrations/`). Khi chưa đăng nhập hoặc mất mạng, toàn bộ tính năng học vẫn hoạt động bình thường.

## Chạy trên máy

> Trên Windows PowerShell bị chặn `npm.ps1`, hãy dùng `npm.cmd` / `npx.cmd`.

```powershell
npm.cmd install
npm.cmd run data:fetch      # tải dữ liệu mở về data-raw/ (~70 MB, chỉ cần khi build lại từ nguồn gốc)
npm.cmd run data:build      # tạo public/data/*.json (hsk 1..7, chars, syllables, dict, dict-core, sentences)
npm.cmd run content:build   # xử lý bài đọc, ngữ pháp, giao tiếp & nguồn đề thi thử (mock-src.json)
npm.cmd run data:validate   # kiểm tra độ phủ và tính toàn vẹn dữ liệu
npm.cmd run dev             # http://localhost:3000
```

## Kiểm thử & build

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test            # unit test (Vitest)
npm.cmd run build           # dựng sẵn toàn bộ trang tĩnh (Next.js SSG)
npx.cmd playwright test     # E2E trên bản build (tự chạy next start ở cổng 4173)
```

## Cấu trúc thư mục

```
content/            nội dung tự soạn: reading/*.json, grammar/*.json, dialogues/*.json, example-vi.json, resources.json
scripts/            fetch-sources, build-data, build-content, validate-data
public/             sw.js (PWA offline), manifest.webmanifest, icon.svg, data/*.json
src/app/            các route App Router + sitemap.ts, robots.ts, opengraph-image.tsx
src/components/     flashcard, quiz, mock, dialogue, roadmap, review, reader, tools, grammar, stats, print, layout
src/lib/            pinyin, srs, quiz, mockTest, numbers, minimalPairs, todayPlan, stats, tts, speech, dict, data
src/store/          tiến độ người học (Zustand + localStorage + backup/restore)
tests/              unit (Vitest) và e2e (Playwright: desktop Chrome + mobile Pixel 7)
```

## Thêm nội dung

- **Bài đọc:** thêm file `content/reading/<slug>.json` rồi chạy `npm.cmd run content:build`.
- **Giao tiếp:** thêm file `content/dialogues/NN-slug.json` rồi chạy `npm.cmd run content:build`.
- **Bản dịch câu ví dụ:** cập nhật `content/example-vi.json` rồi chạy `npm.cmd run data:build`.
- **Ngữ pháp:** thêm phần tử vào `content/grammar/hsk*.json` rồi chạy `npm.cmd run content:build`.
- **Học liệu:** sửa `content/resources.json` (chỉ đưa nguồn miễn phí, hợp pháp).

> ⚠️ Thư mục `tai-lieu-tham-khao/` và `docs/knowledge/` (ghi chú nghiên cứu riêng tư) đã được chặn trong `.gitignore`. **Tuyệt đối không** đưa tài liệu khóa học có bản quyền lên git hay lên web.

## Đưa lên GitHub & Deploy Vercel (miễn phí)

Repo đã được commit sẵn bản **`NopoChin v1.0`**. Bạn chỉ cần làm 3 bước sau:

1. **Tạo repo trống trên GitHub:**
   - Đăng nhập GitHub (`ngocphuoclnd@gmail.com`) → bấm **New repository**.
   - Đặt tên repo là `nopochin`, để trống (không tick Add a README / .gitignore) → bấm **Create repository**.

2. **Đẩy code từ máy lên GitHub:**
   ```powershell
   cd "d:\Nopo land\Nopo_chin"
   git branch -M main
   git remote add origin https://github.com/<ten-tai-khoan-github>/nopochin.git
   git push -u origin main
   ```
   *(Git Credential Manager trên Windows sẽ mở trình duyệt để bạn bấm xác nhận đăng nhập GitHub).*

3. **Deploy lên Vercel:**
   - Vào https://vercel.com → chọn **Continue with GitHub**.
   - Bấm **Add New… → Project** → chọn repo `nopochin` → bấm **Import**.
   - Giữ nguyên cấu hình mặc định (Framework Preset: **Next.js**) và bấm **Deploy**. Dữ liệu trong `public/data` và `src/data` đã được đóng gói sẵn nên Vercel build hoàn tất chỉ trong ~1 phút.
   - *(Tùy chọn)* Sau khi có tên miền chính thức, bạn có thể thêm biến môi trường `NEXT_PUBLIC_SITE_URL=https://<ten-mien-cua-ban>` trong Vercel Project Settings để `sitemap.xml` và thẻ chia sẻ Open Graph dùng đúng tên miền đó.

## Bản quyền dữ liệu

Xem chi tiết tại trang `/ban-quyen`. Từ điển phái sinh từ CVDICT / CC-CEDICT được phân phối theo giấy phép **CC BY-SA 4.0**.
