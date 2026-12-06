import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function ensureSeatLocksTable() {
  if (globalThis.__seatLocksTableReady) return;
  await query(`
    CREATE TABLE IF NOT EXISTS seat_locks (
      id SERIAL PRIMARY KEY,
      schedule_id INT NOT NULL,
      seat_id INT NOT NULL,
      session_id TEXT NOT NULL,
      user_id INT,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(schedule_id, seat_id)
    )
  `);
  globalThis.__seatLocksTableReady = true;
}

export async function GET(request, context) {
  try {
    const { id } = await context.params;
    const scheduleId = Number(id);
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("sessionId") || "";

    if (!scheduleId) {
      return NextResponse.json({ success: false, error: "scheduleId tidak valid." }, { status: 400 });
    }

    await ensureSeatLocksTable();
    // Clean expired locks
    await query("DELETE FROM seat_locks WHERE expires_at <= NOW()");

    const schedRes = await query(
      `SELECT
         s.id,
         s.movie_id,
         s.studio_id,
         TO_CHAR(s.show_date, 'YYYY-MM-DD') AS show_date,
         s.start_time,
         s.end_time,
         s.base_price,
         m.title AS movie_title,
         m.poster_src,
         m.age_rating,
         st.name AS studio_name,
         st.studio_type,
         COALESCE(st.vip_surcharge, 15000) AS vip_surcharge,
         COALESCE(st.sweetbox_surcharge, 20000) AS sweetbox_surcharge,
         c.id AS cinema_id,
         c.name AS cinema_name,
         c.city AS cinema_city
       FROM schedules s
       JOIN movies m ON s.movie_id = m.id
       JOIN studios st ON s.studio_id = st.id
       JOIN cinemas c ON st.cinema_id = c.id
       WHERE s.id = $1
       LIMIT 1`,
      [scheduleId]
    );

    if (schedRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Jadwal tidak ditemukan." }, { status: 404 });
    }

    const schedule = schedRes.rows[0];

    const [seatsRes, bookedRes, locksRes] = await Promise.all([
      query(
        `SELECT id, row_label, seat_number, seat_tier, price_multiplier
         FROM seats
         WHERE studio_id = $1
         ORDER BY row_label ASC, seat_number ASC`,
        [schedule.studio_id]
      ),
      query(
        `SELECT bs.seat_id
         FROM booking_seats bs
         JOIN bookings b ON bs.booking_id = b.id
         WHERE bs.schedule_id = $1
           AND b.status NOT IN ('CANCELLED', 'EXPIRED', 'FAILED')`,
        [scheduleId]
      ),
      query(
        `SELECT seat_id, session_id
         FROM seat_locks
         WHERE schedule_id = $1 AND expires_at > NOW()`,
        [scheduleId]
      ),
    ]);

    const bookedSeatIds = bookedRes.rows.map((r) => Number(r.seat_id));
    const lockedByOthersIds = [];
    const myLockedSeatIds = [];

    for (const l of locksRes.rows) {
      const sId = Number(l.seat_id);
      if (sessionId && l.session_id === sessionId) {
        myLockedSeatIds.push(sId);
      } else {
        lockedByOthersIds.push(sId);
      }
    }

    return NextResponse.json({
      success: true,
      schedule,
      seats: seatsRes.rows,
      bookedSeatIds,
      lockedByOthersIds,
      myLockedSeatIds,
    });
  } catch (error) {
    console.error("GET /api/schedules/[id]/seats error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memuat kursi studio: " + error.message },
      { status: 500 }
    );
  }
}
