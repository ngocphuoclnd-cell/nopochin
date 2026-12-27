const OFFLINE_CACHE_NAME = "nopochin-v12";
const OFFLINE_URLS = [
  "/data/hsk/1.json",
  "/data/hsk/2.json",
  "/data/hsk/3.json",
  "/data/chars.json",
  "/data/s2t.json",
  "/data/syllables.json",
  "/data/sentences.json",
  "/data/mock-src.json",
  "/data/syllabus.json",
  "/data/dict-core.json",
  "/",
  "/lo-trinh/",
  "/lo-trinh/nhap-mon/",
  "/lo-trinh/ngu-phap/",
  "/lo-trinh/hsk/1/",
  "/lo-trinh/hsk/1/hoc/",
  "/lo-trinh/hsk/1/bai-tap/",
  "/lo-trinh/hsk/2/",
  "/lo-trinh/hsk/2/hoc/",
  "/lo-trinh/hsk/2/bai-tap/",
  "/lo-trinh/hsk/3/",
  "/lo-trinh/hsk/3/hoc/",
  "/lo-trinh/hsk/3/bai-tap/",
  "/giao-tiep/",
  "/giao-tiep/chao-hoi/",
  "/giao-tiep/gioi-thieu/",
  "/on-tap/",
  "/doc/",
  "/doc/tu-nhap/",
  "/doc/hsk1-01-ni-hao/",
  "/doc/hsk1-02-wo-de-jia/",
  "/thi-thu/",
  "/cong-cu/",
  "/cong-cu/tu-dien/",
  "/cong-cu/bang-pinyin/",
  "/cong-cu/luyen-thanh-dieu/",
  "/cong-cu/cap-am/",
  "/cong-cu/so-dem/",
  "/cong-cu/luyen-viet/",
  "/cong-cu/bo-thu/",
  "/cong-cu/shadowing/",
  "/cong-cu/tro-ly-ai/",
  "/cong-cu/tu-dong-nghia/",
];

// Each Next build uses new hashed assets. Read the actual HTML for every route,
// including client components referenced by the embedded Flight payload.
export function pageAssets(html: string): string[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const urls = new Set<string>();
  const add = (raw: string) => {
    const url = new URL(raw, location.origin);
    if (url.origin === location.origin && url.pathname.startsWith("/_next/static/")) {
      urls.add(url.pathname + url.search);
    }
  };
  for (const el of doc.querySelectorAll('script[src],link[rel="stylesheet"],link[rel="preload"],link[rel="modulepreload"]')) {
    const path = el.getAttribute("src") || el.getAttribute("href");
    if (path) add(path);
  }
  for (const match of html.matchAll(/(?:\/_next\/)?static\/(?:immutable\/)?(?:chunks|css|media)\/[\w./%~-]+\.(?:js|css|woff2?)(?:\?[\w=.-]+)?/g)) {
    add(match[0].startsWith("/") ? match[0] : "/_next/" + match[0]);
  }
  if (![...urls].some(url => /\.js(\?|$)/.test(url))) throw new Error("Missing page scripts");
  return [...urls];
}

export async function saveOfflinePack(progress: (percent: number) => void) {
  if (!("caches" in window) || !("serviceWorker" in navigator)) throw new Error("Offline unavailable");
  const sw = navigator.serviceWorker;
  if (!sw.controller) {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        sw.removeEventListener("controllerchange", ready);
        reject(new Error("Service worker unavailable"));
      }, 20000);
      function ready() {
        window.clearTimeout(timer);
        resolve();
      }
      sw.addEventListener("controllerchange", ready, { once: true });
    });
  }
  const controller = sw.controller;
  if (!controller) throw new Error("No controller");
  const cache = await caches.open(OFFLINE_CACHE_NAME);
  const assets = new Set<string>();
  const fonts = new Set<string>();
  const download = async (url: string) => {
    // Font URLs are content-hashed. A second download can reuse the existing files.
    if (fonts.has(url) && await cache.match(url)) return;
    const response = await fetch(url, { cache: "no-store", redirect: "error",
      headers: { "X-Nopo-Offline": "1" }, signal: AbortSignal.timeout(30000) });
    if (!response.ok || response.redirected) throw new Error(url);
    if (url.endsWith("/")) {
      for (const path of pageAssets(await response.clone().text())) assets.add(path);
    } else if (/\.css(\?|$)/.test(url)) {
      if (!response.headers.get("content-type")?.includes("text/css")) throw new Error(url);
      // Next preloads only a few subsets. Han characters can select other subsets at runtime.
      const css = await response.clone().text();
      for (const match of css.matchAll(/url\(\s*["']?([^"')\s]+\.woff2?(?:\?[^"')\s]*)?)["']?\s*\)/gi)) {
        const font = new URL(match[1], response.url);
        if (font.origin === location.origin && font.pathname.startsWith("/_next/static/")) {
          fonts.add(font.pathname + font.search);
        }
      }
    } else if (url.endsWith(".json")) {
      const data = await response.clone().json();
      const level = url.match(/\/hsk\/(\d+)\.json$/)?.[1];
      if (!data || (level && (data.level !== Number(level) || !data.lessons?.length))) throw new Error(url);
    } else if (/\.m?js(\?|$)/.test(url) && !response.headers.get("content-type")?.includes("javascript")) {
      throw new Error(url);
    }
    await cache.put(url, response);
  };
  async function batch(urls: string[], from: number, to: number) {
    for (let i = 0; i < urls.length; i += 5) {
      await Promise.all(urls.slice(i, i + 5).map(download));
      progress(from + Math.floor((to - from) * Math.min(i + 5, urls.length) / urls.length));
    }
  }
  await batch(OFFLINE_URLS, 0, 45);
  await batch([...assets], 45, 70);
  await batch([...fonts].filter(path => !assets.has(path)), 70, 99);
  // Also load the lazy pronunciation module used when the learner enables ruby.
  await import("pinyin-pro");
  const saved = new Set((await cache.keys()).map(req => req.url));
  if (controller !== sw.controller || [...OFFLINE_URLS, ...assets, ...fonts].some(path => !saved.has(new URL(path, location.origin).href))) {
    throw new Error("Incomplete offline pack");
  }
}
