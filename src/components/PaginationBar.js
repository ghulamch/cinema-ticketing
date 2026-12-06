"use client";

/**
 * Reusable pagination bar rendered below admin tables when totalCount > pageSize.
 */
export default function PaginationBar({
  page = 1,
  pageSize = 20,
  totalCount = 0,
  onPageChange,
  label = "data",
  loading = false,
}) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  if (totalCount <= pageSize && page <= 1) {
    return null;
  }

  const safePage = Math.min(Math.max(1, page), totalPages);
  const startItem = totalCount === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, totalCount);

  const buildPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages = [1];
    const left = Math.max(2, safePage - 1);
    const right = Math.min(totalPages - 1, safePage + 1);
    if (left > 2) pages.push("...");
    for (let p = left; p <= right; p += 1) {
      pages.push(p);
    }
    if (right < totalPages - 1) pages.push("...");
    pages.push(totalPages);
    return pages;
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/40 px-5 py-3 text-xs text-slate-500">
      <div>
        Menampilkan <span className="font-bold text-slate-800">{startItem}–{endItem}</span> dari{" "}
        <span className="font-bold text-slate-800">{totalCount}</span> {label}
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange?.(safePage - 1)}
          disabled={loading || safePage <= 1}
          aria-label="Halaman sebelumnya"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          <span className="hidden sm:inline">Prev</span>
        </button>

        {buildPageNumbers().map((item, idx) =>
          item === "..." ? (
            <span key={`dots-${idx}`} className="px-1.5 text-slate-400">
              ...
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange?.(item)}
              disabled={loading || item === safePage}
              className={`inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg px-2 text-xs font-bold transition ${
                item === safePage
                  ? "bg-amber-500 text-slate-950 shadow-sm"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              } disabled:cursor-default`}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange?.(safePage + 1)}
          disabled={loading || safePage >= totalPages}
          aria-label="Halaman berikutnya"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span className="hidden sm:inline">Next</span>
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  );
}
