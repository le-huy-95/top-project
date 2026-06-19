/**
 * UI hiển thị ngay (instant loading) trong lúc Server Component đang chờ dữ
 * liệu/điều hướng. Có file này giúp Next render khung tải tức thì thay vì để
 * trắng màn hình, đồng thời cho phép prefetch phần vỏ của route động.
 */
export default function Loading() {
  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-slate-400">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-blue-500" />
        <p className="text-sm">Đang tải...</p>
      </div>
    </div>
  );
}
