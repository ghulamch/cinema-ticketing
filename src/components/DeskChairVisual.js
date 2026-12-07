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

const CAT_PALETTE = {
  INDIVIDUAL_DESK: { fill: "#E0F2FE", stroke: "#0284C7", chair: "#BAE6FD", text: "#0C4A6E" },
  GROUP_DESK: { fill: "#FEF3C7", stroke: "#D97706", chair: "#FDE68A", text: "#78350F" },
  STUDY_ROOM: { fill: "#D1FAE5", stroke: "#059669", chair: "#A7F3D0", text: "#064E3B" },
  COLLABORATE_ROOM: { fill: "#FFE4E6", stroke: "#E11D48", chair: "#FECDD3", text: "#881337" },
};

export function DeskChairVisual({
  category = "INDIVIDUAL_DESK",
  label = "",
  selected = false,
  booked = false,
  rotation = 0,
}) {
  const cat = String(category || "INDIVIDUAL_DESK").toUpperCase();
  const rot = [0, 90, 180, 270].includes(Number(rotation)) ? Number(rotation) : 0;

  if (cat === "TOILET") {
    return (
      <svg viewBox="0 0 44 40" className="w-10 h-9 shrink-0 text-slate-600" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <circle cx="13" cy="9" r="2.6" />
        <path d="M9.5 14h7l-1.2 9.5H14v8.5h-2v-8.5h-1.3L9.5 14z" strokeLinejoin="round" />
        <line x1="22" y1="6" x2="22" y2="33" strokeDasharray="2.5 2.5" className="text-slate-400" />
        <circle cx="31" cy="9" r="2.6" />
        <path d="M27.5 14h7l-1.8 10.5H32v7.5h-2v-7.5h-.7L27.5 14z" strokeLinejoin="round" />
      </svg>
    );
  }

  if (cat === "STAIRS") {
    return (
      <svg viewBox="0 0 44 40" className="w-10 h-9 shrink-0 text-slate-600" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M6 32h8v-6h8v-6h8v-6h8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M29 7h7v7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (cat === "ELEVATOR") {
    return (
      <svg viewBox="0 0 44 40" className="w-10 h-9 shrink-0 text-slate-600" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <rect x="8" y="5" width="28" height="30" rx="4" />
        <line x1="22" y1="5" x2="22" y2="35" />
        <path d="M13 17l2.5-3 2.5 3M13 24l2.5 3 2.5-3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (cat === "ENTRANCE") {
    return (
      <svg viewBox="0 0 44 40" className="w-10 h-9 shrink-0 text-stone-700" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M19 6h15v28H19" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M6 20h17m0 0l-5-5m5 5l-5 5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (cat === "PANTRY") {
    return (
      <svg viewBox="0 0 44 40" className="w-10 h-9 shrink-0 text-amber-700" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M9 15h18v10a6 6 0 01-6 6h-6a6 6 0 01-6-6V15z" />
        <path d="M27 17h3.5a3.5 3.5 0 010 7H27" />
        <path d="M14 7v4M20 6v5" strokeLinecap="round" />
      </svg>
    );
  }

  if (cat === "MUSHOLLA") {
    return (
      <svg viewBox="0 0 44 40" className="w-10 h-9 shrink-0 text-emerald-700" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M22 6c-5 4-9 8-9 13v13h18V19c0-5-4-9-9-13z" strokeLinejoin="round" />
        <path d="M7 32h30" strokeLinecap="round" />
      </svg>
    );
  }

  if (cat === "PRINTER") {
    return (
      <svg viewBox="0 0 44 40" className="w-10 h-9 shrink-0 text-slate-600" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M13 13V7h18v6" />
        <rect x="7" y="13" width="30" height="13" rx="3" />
        <rect x="13" y="22" width="18" height="10" fill="white" />
      </svg>
    );
  }

  const base = CAT_PALETTE[cat] || CAT_PALETTE.INDIVIDUAL_DESK;
  const deskFill = booked ? "#E7E5E4" : selected ? "#D94E32" : base.fill;
  const chairFill = booked ? "#D6D3D1" : selected ? "#B93B22" : base.chair;
  const stroke = booked ? "#A8A29E" : selected ? "#992B15" : base.stroke;
  const textColor = booked ? "#78716C" : selected ? "#FFFFFF" : base.text;

  if (cat === "GROUP_DESK") {
    return (
      <svg viewBox="0 0 64 48" className="w-14 h-11 shrink-0" fill="none" aria-hidden="true">
        <g transform={`rotate(${rot} 32 24)`}>
          {/* Top 2 chairs */}
          <rect x="14" y="3" width="12" height="6" rx="3" fill={chairFill} stroke={stroke} strokeWidth="1.8" />
          <rect x="38" y="3" width="12" height="6" rx="3" fill={chairFill} stroke={stroke} strokeWidth="1.8" />
          {/* Table */}
          <rect x="6" y="11" width="52" height="24" rx="5" fill={deskFill} stroke={stroke} strokeWidth="2" />
          {/* Bottom 2 chairs */}
          <rect x="14" y="37" width="12" height="6" rx="3" fill={chairFill} stroke={stroke} strokeWidth="1.8" />
          <rect x="38" y="37" width="12" height="6" rx="3" fill={chairFill} stroke={stroke} strokeWidth="1.8" />
        </g>
        {label && (
          <text x="32" y="27" textAnchor="middle" fill={textColor} fontSize="11" fontWeight="800" fontFamily="sans-serif">
            {label}
          </text>
        )}
      </svg>
    );
  }

  if (cat === "STUDY_ROOM") {
    const studyTextPos =
      rot === 90 ? { x: 36, y: 27.5 } : rot === 180 ? { x: 32, y: 32 } : rot === 270 ? { x: 28, y: 27.5 } : { x: 32, y: 23.5 };
    return (
      <svg viewBox="0 0 64 48" className="w-14 h-11 shrink-0" fill="none" aria-hidden="true">
        <g transform={`rotate(${rot} 32 24)`}>
          {/* Enclosed study booth */}
          <rect x="4" y="3" width="56" height="42" rx="6" stroke={stroke} strokeWidth="1.8" strokeDasharray="4 2.5" />
          {/* Desk */}
          <rect x="12" y="10" width="40" height="19" rx="4" fill={deskFill} stroke={stroke} strokeWidth="2" />
          {/* Chair */}
          <rect x="22" y="32" width="20" height="8" rx="4" fill={chairFill} stroke={stroke} strokeWidth="1.8" />
        </g>
        {label && (
          <text x={studyTextPos.x} y={studyTextPos.y} textAnchor="middle" fill={textColor} fontSize="11" fontWeight="800" fontFamily="sans-serif">
            {label}
          </text>
        )}
      </svg>
    );
  }

  if (cat === "COLLABORATE_ROOM") {
    return (
      <svg viewBox="0 0 68 48" className="w-15 h-11 shrink-0" fill="none" aria-hidden="true">
        <g transform={`rotate(${rot} 34 24)`}>
          {/* Chairs around conference table */}
          <rect x="17" y="3" width="11" height="5.5" rx="2.75" fill={chairFill} stroke={stroke} strokeWidth="1.7" />
          <rect x="40" y="3" width="11" height="5.5" rx="2.75" fill={chairFill} stroke={stroke} strokeWidth="1.7" />
          <rect x="17" y="39.5" width="11" height="5.5" rx="2.75" fill={chairFill} stroke={stroke} strokeWidth="1.7" />
          <rect x="40" y="39.5" width="11" height="5.5" rx="2.75" fill={chairFill} stroke={stroke} strokeWidth="1.7" />
          <rect x="3" y="18" width="5.5" height="12" rx="2.75" fill={chairFill} stroke={stroke} strokeWidth="1.7" />
          <rect x="59.5" y="18" width="5.5" height="12" rx="2.75" fill={chairFill} stroke={stroke} strokeWidth="1.7" />
          {/* Conference table */}
          <rect x="11" y="11" width="46" height="26" rx="7" fill={deskFill} stroke={stroke} strokeWidth="2" />
        </g>
        {label && (
          <text x="34" y="28" textAnchor="middle" fill={textColor} fontSize="11" fontWeight="800" fontFamily="sans-serif">
            {label}
          </text>
        )}
      </svg>
    );
  }

  const indTextPos =
    rot === 90 ? { x: 36, y: 28 } : rot === 180 ? { x: 27, y: 36.5 } : rot === 270 ? { x: 18, y: 28 } : { x: 27, y: 19 };

  // INDIVIDUAL_DESK: Sculpted top-down desk + ergonomic chair with upright seat code
  return (
    <svg viewBox="0 0 54 48" className="w-12 h-11 shrink-0" fill="none" aria-hidden="true">
      <g transform={`rotate(${rot} 27 24)`}>
        {/* Desk surface */}
        <rect x="5" y="4" width="44" height="22" rx="5" fill={deskFill} stroke={stroke} strokeWidth="2" />
        {/* Chair cushion + curved backrest */}
        <rect x="16" y="29" width="22" height="10" rx="5" fill={chairFill} stroke={stroke} strokeWidth="1.9" />
        <path d="M18 42.5C21 44.5 33 44.5 36 42.5" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
      </g>
      {label && (
        <text x={indTextPos.x} y={indTextPos.y} textAnchor="middle" fill={textColor} fontSize="11.5" fontWeight="800" fontFamily="sans-serif">
          {label}
        </text>
      )}
    </svg>
  );
}
