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
    return (
      <div
        className={`w-full h-full rounded-xl border-2 p-2 flex flex-col items-center justify-center relative overflow-hidden transition ${
          booked
            ? "border-stone-300 bg-stone-200/80 text-stone-500"
            : selected
              ? "border-[#992B15] bg-[#D94E32] text-white shadow-md"
              : "border-emerald-600 bg-emerald-50/90 text-emerald-950"
        }`}
      >
        {/* Door swing indicator */}
        <span
          className={`absolute bottom-0 left-2 w-4 h-1 rounded-t-full ${
            booked ? "bg-stone-400" : selected ? "bg-white/70" : "bg-emerald-600"
          }`}
        />
        <svg viewBox="0 0 64 36" className="w-12 h-7 shrink-0 opacity-90" fill="none" aria-hidden="true">
          <rect x="10" y="4" width="44" height="17" rx="3.5" fill={chairFill} stroke={stroke} strokeWidth="1.8" />
          <rect x="22" y="24" width="20" height="8" rx="4" fill={chairFill} stroke={stroke} strokeWidth="1.7" />
        </svg>
        {label && <span className="text-[11px] font-extrabold leading-tight mt-0.5">{label}</span>}
      </div>
    );
  }

  if (cat === "COLLABORATE_ROOM") {
    return (
      <div
        className={`w-full h-full rounded-xl border-2 p-2 flex flex-col items-center justify-center relative overflow-hidden transition ${
          booked
            ? "border-stone-300 bg-stone-200/80 text-stone-500"
            : selected
              ? "border-[#992B15] bg-[#D94E32] text-white shadow-md"
              : "border-rose-500 bg-rose-50/90 text-rose-950"
        }`}
      >
        {/* Double door swing indicator */}
        <span
          className={`absolute bottom-0 left-3 w-6 h-1 rounded-t-full ${
            booked ? "bg-stone-400" : selected ? "bg-white/70" : "bg-rose-500"
          }`}
        />
        <svg viewBox="0 0 76 42" className="w-14 h-8 shrink-0 opacity-90" fill="none" aria-hidden="true">
          <rect x="18" y="2" width="12" height="5" rx="2.5" fill={chairFill} stroke={stroke} strokeWidth="1.6" />
          <rect x="46" y="2" width="12" height="5" rx="2.5" fill={chairFill} stroke={stroke} strokeWidth="1.6" />
          <rect x="18" y="35" width="12" height="5" rx="2.5" fill={chairFill} stroke={stroke} strokeWidth="1.6" />
          <rect x="46" y="35" width="12" height="5" rx="2.5" fill={chairFill} stroke={stroke} strokeWidth="1.6" />
          <rect x="3" y="15" width="5" height="12" rx="2.5" fill={chairFill} stroke={stroke} strokeWidth="1.6" />
          <rect x="68" y="15" width="5" height="12" rx="2.5" fill={chairFill} stroke={stroke} strokeWidth="1.6" />
          <rect x="11" y="9" width="54" height="24" rx="6" fill={deskFill} stroke={stroke} strokeWidth="1.9" />
        </svg>
        {label && <span className="text-[11px] font-extrabold leading-tight mt-0.5">{label}</span>}
      </div>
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
