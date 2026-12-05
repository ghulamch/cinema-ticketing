const ID_MONTHS = {
  januari: 0,
  jan: 0,
  februari: 1,
  feb: 1,
  maret: 2,
  mar: 2,
  april: 3,
  apr: 3,
  mei: 4,
  may: 4,
  juni: 5,
  jun: 5,
  juli: 6,
  jul: 6,
  agustus: 7,
  agu: 7,
  aug: 7,
  september: 8,
  sep: 8,
  sept: 8,
  oktober: 9,
  okt: 9,
  oct: 9,
  november: 10,
  nov: 10,
  desember: 11,
  des: 11,
  dec: 11,
};

/**
 * Parse a promo's valid_until value (ISO date or Indonesian text like "31 Desember 2026")
 * into an end-of-day timestamp in WIB (+07:00), or null if unparseable / open-ended.
 */
export function parsePromoExpiryEnd(validUntil) {
  const raw = String(validUntil || "").trim();
  if (!raw) return null;

  // ISO YYYY-MM-DD
  const isoMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return new Date(`${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}T23:59:59+07:00`);
  }

  // Indonesian / English text date: "31 Desember 2026" or "31 Des 2026"
  const textMatch = raw.toLowerCase().match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/);
  if (textMatch) {
    const day = Number(textMatch[1]);
    const monthIndex = ID_MONTHS[textMatch[2]];
    const year = Number(textMatch[3]);
    if (monthIndex !== undefined && day >= 1 && day <= 31 && year >= 2000) {
      const mm = String(monthIndex + 1).padStart(2, "0");
      const dd = String(day).padStart(2, "0");
      return new Date(`${year}-${mm}-${dd}T23:59:59+07:00`);
    }
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

export function isPromoExpired(validUntil, now = new Date()) {
  const expiry = parsePromoExpiryEnd(validUntil);
  if (!expiry) return false;
  return expiry.getTime() < now.getTime();
}

export function computePromoDiscount({ promo, ticketSubtotal, seatUnitPrices = [] }) {
  if (!promo || seatUnitPrices.length === 0 || ticketSubtotal <= 0) return 0;
  let type = String(promo.discount_type || "fixed").toLowerCase();
  let value = Number(promo.discount_value || 0);

  // Fallback: if discount_value is 0 (e.g. legacy/migrated row), infer from discount_label
  if (type !== "b1g1" && value <= 0) {
    const label = String(promo.discount_label || promo.title || "").toLowerCase();
    if (/buy\s*1\s*get\s*1|b1g1/.test(label)) {
      type = "b1g1";
    } else {
      const pctMatch = label.match(/(\d+(?:[.,]\d+)?)\s*%/);
      if (pctMatch) {
        type = "percent";
        value = Number(pctMatch[1].replace(",", "."));
      } else {
        const rpMatch = label.match(/(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{4,})/i);
        if (rpMatch) {
          type = "fixed";
          value = Number(rpMatch[1].replace(/[.,]/g, ""));
        }
      }
    }
  }

  if (type === "percent" || type === "percentage") {
    return Math.min(ticketSubtotal, Math.max(0, Math.round((ticketSubtotal * value) / 100)));
  }
  if (type === "b1g1") {
    if (seatUnitPrices.length < 2) return 0;
    const minSeatPrice = Math.min(...seatUnitPrices.map((p) => Number(p) || 0));
    return Math.min(ticketSubtotal, Math.max(0, minSeatPrice));
  }
  return Math.min(ticketSubtotal, Math.max(0, value));
}
