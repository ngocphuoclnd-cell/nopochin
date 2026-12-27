// Service Worker NopoChin v12 — hỗ trợ học offline khi mất mạng (trailingSlash chuẩn), tách kho âm thanh bền vững, Network-First cho /data/, bỏ qua Supabase & API động.
const CACHE = "nopochin-v12";
const AUDIO_CACHE = "nopochin-audio-v1";
const PRECACHE = [
  "/",
  "/lo-trinh/",
  "/lo-trinh/nhap-mon/",
  "/giao-tiep/",
  "/on-tap/",
  "/doc/",
  "/doc/tu-nhap/",
  "/thi-thu/",
  "/cong-cu/",
  "/cong-cu/tu-dien/",
  "/cong-cu/tu-dong-nghia/",
  "/thong-ke/",
  "/manifest.webmanifest",
  "/icon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE.map(async (u) => {
            const res = await fetch(u, { redirect: "follow" });
            if (res.ok && !res.redirected) await cache.put(u, res.clone());
          }),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== AUDIO_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function isCacheFirst(url) {
  if (url.origin === self.location.origin) {
    // Mọi tệp dữ liệu /data/*.json đi theo nhánh Network-First (dự phòng cache khi offline) để cập nhật học liệu tức thì
    if (url.pathname.startsWith("/data/")) return false;
    return (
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
  // The explicit pack downloader validates fresh responses and awaits its own cache writes.
  if (req.method !== "GET" || req.headers.get("X-Nopo-Offline") === "1") return;
  const url = new URL(req.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") return;
  if (url.hostname.endsWith(".supabase.co") || url.pathname.startsWith("/auth/") || url.pathname.startsWith("/api/")) return;

  if (isCacheFirst(url)) {
    const targetCache =
      url.hostname === "cdn.jsdelivr.net" && url.pathname.endsWith(".mp3")
        ? AUDIO_CACHE
        : CACHE;
    event.respondWith(
      caches.open(targetCache).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res && (res.ok || res.type === "opaque") && !res.redirected) cache.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  const isRsc = req.headers.get("RSC") === "1" || url.searchParams.has("_rsc");

  // Trang HTML, RSC payload và /data/*.json: ưu tiên mạng, mất mạng thì dùng bản đã lưu
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok && !res.redirected) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE);
          const exact = await cache.match(req);
          if (exact) return exact;
          if (isRsc) return Response.error();

          const normSlash = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
          const noSlash = url.pathname.replace(/\/$/, "") || "/";
          const byPath =
            (await cache.match(normSlash, { ignoreSearch: true })) ||
            (await cache.match(url.pathname, { ignoreSearch: true })) ||
            (await cache.match(noSlash, { ignoreSearch: true }));
          if (byPath) return byPath;

          return new Response(
            "<!doctype html><html lang=\"vi\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Offline · NopoChin</title></head><body style=\"font-family:system-ui,sans-serif;padding:3rem 1.5rem;max-width:480px;margin:auto;text-align:center\"><h1>Đang ngoại tuyến</h1><p>Không có kết nối mạng và trang này chưa được tải sẵn offline. Hãy mở Cài đặt → Tải dữ liệu học offline khi có mạng.</p><a href=\"/\" style=\"display:inline-block;margin-top:1rem;padding:.6rem 1.2rem;background:#8e1f2b;color:#fff;border-radius:999px;text-decoration:none\">Về trang chủ</a></body></html>",
            {
              status: 503,
              headers: { "Content-Type": "text/html; charset=utf-8" },
            },
          );
        }),
    );
  }
});
