"use client";

export function AgeRatingBadge({ rating, size = "xs", className = "" }) {
  const norm = String(rating || "SU").trim().toUpperCase();
  const isSmall = size === "xs";
  const padClass = isSmall ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-[11px]";
  const iconSize = isSmall ? "text-[10px]" : "text-[11px]";

  if (norm === "D17+" || norm === "17+") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded bg-rose-100 border border-rose-300/80 font-extrabold text-rose-800 ${padClass} ${className}`}
      >
        <i className={`fi fi-rr-exclamation ${iconSize} text-rose-600 leading-none`} aria-hidden="true" />
        <span>{norm}</span>
      </span>
    );
  }

  if (norm === "21+") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded bg-zinc-900 border border-zinc-700 font-extrabold text-amber-300 ${padClass} ${className}`}
      >
        <i className={`fi fi-rr-lock ${iconSize} text-rose-400 leading-none`} aria-hidden="true" />
        <span>21+</span>
      </span>
    );
  }

  if (norm === "13+") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded bg-amber-100/95 border border-amber-300/80 font-extrabold text-amber-900 ${padClass} ${className}`}
      >
        <i className={`fi fi-rr-triangle-warning ${iconSize} text-amber-600 leading-none`} aria-hidden="true" />
        <span>13+</span>
      </span>
    );
  }

  // Default: SU (Semua Umur)
  return (
    <span
      className={`inline-flex items-center gap-1 rounded bg-emerald-100 border border-emerald-300/80 font-extrabold text-emerald-800 ${padClass} ${className}`}
    >
      <i className={`fi fi-rr-users ${iconSize} text-emerald-600 leading-none`} aria-hidden="true" />
      <span>{norm || "SU"}</span>
    </span>
  );
}
