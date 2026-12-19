import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 pt-20 text-center">
      <div className="han text-8xl text-primary">迷路</div>
      <h1 className="text-2xl font-extrabold mt-4">Lạc đường rồi! (mí lù)</h1>
      <p className="text-muted mt-2">Trang bạn tìm không tồn tại.</p>
      <Link href="/" className="btn btn-primary mt-6">Về trang chủ</Link>
    </div>
  );
}
