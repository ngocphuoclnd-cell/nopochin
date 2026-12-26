"use client";
import { useMemo, useState } from "react";
import { ExternalLink, Search } from "lucide-react";

interface Item { title: string; url: string; group: string; level: string; format: string; desc: string }

export function ResourceLibrary({ items }: { items: Item[] }) {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("");
  const [format, setFormat] = useState("");
  const groups = useMemo(() => [...new Set(items.map((i) => i.group))], [items]);
  const formats = useMemo(() => [...new Set(items.map((i) => i.format))], [items]);
  const list = items.filter((i) =>
    (!group || i.group === group) && (!format || i.format === format) &&
    (!q || (i.title + i.desc).toLowerCase().includes(q.toLowerCase())),
  );

  return (
    <div className="space-y-4">
      <div className="card p-3 flex flex-col md:flex-row gap-2">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm học liệu…" className="w-full rounded-xl border border-border bg-bg pl-9 pr-3 py-2 outline-none focus:border-primary" />
        </div>
        <select aria-label="Lọc theo nhóm học liệu" value={group} onChange={(e) => setGroup(e.target.value)} className="rounded-xl border border-border bg-bg px-3 py-2">
          <option value="">Tất cả nhóm</option>
          {groups.map((g) => <option key={g}>{g}</option>)}
        </select>
        <select aria-label="Lọc theo định dạng" value={format} onChange={(e) => setFormat(e.target.value)} className="rounded-xl border border-border bg-bg px-3 py-2">
          <option value="">Mọi định dạng</option>
          {formats.map((f) => <option key={f}>{f}</option>)}
        </select>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {list.map((i) => (
          <a key={i.url} href={i.url} target="_blank" rel="noopener noreferrer" className="card p-5 hover:shadow-md hover:-translate-y-0.5 transition flex flex-col">
            <div className="flex gap-2 flex-wrap text-[11px]">
              <span className="pill bg-primary-soft text-primary">{i.group}</span>
              <span className="pill bg-bg-soft text-muted">{i.format}</span>
              <span className="pill bg-gold-soft">{i.level}</span>
            </div>
            <div className="font-bold mt-3 flex items-start gap-1.5">{i.title} <ExternalLink size={13} className="text-muted shrink-0 mt-1" /></div>
            <p className="text-sm text-muted mt-1">{i.desc}</p>
          </a>
        ))}
      </div>
      {!list.length && <div className="text-muted">Không có học liệu phù hợp.</div>}
    </div>
  );
}
