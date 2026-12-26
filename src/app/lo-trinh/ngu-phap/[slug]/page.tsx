import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Target, Sigma, Lightbulb, AlertTriangle, Quote, Search } from "lucide-react";
import { GrammarQuiz } from "@/components/grammar/GrammarQuiz";
import { GrammarExamples, GrammarMistakes, GrammarText } from "@/components/grammar/GrammarDisplay";
import grammar from "@/data/grammar.json";
import { levelLabel } from "@/lib/levels";
import { keywordsForGrammar } from "@/lib/crossLinks";
import { AiSentenceCoach } from "@/components/ai/AiSentenceCoach";

export function generateStaticParams() {
  return grammar.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const g = grammar.find((x) => x.slug === slug);
  return { title: g ? `${g.title} (${g.titleZh})` : "Ngữ pháp", description: g?.focus };
}

export default async function GrammarPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = grammar.find((x) => x.slug === slug);
  if (!g) notFound();
  const sameLevel = grammar.filter((x) => x.level === g.level).sort((a, b) => a.order - b.order);
  const idx = sameLevel.findIndex((x) => x.slug === slug);
  const prev = sameLevel[idx - 1], next = sameLevel[idx + 1];
  const keywords = keywordsForGrammar(g);
  const isAlternativePair =
    g.title.includes("/") || /[”"」]\s*[与和及或跟]\s*[“"「]/.test(g.titleZh);
  const primaryPattern =
    keywords.length >= 2
      ? keywords.slice(0, 2).join(isAlternativePair ? " / " : "…")
      : (keywords[0] ?? g.titleZh);

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6 space-y-5">
      <Link href="/lo-trinh/ngu-phap" className="btn btn-ghost !py-1.5 !px-3 text-xs"><ArrowLeft size={14} /> Tất cả ngữ pháp</Link>
      <div>
        <div className="flex gap-2 text-xs">
          <span className="pill bg-primary text-on-primary">{levelLabel(g.level)}</span>
          <span className="pill bg-bg-soft text-muted">Bài {g.order}/{sameLevel.length}</span>
        </div>
        <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight mt-3"><GrammarText text={g.title} /></h1>
        <div className="han text-xl text-muted"><GrammarText text={g.titleZh} /></div>
      </div>

      <section className="rounded-2xl bg-gold-soft border border-gold/40 p-4 flex gap-3">
        <Target className="text-primary shrink-0" size={20} />
        <div><div className="text-xs font-bold uppercase tracking-wider text-primary">Trọng tâm</div><p className="mt-1"><GrammarText text={g.focus} /></p></div>
      </section>

      <section className="rounded-[24px] bg-primary text-on-primary pattern-cloud p-5">
        <div className="text-xs font-bold uppercase tracking-wider text-gold flex items-center gap-2"><Sigma size={15} /> Cấu trúc chính</div>
        <div className="mt-3 space-y-2">
          {g.structures.map((s) => <div key={s} className="han-sans text-lg md:text-xl font-semibold bg-white/10 rounded-xl px-4 py-2"><GrammarText text={s} /></div>)}
        </div>
      </section>

      <section className="card p-5">
        <div className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2"><Lightbulb size={15} /> Giải thích</div>
        <ul className="mt-3 space-y-2 list-disc list-inside">
          {g.explain.map((e, i) => <li key={i} className="han-sans"><GrammarText text={e} /></li>)}
        </ul>
      </section>

      <section className="card p-5">
        <div className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2"><Quote size={15} /> Ví dụ</div>
        <GrammarExamples examples={g.examples} />
      </section>

      {g.mistakes.length > 0 && (
        <section className="card p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2"><AlertTriangle size={15} /> Lỗi người Việt hay mắc</div>
          <GrammarMistakes mistakes={g.mistakes} />
        </section>
      )}

      {keywords.length > 0 && (
        <section className="card p-4 flex flex-wrap items-center gap-2" data-testid="grammar-vocab-links">
          <span className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1 mr-1">
            <Search size={13} /> Tra nhanh từ khóa cấu trúc:
          </span>
          {keywords.map((kw) => (
            <Link
              key={kw}
              href={`/cong-cu/tu-dien/?q=${encodeURIComponent(kw)}`}
              className="pill bg-bg border border-border hover:border-primary han-sans text-sm font-bold"
            >
              <GrammarText text={kw} />
            </Link>
          ))}
        </section>
      )}

      <GrammarQuiz slug={g.slug} quiz={g.quiz} />

      <AiSentenceCoach fixedTarget={primaryPattern} grammarTitle={g.title} defaultLevel={g.level} compact />

      <div className="flex justify-between gap-3 pt-2">
        {prev ? <Link href={`/lo-trinh/ngu-phap/${prev.slug}`} className="btn btn-ghost min-w-0 max-w-[48%]"><ArrowLeft size={16} className="shrink-0" /><span className="truncate">{prev.title}</span></Link> : <span />}
        {next && <Link href={`/lo-trinh/ngu-phap/${next.slug}`} className="btn btn-primary min-w-0 max-w-[48%]"><span className="truncate">{next.title}</span><ArrowRight size={16} className="shrink-0" /></Link>}
      </div>
    </div>
  );
}
