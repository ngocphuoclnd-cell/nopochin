// Service Worker NopoChin v4 — hỗ trợ học offline khi mất mạng, tự làm mới dữ liệu bài học HSK, bỏ qua xác thực Supabase & API động.
const CACHE = "nopochin-v5";
const PRECACHE = [
  "/",
  "/lo-trinh",
  "/lo-trinh/nhap-mon",
  "/giao-tiep",
  "/on-tap",
  "/doc",
  "/thi-thu",
  "/cong-cu",
  "/thong-ke",
  "/manifest.webmanifest",
  "/icon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => Promise.allSettled(PRECACHE.map((u) => cache.add(u))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function isCacheFirst(url) {
  if (url.origin === self.location.origin) {
    // Riêng dữ liệu bài học /data/hsk/ đi theo nhánh ưu tiên mạng (có lưu đệm offline) để cập nhật giáo trình tức thì
    if (url.pathname.startsWith("/data/hsk/")) return false;
    return (
      url.pathname.startsWith("/data/") ||
      url.pathname.startsWith("/_next/static/") ||
      url.pathname === "/icon.svg" ||
      url.pathname === "/manifest.webmanifest" ||
      /\.(?:woff2?|ttf|otf|png|svg|ico)$/.test(url.pathname)
    );
  }
  return (
    url.hostname === "cdn.jsdelivr.net" ||
    url.hostname === "fonts.gstatic.com" ||
    url.hostname === "fonts.googleapis.com"
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") return;
  if (url.hostname.endsWith(".supabase.co") || url.pathname.startsWith("/auth/") || url.pathname.startsWith("/api/")) return;

  if (isCacheFirst(url)) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  // Trang HTML và payload điều hướng Next.js: ưu tiên mạng, mất mạng thì dùng bản đã lưu
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE);
          const exact = await cache.match(req);
          if (exact) return exact;
          const byPath = await cache.match(url.pathname) || await cache.match(url.pathname.replace(/\/$/, "") || "/");
          if (byPath) return byPath;
          if (req.mode === "navigate") {
            const home = await cache.match("/");
            if (home) return home;
          }
          return new Response("Không có kết nối mạng và trang này chưa được lưu offline.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        }),
    );
  }
});
