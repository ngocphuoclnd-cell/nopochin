import Link from "next/link";

export function RoadmapTabs({ active }: { active: "starter" | "vocab" | "grammar" }) {
  const tabs = [
    { k: "starter", href: "/lo-trinh/nhap-mon", label: "Nhập môn (7 ngày)" },
    { k: "vocab", href: "/lo-trinh", label: "Từ vựng HSK" },
    { k: "grammar", href: "/lo-trinh/ngu-phap", label: "Ngữ pháp" },
  ];
  return (
    <div className="inline-flex p-1 rounded-2xl bg-surface border border-border shrink-0">
      {tabs.map((t) => (
        <Link
          key={t.k}
          href={t.href}
          className={`px-4 py-2 rounded-xl text-sm font-bold transition ${active === t.k ? "bg-primary text-on-primary" : "text-muted hover:text-ink"}`}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
