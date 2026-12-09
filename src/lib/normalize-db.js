import { query } from "./db.js";

const DEFAULT_DESK_CATEGORIES = [
  { code: "INDIVIDUAL_DESK", display_name: "Individual Desk", hourly_price: 5000, is_bookable: true },
  { code: "GROUP_DESK", display_name: "Group Desk", hourly_price: 5000, is_bookable: true },
  { code: "STUDY_ROOM", display_name: "Study Room", hourly_price: 85000, is_bookable: true },
  { code: "COLLABORATE_ROOM", display_name: "Collaborate Room", hourly_price: 150000, is_bookable: true },
  { code: "TOILET", display_name: "Toilet", hourly_price: 0, is_bookable: false },
  { code: "STAIRS", display_name: "Tangga", hourly_price: 0, is_bookable: false },
  { code: "ELEVATOR", display_name: "Lift", hourly_price: 0, is_bookable: false },
  { code: "ENTRANCE", display_name: "Pintu Masuk", hourly_price: 0, is_bookable: false },
  { code: "PANTRY", display_name: "Pantry", hourly_price: 0, is_bookable: false },
  { code: "MUSHOLLA", display_name: "Musholla", hourly_price: 0, is_bookable: false },
  { code: "PRINTER", display_name: "Area Printer", hourly_price: 0, is_bookable: false },
];

/**
 * Ensures 3NF / BCNF / 4NF / 5NF relational tables and foreign keys exist
 * and backfills normalized junction/lookup tables from legacy denormalized columns.
 */
