import Link from "next/link";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 group" aria-label="NopoChin - Trang chủ">
      <span className="relative grid place-items-center w-10 h-10 rounded-xl bg-primary text-on-primary shadow-sm rotate-[-4deg] group-hover:rotate-0 transition-transform">
        <span className="han text-xl font-bold leading-none text-gold">诺</span>
        <span className="absolute inset-[3px] rounded-[9px] border border-gold/50" />
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block text-xl font-extrabold tracking-tight text-ink">
            Nopo<span className="text-primary">Chin</span><span className="text-gold">.</span>
          </span>
          <span className="text-[10px] font-semibold tracking-[0.18em] text-muted uppercase hidden sm:block">Học tiếng Trung · HSK 3.0</span>
        </span>
      )}
    </Link>
  );
}
