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

    const [venueRes, roomsRes] = await Promise.all([
      query("SELECT id, name, city, address, open_hours, facilities, category_prices FROM public.venues ORDER BY id ASC LIMIT 1"),
      query(
        `SELECT r.id, r.venue_id, r.name, r.room_type, r.total_capacity,
                r.weekday_price, r.weekend_surcharge, r.holiday_surcharge,
                r.vip_surcharge, r.sweetbox_surcharge,
                (SELECT COUNT(*)::int FROM public.time_slots ts WHERE ts.room_id = r.id AND ts.status = 'OPEN') AS open_slot_count
         FROM public.rooms r
         ORDER BY r.id ASC`
      ),
    ]);

    const venue = venueRes.rows[0] || null;
    return NextResponse.json({
      success: true,
      venue,
      rooms: roomsRes.rows,
    });
  } catch (error) {
    console.error("GET /api/venue error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
