import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";

export async function GET() {
  try {
    try {
      await initDatabase();
    } catch {
      // Ignore if already initialized
    }

    const [venueRes, roomsRes, desksRes] = await Promise.all([
      query("SELECT id, name, city, address, open_hours, facilities, category_prices FROM public.venues ORDER BY id ASC LIMIT 1"),
      query(
        `SELECT r.id, r.venue_id, r.name, r.room_type, r.total_capacity,
                r.weekday_price, r.weekend_surcharge, r.holiday_surcharge,
                r.vip_surcharge, r.sweetbox_surcharge,
                (SELECT COUNT(*)::int FROM public.time_slots ts WHERE ts.room_id = r.id AND ts.status = 'OPEN') AS open_slot_count
         FROM public.rooms r
         ORDER BY r.id ASC`
      ),
      query(
        `SELECT room_id, COALESCE(space_category, 'INDIVIDUAL_DESK') AS space_category
         FROM public.desks
         WHERE COALESCE(is_active, TRUE) = TRUE`
      ),
    ]);

    const venue = venueRes.rows[0] || null;
    const catPrices = venue?.category_prices && typeof venue.category_prices === "object" ? venue.category_prices : {};
    const FACILITY_CATS = new Set(["TOILET", "STAIRS", "ELEVATOR", "ENTRANCE", "PANTRY", "MUSHOLLA", "PRINTER"]);
    const floorMinPrice = new Map();
    for (const d of desksRes.rows) {
      const cat = String(d.space_category || "INDIVIDUAL_DESK").toUpperCase();
      if (FACILITY_CATS.has(cat)) continue;
      const p = Number(catPrices[cat] ?? 5000);
      const rid = Number(d.room_id);
      if (!floorMinPrice.has(rid) || p < floorMinPrice.get(rid)) {
        floorMinPrice.set(rid, p);
      }
    }
    const defaultStart = Number(catPrices.INDIVIDUAL_DESK ?? 5000);
    const enrichedRooms = roomsRes.rows.map((r) => ({
      ...r,
      weekday_price: floorMinPrice.get(Number(r.id)) ?? defaultStart,
    }));

    return NextResponse.json({
      success: true,
      venue,
      rooms: enrichedRooms,
    });
  } catch (error) {
    console.error("GET /api/venue error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
