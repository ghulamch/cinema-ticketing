"use client";

export const FACILITY_CATEGORIES = new Set([
  "TOILET",
  "STAIRS",
  "ELEVATOR",
  "ENTRANCE",
  "PANTRY",
  "MUSHOLLA",
  "PRINTER",
]);

export function isFacilityCategory(category) {
  return FACILITY_CATEGORIES.has(String(category || "").toUpperCase());
}

export function DeskChairVisual({ category = "INDIVIDUAL_DESK", selected = false, booked = false }) {
  const cat = String(category || "INDIVIDUAL_DESK").toUpperCase();

  if (cat === "TOILET") {
    return (
      <svg viewBox="0 0 36 32" className="w-7 h-5 shrink-0 text-slate-600" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <circle cx="11" cy="7" r="2.2" />
        <path d="M8 12h6l-1 8h-1v7h-2v-7h-1l-1-8z" strokeLinejoin="round" />
        <line x1="18" y1="6" x2="18" y2="27" strokeDasharray="2 2" />
        <circle cx="25" cy="7" r="2.2" />
        <path d="M22 12h6l-1.5 9h-1v6h-1v-6h-1L22 12z" strokeLinejoin="round" />
      </svg>
    );
  }

  if (cat === "STAIRS") {
    return (
      <svg viewBox="0 0 36 32" className="w-7 h-5 shrink-0 text-slate-600" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M5 26h6v-5h6v-5h6v-5h8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M24 6l5 0v5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (cat === "ELEVATOR") {
    return (
      <svg viewBox="0 0 36 32" className="w-7 h-5 shrink-0 text-slate-600" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <rect x="6" y="4" width="24" height="24" rx="3" />
        <line x1="18" y1="4" x2="18" y2="28" />
        <path d="M11 13l2-2 2 2M11 19l2 2 2-2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (cat === "ENTRANCE") {
    return (
      <svg viewBox="0 0 36 32" className="w-7 h-5 shrink-0 text-slate-700" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M15 5h12v22H15" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M6 16h14m0 0l-4-4m4 4l-4 4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (cat === "PANTRY") {
    return (
      <svg viewBox="0 0 36 32" className="w-7 h-5 shrink-0 text-amber-700" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M8 12h14v8a5 5 0 01-5 5h-4a5 5 0 01-5-5v-8z" />
        <path d="M22 14h2.5a2.5 2.5 0 010 5H22" />
        <path d="M12 6v3M16 5v4" strokeLinecap="round" />
      </svg>
    );
  }

  if (cat === "MUSHOLLA") {
    return (
      <svg viewBox="0 0 36 32" className="w-7 h-5 shrink-0 text-emerald-700" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M18 5c-4 3-7 6-7 10v11h14V15c0-4-3-7-7-10z" strokeLinejoin="round" />
        <path d="M6 26h24" strokeLinecap="round" />
      </svg>
    );
  }

  if (cat === "PRINTER") {
    return (
      <svg viewBox="0 0 36 32" className="w-7 h-5 shrink-0 text-slate-600" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M10 11V6h16v5" />
        <rect x="6" y="11" width="24" height="10" rx="2" />
        <rect x="10" y="18" width="16" height="8" fill="white" />
      </svg>
    );
  }

  const stroke = booked
    ? "#a8a29e"
    : selected
      ? "#ffffff"
      : cat === "INDIVIDUAL_DESK"
        ? "#0369a1"
        : cat === "GROUP_DESK"
          ? "#b45309"
          : cat === "STUDY_ROOM"
            ? "#047857"
            : "#be123c";

  const fill = booked
    ? "#e7e5e4"
    : selected
      ? "rgba(255,255,255,0.22)"
      : cat === "INDIVIDUAL_DESK"
        ? "#e0f2fe"
        : cat === "GROUP_DESK"
          ? "#fef3c7"
          : cat === "STUDY_ROOM"
            ? "#d1fae5"
            : "#ffe4e6";

  if (cat === "GROUP_DESK") {
    return (
      <svg viewBox="0 0 48 34" className="w-9 h-6 shrink-0" fill="none" aria-hidden="true">
        <rect x="11" y="2" width="9" height="4.5" rx="2" fill={fill} stroke={stroke} strokeWidth="1.6" />
        <rect x="28" y="2" width="9" height="4.5" rx="2" fill={fill} stroke={stroke} strokeWidth="1.6" />
        <rect x="7" y="9" width="34" height="16" rx="3.5" fill={fill} stroke={stroke} strokeWidth="1.8" />
        <rect x="11" y="27.5" width="9" height="4.5" rx="2" fill={fill} stroke={stroke} strokeWidth="1.6" />
        <rect x="28" y="27.5" width="9" height="4.5" rx="2" fill={fill} stroke={stroke} strokeWidth="1.6" />
      </svg>
    );
  }

  if (cat === "STUDY_ROOM") {
    return (
      <svg viewBox="0 0 48 34" className="w-9 h-6 shrink-0" fill="none" aria-hidden="true">
        <rect x="3" y="2" width="42" height="30" rx="4" stroke={stroke} strokeWidth="1.6" strokeDasharray="3 2" />
        <rect x="12" y="9" width="24" height="11" rx="2.5" fill={fill} stroke={stroke} strokeWidth="1.8" />
        <rect x="18" y="23" width="12" height="5" rx="2.5" fill={fill} stroke={stroke} strokeWidth="1.6" />
      </svg>
    );
  }

  if (cat === "COLLABORATE_ROOM") {
    return (
      <svg viewBox="0 0 52 34" className="w-10 h-6 shrink-0" fill="none" aria-hidden="true">
        <rect x="13" y="2" width="8" height="4" rx="2" fill={fill} stroke={stroke} strokeWidth="1.5" />
        <rect x="31" y="2" width="8" height="4" rx="2" fill={fill} stroke={stroke} strokeWidth="1.5" />
        <rect x="13" y="28" width="8" height="4" rx="2" fill={fill} stroke={stroke} strokeWidth="1.5" />
        <rect x="31" y="28" width="8" height="4" rx="2" fill={fill} stroke={stroke} strokeWidth="1.5" />
        <rect x="2" y="13" width="4" height="8" rx="2" fill={fill} stroke={stroke} strokeWidth="1.5" />
        <rect x="46" y="13" width="4" height="8" rx="2" fill={fill} stroke={stroke} strokeWidth="1.5" />
        <rect x="9" y="8" width="34" height="18" rx="5" fill={fill} stroke={stroke} strokeWidth="1.8" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 40 34" className="w-8 h-6 shrink-0" fill="none" aria-hidden="true">
      <rect x="6" y="4" width="28" height="14" rx="3" fill={fill} stroke={stroke} strokeWidth="1.8" />
      <line x1="15" y1="8.5" x2="25" y2="8.5" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
      <rect x="13" y="21.5" width="14" height="7" rx="3.5" fill={fill} stroke={stroke} strokeWidth="1.7" />
      <path d="M15 29.5C15 29.5 17 31 20 31C23 31 25 29.5 25 29.5" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
