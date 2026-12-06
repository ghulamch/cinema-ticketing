import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { ensureSeatLocksTable } from "../route";
import { requireAuth } from "@/lib/session";

const MAX_LOCKED_SEATS = 8;

export async function POST(request, context) {
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;

    const { id } = await context.params;
    const scheduleId = Number(id);
    const body = await request.json();
    const { seatIds = [], sessionId, action = "LOCK" } = body;
    const userId = auth.user.id;

    if (!scheduleId || !sessionId) {
      return NextResponse.json(
        { success: false, error: "scheduleId dan sessionId wajib diisi." },
        { status: 400 }
      );
    }

    const schedRes = await query(
      `SELECT studio_id, status,
              ((show_date + start_time) AT TIME ZONE 'Asia/Jakarta') <= NOW() AS has_started
       FROM schedules WHERE id = $1 LIMIT 1`,
      [scheduleId]
    );
    if (schedRes.rows.length === 0 || schedRes.rows[0].status !== "OPEN") {
      return NextResponse.json(
        { success: false, error: "Jadwal tidak ditemukan atau sudah ditutup." },
        { status: 400 }
      );
    }
    const isStaffUser = ["ADMIN", "PETUGAS_OUTLET", "PETUGAS_BIOSKOP", "OFFICER"].includes(auth.user.role);
    if (action === "LOCK" && schedRes.rows[0].has_started && !isStaffUser) {
      return NextResponse.json(
        { success: false, error: "Jadwal tayang ini sudah dimulai." },
        { status: 400 }
      );
    }
    const studioId = schedRes.rows[0].studio_id;

    await ensureSeatLocksTable();
    await query("DELETE FROM seat_locks WHERE expires_at <= NOW()");

    if (action === "UNLOCK_ALL") {
      await query("DELETE FROM seat_locks WHERE schedule_id = $1 AND session_id = $2", [
        scheduleId,
        sessionId,
      ]);
      return NextResponse.json({ success: true });
    }

    const numericSeatIds = Array.isArray(seatIds) ? [...new Set(seatIds.map(Number).filter(Boolean))] : [];
    if (numericSeatIds.length === 0) {
      return NextResponse.json({ success: false, error: "Pilih minimal 1 kursi." }, { status: 400 });
    }
    if (numericSeatIds.length > MAX_LOCKED_SEATS) {
      return NextResponse.json(
        { success: false, error: `Maksimal ${MAX_LOCKED_SEATS} kursi dapat dikunci sekaligus.` },
        { status: 400 }
      );
    }

    // Verify all seats belong to this schedule's studio
    const validSeatsRes = await query(
      "SELECT COUNT(*)::int AS cnt FROM seats WHERE studio_id = $1 AND id = ANY($2::int[])",
      [studioId, numericSeatIds]
    );
    if (validSeatsRes.rows[0].cnt !== numericSeatIds.length) {
      return NextResponse.json(
        { success: false, error: "Kursi tidak valid untuk jadwal studio ini." },
        { status: 400 }
      );
    }

    if (action === "UNLOCK") {
      await query(
        "DELETE FROM seat_locks WHERE schedule_id = $1 AND session_id = $2 AND seat_id = ANY($3::int[])",
        [scheduleId, sessionId, numericSeatIds]
      );
      return NextResponse.json({ success: true });
    }

    // action === "LOCK"
    // 1. Check if any seat is already booked
    const bookedCheck = await query(
      `SELECT bs.seat_id
       FROM booking_seats bs
       JOIN bookings b ON bs.booking_id = b.id
       WHERE bs.schedule_id = $1
         AND bs.seat_id = ANY($2::int[])
         AND b.status NOT IN ('CANCELLED', 'EXPIRED', 'FAILED')`,
      [scheduleId, numericSeatIds]
    );

    if (bookedCheck.rows.length > 0) {
      return NextResponse.json(
        { success: false, error: "Kursi sudah dipesan oleh penonton lain." },
        { status: 409 }
      );
    }

    // 2. Check if any seat is locked by another session
    const lockCheck = await query(
      `SELECT seat_id
       FROM seat_locks
       WHERE schedule_id = $1
         AND seat_id = ANY($2::int[])
         AND session_id <> $3
         AND expires_at > NOW()`,
      [scheduleId, numericSeatIds, sessionId]
    );

    if (lockCheck.rows.length > 0) {
      return NextResponse.json(
        { success: false, error: "Kursi sedang dipilih oleh penonton lain. Silakan pilih kursi lain." },
        { status: 409 }
      );
    }

    // 3. Upsert atomic 10-minute lock for each seat
    for (const sId of numericSeatIds) {
      await query(
        `INSERT INTO seat_locks (schedule_id, seat_id, session_id, user_id, expires_at)
         VALUES ($1, $2, $3, $4, NOW() + INTERVAL '10 minutes')
         ON CONFLICT (schedule_id, seat_id)
         DO UPDATE SET
           session_id = EXCLUDED.session_id,
           user_id = EXCLUDED.user_id,
           expires_at = EXCLUDED.expires_at
         WHERE seat_locks.expires_at <= NOW() OR seat_locks.session_id = EXCLUDED.session_id`,
        [scheduleId, sId, sessionId, userId ? Number(userId) : null]
      );
    }

    // Verify all requested seats are now locked by this session
    const verifyRes = await query(
      `SELECT seat_id
       FROM seat_locks
       WHERE schedule_id = $1
         AND seat_id = ANY($2::int[])
         AND session_id = $3
         AND expires_at > NOW()`,
      [scheduleId, numericSeatIds, sessionId]
    );

    if (verifyRes.rows.length !== numericSeatIds.length) {
      return NextResponse.json(
        { success: false, error: "Kursi baru saja diambil penonton lain." },
        { status: 409 }
      );
    }

    return NextResponse.json({ success: true, lockedSeatIds: numericSeatIds });
  } catch (error) {
    console.error("POST /api/schedules/[id]/seats/lock error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal mengunci kursi: " + error.message },
      { status: 500 }
    );
  }
}
