import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Noto_Serif_SC, Noto_Sans_SC } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { MobileNav } from "@/components/layout/MobileNav";
import { ClientEffects } from "@/components/layout/ClientEffects";
import { FloatingTools } from "@/components/layout/FloatingTools";
import { SwRegister } from "@/components/layout/SwRegister";
import { CloudSyncEffects } from "@/components/auth/CloudSyncEffects";
import { AccountModal } from "@/components/auth/AccountModal";
import { Onboarding } from "@/components/home/Onboarding";
import { SITE_URL } from "@/lib/site";

const vn = Be_Vietnam_Pro({ subsets: ["latin", "latin-ext", "vietnamese"], weight: ["400", "500", "600", "700", "800"], variable: "--font-vn", display: "swap" });
const hanSerif = Noto_Serif_SC({ weight: "variable", variable: "--font-han-serif", display: "swap", preload: false });
const hanSans = Noto_Sans_SC({ weight: "variable", variable: "--font-han-sans", display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "./" },
  title: { default: "NopoChin — Học tiếng Trung HSK cho người Việt", template: "%s · NopoChin" },
  description: "Lộ trình HSK 3.0 từ con số 0 đến HSK 9 (C1–C2): 10.057 từ có Hán Việt, ôn tập FSRS, 110 ngữ pháp, Phòng Đọc Mở 122k từ, phân biệt từ đồng nghĩa, 4 xưởng AI viết luận & biên dịch, thi thử HSK 1–9 — miễn phí.",
  applicationName: "NopoChin",
  keywords: ["học tiếng Trung", "HSK", "HSK 3.0", "thi thử HSK", "flashcard tiếng Trung", "Hán Việt", "pinyin", "chữ Hán"],
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg" },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: "NopoChin",
    title: "NopoChin — Học tiếng Trung HSK 3.0 cho người Việt",
    description: "10.057 từ vựng HSK 1–9 kèm Hán Việt, ôn tập FSRS, giao tiếp tình huống, đọc hiểu phân cấp và thi thử HSK có tính giờ.",
  },
  twitter: {
    card: "summary_large_image",
    title: "NopoChin — Học tiếng Trung HSK 3.0 cho người Việt",
    description: "10.057 từ vựng HSK 1–9 kèm Hán Việt, ôn tập FSRS, giao tiếp tình huống, đọc hiểu phân cấp và thi thử HSK có tính giờ.",
  },
};

export const viewport: Viewport = { themeColor: "#8E1F2B", width: "device-width", initialScale: 1 };

const THEME_INIT_SCRIPT = `(function(){try{var raw=localStorage.getItem("nopochin-progress");var st=raw?JSON.parse(raw).state:null;var set=st&&st.settings;var t=(set&&set.theme)||"light";var dark=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var el=document.documentElement;el.dataset.theme=dark?"dark":"light";if(set&&set.font)el.dataset.font=set.font;}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" data-theme="light" suppressHydrationWarning className={`${vn.variable} ${hanSerif.variable} ${hanSans.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen flex flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-full focus:bg-primary focus:text-on-primary focus:font-bold focus:shadow-lg"
        >
          Chuyển tới nội dung chính
        </a>
        <ClientEffects />
        <CloudSyncEffects />
        <SwRegister />
        <Header />
        <main id="main-content" tabIndex={-1} className="flex-1 pb-28 lg:pb-12 outline-none">{children}</main>
        <Footer />
        <FloatingTools />
        <MobileNav />
        <AccountModal />
        <Onboarding />
      </body>
    </html>
  );
}
