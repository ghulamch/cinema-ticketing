"use client";

export function AgeRatingBadge({ rating, size = "xs", className = "" }) {
  const norm = String(rating || "SU").trim().toUpperCase();
  const isSmall = size === "xs";
  const padClass = isSmall ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-[11px]";
  const iconSize = isSmall ? "h-2.5 w-2.5" : "h-3 w-3";

  if (norm === "D17+" || norm === "17+") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded bg-rose-100 border border-rose-300/80 font-extrabold text-rose-800 ${padClass} ${className}`}
      >
        <svg className={`${iconSize} shrink-0`} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2l9 10-9 10-9-10z" fill="#F43F5E" stroke="#BE123C" strokeWidth="1.5" />
        </svg>
        <span>{norm}</span>
      </span>
    );
  }

  if (norm === "21+") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded bg-zinc-900 border border-zinc-700 font-extrabold text-amber-300 ${padClass} ${className}`}
      >
        <svg className={`${iconSize} shrink-0`} viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 2l7 4v6c0 5-3.5 9-7 10-3.5-1-7-5-7-10V6l7-4z"
            fill="#DC2626"
            stroke="#FBBF24"
            strokeWidth="1.5"
          />
        </svg>
        <span>21+</span>
      </span>
    );
  }

  if (norm === "13+") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded bg-amber-100/95 border border-amber-300/80 font-extrabold text-amber-900 ${padClass} ${className}`}
      >
        <svg className={`${iconSize} shrink-0`} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2L1 21h22L12 2z" fill="#FBBF24" stroke="#B45309" strokeWidth="1.5" />
        </svg>
        <span>13+</span>
      </span>
    );
  }

  // Default: SU (Semua Umur)
  return (
    <span
      className={`inline-flex items-center gap-1 rounded bg-emerald-100 border border-emerald-300/80 font-extrabold text-emerald-800 ${padClass} ${className}`}
    >
      <svg className={`${iconSize} shrink-0`} viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="#10B981" stroke="#047857" strokeWidth="1.5" />
      </svg>
      <span>{norm || "SU"}</span>
    </span>
  );
}
