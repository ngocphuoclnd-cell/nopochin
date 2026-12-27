import Link from "next/link";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-1.5 sm:gap-2.5 group shrink-0">
      <span aria-hidden="true" className="relative grid place-items-center w-7 h-7 sm:w-10 sm:h-10 rounded-xl bg-primary text-on-primary shadow-sm rotate-[-4deg] group-hover:rotate-0 transition-transform">
        <span className="han text-sm sm:text-xl font-bold leading-none text-gold">诺</span>
        <span className="absolute inset-[3px] rounded-[9px] border border-gold/50" />
      </span>
      {!compact && (
        <span className="leading-tight max-[355px]:hidden">
          <span className="block text-[15px] sm:text-xl font-extrabold tracking-tight text-ink">
            Nopo<span className="text-primary">Chin</span><span className="text-gold">.</span>
          </span>
          <span className="text-[10px] font-semibold tracking-[0.18em] text-muted uppercase hidden sm:block">Học tiếng Trung · HSK 3.0</span>
        </span>
      )}
      <span className="sr-only">{compact ? "NopoChin" : <span className="min-[356px]:hidden">NopoChin</span>} Trang chủ</span>
    </Link>
  );
}