export async function ensureNormalizedSchema(db = { query }) {
  if (globalThis.__titikfokusNormalizedSchemaReady) return;

  // 1. 3NF/BCNF Lookup: desk_categories (eliminates desk -> space_category -> hourly_price transitive dependency)
  await db.query(`
    CREATE TABLE IF NOT EXISTS public.desk_categories (
      code VARCHAR(50) PRIMARY KEY,
      display_name VARCHAR(100) NOT NULL,
      hourly_price INTEGER NOT NULL DEFAULT 0,
      is_bookable BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const vRes = await db.query(`SELECT id, facilities, category_prices FROM public.venues ORDER BY id ASC LIMIT 1`);
  const venue = vRes.rows[0] || null;
  const catPrices = venue?.category_prices && typeof venue.category_prices === "object" ? venue.category_prices : {};

  for (const cat of DEFAULT_DESK_CATEGORIES) {
    const price = cat.is_bookable && catPrices[cat.code] !== undefined ? Number(catPrices[cat.code]) : cat.hourly_price;
    await db.query(
      `INSERT INTO public.desk_categories (code, display_name, hourly_price, is_bookable)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (code) DO UPDATE SET
         hourly_price = CASE WHEN EXCLUDED.is_bookable THEN EXCLUDED.hourly_price ELSE 0 END,
         updated_at = CURRENT_TIMESTAMP`,
      [cat.code, cat.display_name, price, cat.is_bookable]
    );
  }

  // Normalize any unexpected space_category values before adding FK
  await db.query(`
    UPDATE public.desks
    SET space_category = 'INDIVIDUAL_DESK'
    WHERE space_category IS NULL
       OR UPPER(space_category) NOT IN (SELECT code FROM public.desk_categories)
  `);
  await db.query(`UPDATE public.desks SET space_category = UPPER(space_category) WHERE space_category <> UPPER(space_category)`);
  await db.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_desks_space_category'
      ) THEN
        ALTER TABLE public.desks
          ADD CONSTRAINT fk_desks_space_category
          FOREIGN KEY (space_category) REFERENCES public.desk_categories(code) ON UPDATE CASCADE;
      END IF;
    END $$;
  `);

  // 2. 1NF/4NF Facilities & Venue-Facilities M:N junction (eliminates comma-separated venues.facilities)
  await db.query(`
    CREATE TABLE IF NOT EXISTS public.facilities (
      id SERIAL PRIMARY KEY,
      name VARCHAR(120) NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS public.venue_facilities (
      venue_id INTEGER NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
      facility_id INTEGER NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
      PRIMARY KEY (venue_id, facility_id)
    );
  `);

  if (venue?.facilities) {
    const facNames = String(venue.facilities)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const fname of facNames) {
      const fRes = await db.query(
        `INSERT INTO public.facilities (name) VALUES ($1) ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
        [fname]
      );
      await db.query(
        `INSERT INTO public.venue_facilities (venue_id, facility_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [venue.id, fRes.rows[0].id]
      );
    }
  }

  // 3. 4NF/5NF Promo M:N junctions (eliminates multi-valued dependencies promo ->> space & promo ->> payment_method)
  await db.query(`
    CREATE TABLE IF NOT EXISTS public.promo_target_spaces (
      promo_id INTEGER NOT NULL REFERENCES public.promos(id) ON DELETE CASCADE,
      space_id INTEGER NOT NULL REFERENCES public.spaces(id) ON DELETE CASCADE,
      PRIMARY KEY (promo_id, space_id)
    );
    CREATE TABLE IF NOT EXISTS public.promo_target_payment_methods (
      promo_id INTEGER NOT NULL REFERENCES public.promos(id) ON DELETE CASCADE,
      payment_method_id INTEGER NOT NULL REFERENCES public.payment_methods(id) ON DELETE CASCADE,
      PRIMARY KEY (promo_id, payment_method_id)
    );
  `);

  // Backfill promo_target_spaces and promo_target_payment_methods if empty
  const promosRes = await db.query(`SELECT id, target_space_id, target_space_ids, target_payment_methods FROM public.promos`);
  for (const pr of promosRes.rows) {
    const spaceIds = new Set();
    if (pr.target_space_id) spaceIds.add(Number(pr.target_space_id));
    if (pr.target_space_ids) {
      try {
        const parsed = JSON.parse(pr.target_space_ids);
        if (Array.isArray(parsed)) parsed.forEach((id) => Number(id) > 0 && spaceIds.add(Number(id)));
      } catch {
        String(pr.target_space_ids)
          .split(",")
          .forEach((s) => Number(s.trim()) > 0 && spaceIds.add(Number(s.trim())));
      }
    }
    for (const sid of spaceIds) {
      await db.query(
        `INSERT INTO public.promo_target_spaces (promo_id, space_id)
         SELECT $1, id FROM public.spaces WHERE id = $2
         ON CONFLICT DO NOTHING`,
        [pr.id, sid]
      );
    }

    if (pr.target_payment_methods) {
      let pmIds = [];
      try {
        const parsed = JSON.parse(pr.target_payment_methods);
        if (Array.isArray(parsed)) pmIds = parsed.map(Number).filter((n) => n > 0);
      } catch {
        pmIds = String(pr.target_payment_methods)
          .split(",")
          .map((s) => Number(s.trim()))
          .filter((n) => n > 0);
      }
      for (const pmid of pmIds) {
        await db.query(
          `INSERT INTO public.promo_target_payment_methods (promo_id, payment_method_id)
           SELECT $1, id FROM public.payment_methods WHERE id = $2
           ON CONFLICT DO NOTHING`,
          [pr.id, pmid]
        );
      }
    }
  }

  // 4. 1NF/4NF Pricing calendar tables (eliminates comma-separated holiday_dates & weekend_days)
  await db.query(`
    CREATE TABLE IF NOT EXISTS public.holiday_dates (
      holiday_date DATE PRIMARY KEY,
      label VARCHAR(150)
    );
    CREATE TABLE IF NOT EXISTS public.weekend_days (
      day_of_week SMALLINT PRIMARY KEY CHECK (day_of_week BETWEEN 0 AND 6)
    );
  `);

  const psRes = await db.query(`SELECT holiday_dates, weekend_days FROM public.pricing_settings ORDER BY id ASC LIMIT 1`);
  if (psRes.rows.length > 0) {
    const { holiday_dates: hd, weekend_days: wd } = psRes.rows[0];
    if (hd) {
      for (const d of String(hd).split(",").map((s) => s.trim()).filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s))) {
        await db.query(`INSERT INTO public.holiday_dates (holiday_date) VALUES ($1::date) ON CONFLICT DO NOTHING`, [d]);
      }
    }
    if (wd) {
      for (const day of String(wd).split(",").map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)) {
        await db.query(`INSERT INTO public.weekend_days (day_of_week) VALUES ($1) ON CONFLICT DO NOTHING`, [day]);
      }
    }
  }

  // 5. 3NF/BCNF Loyalty Points Ledger (audit trail for every points_balance mutation)
  await db.query(`
    CREATE TABLE IF NOT EXISTS public.point_transactions (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
      booking_id BIGINT REFERENCES public.bookings(id) ON DELETE SET NULL,
      delta_amount INTEGER NOT NULL,
      tx_type VARCHAR(30) NOT NULL,
      note TEXT,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
  `);

  globalThis.__titikfokusNormalizedSchemaReady = true;
}
