import type { NextConfig } from "next";

// Mọi trang đều được dựng tĩnh lúc build (SSG). Không dùng `output: "export"` vì
// bản export của Next 16 sinh file prefetch RSC sai đường dẫn (gây 404 khi prefetch);
// Vercel phục vụ trực tiếp bản build Next và vẫn cache tĩnh toàn bộ.
const nextConfig: NextConfig = {
  trailingSlash: true,
  images: { unoptimized: true },
  devIndicators: false,
};

export default nextConfig;
