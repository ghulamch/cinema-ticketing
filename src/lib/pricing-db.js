import { query } from "@/lib/db";

export async function ensurePricingSchema() {
  if (globalThis.__pricingSchemaReady) return;
  await query(`
    CREATE TABLE IF NOT EXISTS pricing_settings (
      id SERIAL PRIMARY KEY,
      service_fee_per_ticket INTEGER DEFAULT 4000,
      holiday_dates TEXT DEFAULT '[]',
      weekend_days TEXT DEFAULT '[0,6]',
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  await query(`ALTER TABLE spaces ADD COLUMN IF NOT EXISTS base_price INTEGER DEFAULT 35000`);
  await query(`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS weekday_price INTEGER DEFAULT 35000`);
  await query(`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS weekday_surcharge INTEGER DEFAULT 0`);
  await query(`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS weekend_surcharge INTEGER DEFAULT 10000`);
  await query(`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS holiday_surcharge INTEGER DEFAULT 10000`);
  await query(`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS vip_surcharge INTEGER DEFAULT 15000`);
  await query(`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS sweetbox_surcharge INTEGER DEFAULT 20000`);

  const countRes = await query("SELECT COUNT(*)::int AS total FROM pricing_settings");
  if ((countRes.rows[0]?.total || 0) === 0) {
    await query(
      `INSERT INTO pricing_settings (service_fee_per_ticket, holiday_dates, weekend_days)
       VALUES (4000, '["2026-12-25","2027-01-01"]', '[0,6]')`
    );
  }
  globalThis.__pricingSchemaReady = true;
}

export async function getPricingSettings() {
  await ensurePricingSchema();
  const res = await query("SELECT * FROM pricing_settings ORDER BY id ASC LIMIT 1");
  const row = res.rows[0] || {};
  let holidayDates = [];
  let weekendDays = [0, 6];
  try {
    holidayDates = JSON.parse(row.holiday_dates || "[]");
  } catch {}
  try {
    weekendDays = JSON.parse(row.weekend_days || "[0,6]");
  } catch {}
  return {
    serviceFeePerTicket: Number(row.service_fee_per_ticket ?? 4000),
    holidayDates: Array.isArray(holidayDates) ? holidayDates : [],
    weekendDays: Array.isArray(weekendDays) ? weekendDays : [0, 6],
  };
}

export function computeEffectiveTicketPrice({
  basePrice,
  studioWeekdayPrice,
  studioWeekdaySurcharge = 0,
  weekendSurcharge = 10000,
  holidaySurcharge = 10000,
  showDate,
  holidayDates = [],
  weekendDays = [0, 6],
}) {
  const base = Number(basePrice || studioWeekdayPrice || 35000) + Number(studioWeekdaySurcharge || 0);
  if (!showDate) return { price: base, priceType: "WEEKDAY", surcharge: 0 };

  const d = new Date(showDate);
  if (Number.isNaN(d.getTime())) return { price: base, priceType: "WEEKDAY", surcharge: 0 };

  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const localDateStr = `${yyyy}-${mm}-${dd}`;
  const dayOfWeek = d.getDay(); // 0 = Sunday, 6 = Saturday

  if (holidayDates.includes(localDateStr)) {
    const extra = Number(holidaySurcharge || 0);
    return { price: base + extra, priceType: "HOLIDAY", surcharge: extra };
  }
  if (weekendDays.includes(dayOfWeek)) {
    const extra = Number(weekendSurcharge || 0);
    return { price: base + extra, priceType: "WEEKEND", surcharge: extra };
  }
  return { price: base, priceType: "WEEKDAY", surcharge: 0 };
}

export function computeDeskTierPrice({
  baseTicketPrice,
  deskTier,
  vipSurcharge = 15000,
  sweetboxSurcharge = 20000,
}) {
  const base = Number(baseTicketPrice || 0);
  const tier = String(deskTier || "STANDARD").toUpperCase();
  if (tier === "VIP" || tier === "VIP_POD") {
    return base + Math.max(0, Number(vipSurcharge ?? 15000));
  }
  if (tier === "SWEETBOX" || tier === "COUPLE" || tier === "COUPLE_DESK") {
    return base + Math.round(Math.max(0, Number(sweetboxSurcharge ?? 20000)) / 2);
  }
  return base;
}

export const computeSeatTierPrice = ({ seatTier, deskTier, ...rest }) =>
  computeDeskTierPrice({ ...rest, deskTier: deskTier || seatTier });
