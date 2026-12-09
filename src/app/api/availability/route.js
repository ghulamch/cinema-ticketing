import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";

export async function GET(request) {
  try {
    await initDatabase();

    const { searchParams } = new URL(request.url);
    const date = String(searchParams.get("date") || "").slice(0, 10);
    const startHour = String(searchParams.get("startHour") || "09:00").slice(
      0,
      5,
    );
    const endHour = String(searchParams.get("endHour") || "10:00").slice(0, 5);

    const venueRes = await query(
      `SELECT id, name, city, address, category_prices FROM public.venues ORDER BY id ASC LIMIT 1`,
    );
    const venue = venueRes.rows[0] || {
      id: 1,
      name: "TitikFokus Hub",
      city: "JAKARTA",
      address: "",
      category_prices: {},
    };
    const categoryPrices =
      venue?.category_prices && typeof venue.category_prices === "object"
        ? venue.category_prices
        : {};

    const floorsRes = await query(
      `SELECT id, venue_id, name, COALESCE(floor_number, 1)::int AS floor_number,
              COALESCE(grid_cols, 10)::int AS grid_cols,
              COALESCE(grid_rows, 8)::int AS grid_rows,
              total_capacity
       FROM public.rooms
       ORDER BY COALESCE(floor_number, 1) ASC, id ASC`,
    );

    const desksRes = await query(
      `SELECT id, room_id, desk_number, row_label, seat_number,
              COALESCE(pos_x, 0)::int AS pos_x,
              COALESCE(pos_y, 0)::int AS pos_y,
              COALESCE(width_cells, 1)::int AS width_cells,
              COALESCE(height_cells, 1)::int AS height_cells,
              COALESCE(space_category, 'INDIVIDUAL_DESK') AS space_category,
              COALESCE(hourly_price, 25000)::int AS hourly_price,
              COALESCE(rotation, 0)::int AS rotation
       FROM public.desks
       WHERE COALESCE(is_active, TRUE) = TRUE
       ORDER BY COALESCE(pos_y, 0) ASC, COALESCE(pos_x, 0) ASC, id ASC`,
    );

    const bookedDeskIds = new Set();
    if (
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      /^\d{2}:\d{2}$/.test(startHour) &&
      /^\d{2}:\d{2}$/.test(endHour) &&
      startHour < endHour
    ) {
      const overlapRes = await query(
        `SELECT DISTINCT bd.desk_id
         FROM public.booking_desks bd
         JOIN public.bookings b ON b.id = bd.booking_id
         LEFT JOIN public.time_slots ts ON ts.id = bd.slot_id
         WHERE b.status NOT IN ('CANCELLED', 'EXPIRED', 'FAILED')
           AND (b.status = 'PAID' OR b.expires_at > NOW())
           AND COALESCE(bd.booking_date, b.booking_date, ts.slot_date) = $1::date
           AND COALESCE(bd.start_time, b.start_time, ts.start_time) < $3::time
           AND COALESCE(bd.end_time, b.end_time, ts.end_time) > $2::time`,
        [date, `${startHour}:00`, `${endHour}:00`],
      );
      for (const r of overlapRes.rows) {
        bookedDeskIds.add(Number(r.desk_id));
      }
    }

    const FACILITY_CATS = new Set([
      "TOILET",
      "STAIRS",
      "ELEVATOR",
      "ENTRANCE",
      "PANTRY",
      "MUSHOLLA",
      "PRINTER",
    ]);
    const desksByFloor = new Map();
    for (const d of desksRes.rows) {
      const fid = Number(d.room_id);
      const cat = String(d.space_category || "INDIVIDUAL_DESK").toUpperCase();
      const masterPrice = FACILITY_CATS.has(cat)
        ? 0
        : categoryPrices[cat] !== undefined
          ? Number(categoryPrices[cat])
          : Number(d.hourly_price || 5000);
      if (!desksByFloor.has(fid)) desksByFloor.set(fid, []);
      desksByFloor.get(fid).push({
        ...d,
        hourly_price: masterPrice,
        isBooked: bookedDeskIds.has(Number(d.id)),
      });
    }

    const floors = floorsRes.rows.map((f) => ({
      ...f,
      desks: desksByFloor.get(Number(f.id)) || [],
    }));

    return NextResponse.json({
      success: true,
      venue,
      date,
      startHour,
      endHour,
      floors,
    });
  } catch (err) {
    console.error("GET /api/availability error:", err);
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500 },
    );
  }
}
