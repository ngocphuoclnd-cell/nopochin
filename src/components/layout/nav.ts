export const NAV = [
  { href: "/", label: "Trang chủ" },
  { href: "/lo-trinh", label: "Lộ trình" },
  { href: "/giao-tiep", label: "Giao tiếp" },
  { href: "/on-tap", label: "Ôn tập" },
  { href: "/doc", label: "Đọc & Nghe" },
  { href: "/cong-cu", label: "Công cụ" },
] as const;

export function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}
