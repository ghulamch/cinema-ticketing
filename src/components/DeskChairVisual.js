"use client";

export function DeskChairVisual({ category = "INDIVIDUAL_DESK", selected = false, booked = false }) {
  const stroke = booked
    ? "#a8a29e"
    : selected
      ? "#ffffff"
      : category === "INDIVIDUAL_DESK"
        ? "#0369a1"
        : category === "GROUP_DESK"
          ? "#b45309"
          : category === "STUDY_ROOM"
            ? "#047857"
            : "#be123c";

  const fill = booked
    ? "#e7e5e4"
    : selected
      ? "rgba(255,255,255,0.22)"
      : category === "INDIVIDUAL_DESK"
        ? "#e0f2fe"
        : category === "GROUP_DESK"
          ? "#fef3c7"
          : category === "STUDY_ROOM"
            ? "#d1fae5"
            : "#ffe4e6";

  if (category === "GROUP_DESK") {
    return (
      <svg viewBox="0 0 48 34" className="w-9 h-6 shrink-0" fill="none" aria-hidden="true">
        {/* Top 2 chairs */}
        <rect x="11" y="2" width="9" height="4.5" rx="2" fill={fill} stroke={stroke} strokeWidth="1.6" />
        <rect x="28" y="2" width="9" height="4.5" rx="2" fill={fill} stroke={stroke} strokeWidth="1.6" />
        {/* Shared group table */}
        <rect x="7" y="9" width="34" height="16" rx="3.5" fill={fill} stroke={stroke} strokeWidth="1.8" />
        {/* Bottom 2 chairs */}
        <rect x="11" y="27.5" width="9" height="4.5" rx="2" fill={fill} stroke={stroke} strokeWidth="1.6" />
        <rect x="28" y="27.5" width="9" height="4.5" rx="2" fill={fill} stroke={stroke} strokeWidth="1.6" />
      </svg>
    );
  }

  if (category === "STUDY_ROOM") {
    return (
      <svg viewBox="0 0 48 34" className="w-9 h-6 shrink-0" fill="none" aria-hidden="true">
        {/* Room boundary */}
        <rect x="3" y="2" width="42" height="30" rx="4" stroke={stroke} strokeWidth="1.6" strokeDasharray="3 2" />
        {/* Study desk */}
        <rect x="12" y="9" width="24" height="11" rx="2.5" fill={fill} stroke={stroke} strokeWidth="1.8" />
        {/* Chair */}
        <rect x="18" y="23" width="12" height="5" rx="2.5" fill={fill} stroke={stroke} strokeWidth="1.6" />
      </svg>
    );
  }

  if (category === "COLLABORATE_ROOM") {
    return (
      <svg viewBox="0 0 52 34" className="w-10 h-6 shrink-0" fill="none" aria-hidden="true">
        {/* Top & bottom chairs */}
        <rect x="13" y="2" width="8" height="4" rx="2" fill={fill} stroke={stroke} strokeWidth="1.5" />
        <rect x="31" y="2" width="8" height="4" rx="2" fill={fill} stroke={stroke} strokeWidth="1.5" />
        <rect x="13" y="28" width="8" height="4" rx="2" fill={fill} stroke={stroke} strokeWidth="1.5" />
        <rect x="31" y="28" width="8" height="4" rx="2" fill={fill} stroke={stroke} strokeWidth="1.5" />
        {/* Left & right chairs */}
        <rect x="2" y="13" width="4" height="8" rx="2" fill={fill} stroke={stroke} strokeWidth="1.5" />
        <rect x="46" y="13" width="4" height="8" rx="2" fill={fill} stroke={stroke} strokeWidth="1.5" />
        {/* Conference table */}
        <rect x="9" y="8" width="34" height="18" rx="5" fill={fill} stroke={stroke} strokeWidth="1.8" />
      </svg>
    );
  }

  // INDIVIDUAL_DESK: Top-down single desk + 1 chair
  return (
    <svg viewBox="0 0 40 34" className="w-8 h-6 shrink-0" fill="none" aria-hidden="true">
      {/* Desk surface */}
      <rect x="6" y="4" width="28" height="14" rx="3" fill={fill} stroke={stroke} strokeWidth="1.8" />
      {/* Monitor/lamp detail */}
      <line x1="15" y1="8.5" x2="25" y2="8.5" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
      {/* Chair */}
      <rect x="13" y="21.5" width="14" height="7" rx="3.5" fill={fill} stroke={stroke} strokeWidth="1.7" />
      <path d="M15 29.5C15 29.5 17 31 20 31C23 31 25 29.5 25 29.5" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
