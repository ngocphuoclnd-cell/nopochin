import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import grammar from "@/data/grammar.json";
import readings from "@/data/reading-index.json";
import dialogues from "@/data/dialogues-index.json";
import { STARTER_DAYS } from "@/lib/starterCourse";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const entry = (path: string, priority = 0.7, changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] = "weekly"): MetadataRoute.Sitemap[number] => {
    const norm = !path || path === "/" ? "/" : path.endsWith("/") ? path : `${path}/`;
    return {
      url: `${SITE_URL}${norm}`,
      lastModified: now,
      changeFrequency,
      priority,
    };
  };

  const core: MetadataRoute.Sitemap = [
    entry("", 1.0, "daily"),
    entry("/lo-trinh", 0.9),
    entry("/lo-trinh/nhap-mon", 0.92),
    entry("/giao-tiep", 0.9),
    entry("/on-tap", 0.9),
    entry("/doc", 0.9),
    entry("/doc/tu-nhap", 0.88),
    entry("/thi-thu", 0.9),
    entry("/lo-trinh/ngu-phap", 0.9),
    entry("/cong-cu", 0.85),
    entry("/thong-ke", 0.75),
    entry("/cong-cu/bang-pinyin", 0.8, "monthly"),
    entry("/cong-cu/luyen-thanh-dieu", 0.8, "monthly"),
    entry("/cong-cu/cap-am", 0.8, "monthly"),
    entry("/cong-cu/so-dem", 0.8, "monthly"),
    entry("/cong-cu/bo-thu", 0.85, "monthly"),
    entry("/cong-cu/tro-ly-ai", 0.88, "monthly"),
    entry("/cong-cu/tu-dong-nghia", 0.86, "monthly"),
    entry("/cong-cu/luyen-viet", 0.8, "monthly"),
    entry("/cong-cu/tu-dien", 0.85, "monthly"),
    entry("/cong-cu/shadowing", 0.8, "monthly"),
    entry("/hoc-lieu", 0.6, "monthly"),
    entry("/gioi-thieu", 0.5, "monthly"),
    entry("/ban-quyen", 0.4, "yearly"),
  ];

  const hskRoutes: MetadataRoute.Sitemap = [1, 2, 3, 4, 5, 6, 7].flatMap((lv) => [
    entry(`/lo-trinh/hsk/${lv}`, 0.85),
    entry(`/lo-trinh/hsk/${lv}/hoc`, 0.75),
    entry(`/lo-trinh/hsk/${lv}/bai-tap`, 0.75),
    entry(`/lo-trinh/hsk/${lv}/vuot-cap`, 0.7),
    entry(`/lo-trinh/hsk/${lv}/kiem-tra`, 0.7),
  ]);

  const starterRoutes = STARTER_DAYS.map((d) => entry(`/lo-trinh/nhap-mon/${d.day}`, 0.85, "monthly"));
  const grammarRoutes = grammar.map((g) => entry(`/lo-trinh/ngu-phap/${g.slug}`, 0.75, "monthly"));
  const readingRoutes = readings.map((r) => entry(`/doc/${r.slug}`, 0.75, "monthly"));
  const dialogueRoutes = dialogues.map((d) => entry(`/giao-tiep/${d.slug}`, 0.8, "monthly"));

  return [...core, ...starterRoutes, ...hskRoutes, ...grammarRoutes, ...readingRoutes, ...dialogueRoutes];
}
