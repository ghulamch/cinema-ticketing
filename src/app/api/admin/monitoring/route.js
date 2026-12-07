import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireStaff } from "@/lib/session";

const FACILITY_CATS = ["TOILET", "STAIRS", "ELEVATOR", "ENTRANCE", "PANTRY", "MUSHOLLA", "PRINTER"];

export async function GET(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;

    const [floorsRes, desksRes, bookingsRes] = await Promise.all([
      query(
        `SELECT id, name, COALESCE(floor_number, 1)::int AS floor_number
         FROM public.rooms
         ORDER BY COALESCE(floor_number, 1) ASC, id ASC`
      ),
      query(
        `SELECT d.id, d.room_id, d.desk_number,
                COALESCE(d.space_category, 'INDIVIDUAL_DESK') AS space_category,
                rm.name AS floor_name
         FROM public.desks d
         JOIN public.rooms rm ON rm.id = d.room_id
         WHERE COALESCE(d.is_active, TRUE) = TRUE
           AND COALESCE(d.space_category, 'INDIVIDUAL_DESK') <> ALL($1::text[])
         ORDER BY COALESCE(rm.floor_number, 1) ASC, d.pos_y ASC, d.pos_x ASC, d.id ASC`,
        [FACILITY_CATS]
      ),
      query(
        `SELECT
           bd.desk_id,
           bd.desk_status,
           bd.checked_in_at,
           b.booking_code,
           b.status AS booking_status,
           COALESCE(u.name, 'Tamu') AS customer_name,
           TO_CHAR(COALESCE(bd.booking_date, b.booking_date, ts.slot_date), 'YYYY-MM-DD') AS booking_date,
           TO_CHAR(COALESCE(bd.start_time, b.start_time, ts.start_time), 'HH24:MI') AS start_time,
           TO_CHAR(COALESCE(bd.end_time, b.end_time, ts.end_time), 'HH24:MI') AS end_time
         FROM public.booking_desks bd
         JOIN public.bookings b ON b.id = bd.booking_id
         LEFT JOIN public.users u ON u.id = b.user_id
         LEFT JOIN public.time_slots ts ON ts.id = bd.slot_id
         WHERE b.status IN ('PAID', 'CONFIRMED')
           AND COALESCE(bd.booking_date, b.booking_date, ts.slot_date) = (NOW() AT TIME ZONE 'Asia/Jakarta')::date
         ORDER BY COALESCE(bd.start_time, b.start_time, ts.start_time) ASC`
      ),
    ]);

    const sessionsByDesk = new Map();
    for (const row of bookingsRes.rows) {
      const did = Number(row.desk_id);
      if (!sessionsByDesk.has(did)) sessionsByDesk.set(did, []);
      sessionsByDesk.get(did).push({
        booking_code: row.booking_code,
        customer_name: row.customer_name,
        desk_status: row.desk_status,
        booking_date: row.booking_date,
        start_time: row.start_time,
        end_time: row.end_time,
        start_iso: `${row.booking_date}T${row.start_time}:00+07:00`,
        end_iso: `${row.booking_date}T${row.end_time}:00+07:00`,
      });
    }

    const desks = desksRes.rows.map((d) => ({
      ...d,
      todaySessions: sessionsByDesk.get(Number(d.id)) || [],
    }));

    return NextResponse.json({
      success: true,
      serverNowIso: new Date().toISOString(),
      floors: floorsRes.rows,
      desks,
    });
  } catch (err) {
    console.error("GET /api/admin/monitoring error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
