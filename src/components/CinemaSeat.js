"use client";

const SEAT_THEMES = {
  STANDARD: {
    backrest: "bg-[var(--brand-primary-border)] border-[var(--brand-primary-mid)] group-hover:bg-[var(--brand-primary-muted)]",
    armrest: "bg-[var(--brand-primary-mid)] border-[var(--brand-primary)]",
    cushion: "bg-[var(--brand-primary-soft)] border-[var(--brand-primary-mid)] border-b-[var(--brand-primary)] text-[var(--brand-primary-dark)] group-hover:bg-[var(--brand-primary-soft-hover)]",
    accent: null,
    isVip: false,
    isSweetbox: false,
  },
  VIP: {
    backrest: "bg-amber-300 border-amber-500 group-hover:bg-amber-400/80",
    armrest: "bg-amber-400 border-amber-600",
    cushion: "bg-amber-100 border-amber-500 border-b-amber-600 text-amber-950 group-hover:bg-amber-200",
    accent: "bg-amber-50/90",
    isVip: true,
    isSweetbox: false,
  },
  SWEETBOX: {
    backrest: "bg-purple-300 border-purple-500 group-hover:bg-purple-400/80",
    armrest: "bg-purple-400 border-purple-600",
    cushion: "bg-purple-100 border-purple-500 border-b-purple-600 text-purple-950 group-hover:bg-purple-200",
    accent: null,
    isVip: false,
    isSweetbox: true,
  },
  AVAILABLE: {
    backrest: "bg-slate-200 border-slate-400 group-hover:bg-amber-100 group-hover:border-[var(--brand-accent)]",
    armrest: "bg-slate-300 border-slate-400 group-hover:bg-amber-200 group-hover:border-[var(--brand-accent)]",
    cushion: "bg-white border-slate-300 border-b-slate-400 text-slate-700 group-hover:border-[var(--brand-accent)] group-hover:text-amber-900",
    accent: null,
    isVip: false,
    isSweetbox: false,
  },
  SELECTED: {
    backrest: "bg-[var(--brand-primary-dark)] border-[var(--brand-primary-deep)]",
    armrest: "bg-[var(--brand-primary-darker)] border-[var(--brand-primary-deep)]",
    cushion: "bg-[var(--brand-primary-dark)] border-[var(--brand-primary-deep)] border-b-[var(--brand-primary-deep)] text-white shadow-xs",
    accent: "bg-emerald-200/90",
    isVip: false,
    isSweetbox: false,
  },
  LOCKED: {
    backrest: "bg-slate-500 border-slate-600",
    armrest: "bg-slate-600 border-slate-700",
    cushion: "bg-slate-600 border-slate-700 border-b-slate-800 text-white",
    accent: null,
    isVip: false,
    isSweetbox: false,
  },
  OCCUPIED: {
    backrest: "bg-rose-400 border-rose-500",
    armrest: "bg-rose-500 border-rose-600",
    cushion: "bg-rose-500 border-rose-600 border-b-rose-700 text-white",
    accent: null,
    isVip: false,
    isSweetbox: false,
  },
};

const SIZE_METRICS = {
  xs: {
    wrap: "w-4 h-4",
    backrest: "w-2.5 h-1 rounded-t-[2px]",
    backrestVip: "w-3 h-1 rounded-t-[3px]",
    pillow: "w-1.5 h-1 rounded-t-[2px]",
    armrest: "w-[2px] h-2",
    armrestPlush: "w-[2.5px] h-2",
    cushion: "h-2.5 rounded-b-[2px] border-b-[1.5px] text-[0px]",
  },
  sm: {
    wrap: "w-7 h-7",
    backrest: "w-5 h-1.5 rounded-t-md",
    backrestVip: "w-5.5 h-2 rounded-t-lg",
    pillow: "w-2.5 h-1.5 rounded-t-md",
    armrest: "w-[3px] h-3.5",
    armrestPlush: "w-1 h-4",
    cushion: "h-5 rounded-b-md rounded-t-[2px] border-b-2 text-[9px]",
  },
  md: {
    wrap: "w-9 h-9",
    backrest: "w-6 h-2 rounded-t-md",
    backrestVip: "w-7 h-2.5 rounded-t-lg",
    pillow: "w-3 h-2 rounded-t-md",
    armrest: "w-1 h-4",
    armrestPlush: "w-1.5 h-4.5",
    cushion: "h-6 rounded-b-md rounded-t-[2px] border-b-[3px] text-[9.5px]",
  },
};

export function CinemaSeatVisual({ variant = "STANDARD", label = "", size = "md", span = 1, tier = null }) {
  const theme = SEAT_THEMES[variant] || SEAT_THEMES.STANDARD;
  const m = SIZE_METRICS[size] || SIZE_METRICS.md;
  const isVipSeat = theme.isVip || tier === "VIP";
  const isSweetboxSeat = theme.isSweetbox || tier === "SWEETBOX";
  const isPlush = isVipSeat || isSweetboxSeat;
  const isWide = span === 2 && size === "md";

  return (
    <span className={`${isWide ? "w-[78px] h-9" : m.wrap} inline-flex flex-col items-center justify-end select-none shrink-0`}>
      {/* Backrest / Headrest */}
      {isSweetboxSeat ? (
        <span className={`flex items-end justify-center ${isWide ? "gap-1" : "gap-0.5"}`}>
          <span className={`${isWide ? "w-7 h-2 rounded-t-lg" : m.pillow} border border-b-0 transition-colors ${theme.backrest}`} />
          <span className={`${isWide ? "w-7 h-2 rounded-t-lg" : m.pillow} border border-b-0 transition-colors ${theme.backrest}`} />
        </span>
      ) : (
        <span
          className={`${isVipSeat ? m.backrestVip : m.backrest} border border-b-0 flex items-center justify-center transition-colors ${theme.backrest}`}
        >
          {isVipSeat && size !== "xs" && theme.accent && (
            <span className={`w-3.5 h-0.5 rounded-full ${theme.accent}`} />
          )}
        </span>
      )}

      {/* Armrests + Seat Cushion */}
      <span className="w-full flex items-center justify-center">
        <span
          className={`${isWide ? "w-2 h-5 rounded-l-lg" : isPlush ? `${m.armrestPlush} rounded-l-sm` : `${m.armrest} rounded-l-sm`} border border-r-0 transition-colors ${theme.armrest}`}
        />
        <span
          className={`flex-1 ${m.cushion} border font-sans tabular-nums font-bold flex items-center justify-center leading-none transition-colors ${theme.cushion}`}
        >
          {size !== "xs" ? label : null}
        </span>
        <span
          className={`${isWide ? "w-2 h-5 rounded-r-lg" : isPlush ? `${m.armrestPlush} rounded-r-sm` : `${m.armrest} rounded-r-sm`} border border-l-0 transition-colors ${theme.armrest}`}
        />
      </span>
    </span>
  );
}
