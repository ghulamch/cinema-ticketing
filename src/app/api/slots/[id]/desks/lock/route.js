import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/session";

export async function POST(request, context) {
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;

    const { id } = await context.params;
    const slotId = Number(id);
    const body = await request.json();
    const { deskIds = [], wholeRoom = false, sessionId, action = "LOCK" } = body;
    const userId = auth.user.id;

    if (!slotId || !sessionId) {
      return NextResponse.json({ success: false, error: "slotId dan sessionId wajib diisi." }, { status: 400 });
    }

    const slotRes = await query(
      `SELECT ts.id, ts.room_id, ts.status,
              (
                (ts.slot_date::timestamp + ts.start_time)
                <= (NOW() AT TIME ZONE 'Asia/Jakarta')
              ) AS has_started
       FROM public.time_slots ts
       WHERE ts.id = $1`,
      [slotId]
    );
    if (slotRes.rows.length === 0 || slotRes.rows[0].status !== "OPEN") {
      return NextResponse.json({ success: false, error: "Sesi waktu tidak ditemukan atau sudah ditutup." }, { status: 400 });
    }

    const isStaffUser = ["ADMIN", "OFFICER", "KASIR"].includes(auth.user.role);
    if (action === "LOCK" && slotRes.rows[0].has_started && !isStaffUser) {
      return NextResponse.json({ success: false, error: "Sesi waktu ini sudah dimulai." }, { status: 400 });
    }
    const roomId = slotRes.rows[0].room_id;

    await query("DELETE FROM public.desk_locks WHERE expires_at <= NOW()");

    if (action === "UNLOCK_ALL") {
      await query("DELETE FROM public.desk_locks WHERE slot_id = $1 AND session_id = $2", [slotId, sessionId]);
      return NextResponse.json({ success: true });
    }

    let numericDeskIds = [];
    if (wholeRoom) {
      const allDesksRes = await query("SELECT id FROM public.desks WHERE room_id = $1 ORDER BY id ASC", [roomId]);
      numericDeskIds = allDesksRes.rows.map((r) => Number(r.id));
    } else {
      numericDeskIds = [...new Set((deskIds || []).map(Number).filter((n) => Number.isInteger(n) && n > 0))];
    }

    if (numericDeskIds.length === 0) {
      return NextResponse.json({ success: false, error: "Pilih minimal 1 meja/kursi." }, { status: 400 });
    }

    if (action === "UNLOCK") {
      await query(
        "DELETE FROM public.desk_locks WHERE slot_id = $1 AND session_id = $2 AND desk_id = ANY($3::int[])",
        [slotId, sessionId, numericDeskIds]
      );
      return NextResponse.json({ success: true });
    }

    const validDeskRes = await query(
      "SELECT id FROM public.desks WHERE room_id = $1 AND id = ANY($2::int[])",
      [roomId, numericDeskIds]
    );
    if (validDeskRes.rows.length !== numericDeskIds.length) {
      return NextResponse.json({ success: false, error: "Meja tidak valid untuk ruangan ini." }, { status: 400 });
    }

    const bookedCheck = await query(
      `SELECT bd.desk_id
       FROM public.booking_desks bd
       JOIN public.bookings b ON bd.booking_id = b.id
       WHERE bd.slot_id = $1
         AND bd.desk_id = ANY($2::int[])
         AND b.status NOT IN ('CANCELLED', 'EXPIRED', 'FAILED')`,
      [slotId, numericDeskIds]
    );
    if (bookedCheck.rows.length > 0) {
      return NextResponse.json(
        {
          success: false,
          error: wholeRoom
            ? "Sebagian meja di ruangan ini sudah dipesan. Silakan pilih meja yang tersedia."
            : "Meja sudah dipesan oleh pengguna lain.",
        },
        { status: 409 }
      );
    }

    const lockCheck = await query(
      `SELECT desk_id
       FROM public.desk_locks
       WHERE slot_id = $1
         AND desk_id = ANY($2::int[])
         AND session_id <> $3
         AND expires_at > NOW()`,
      [slotId, numericDeskIds, sessionId]
    );
    if (lockCheck.rows.length > 0) {
      return NextResponse.json(
        { success: false, error: "Meja atau ruangan sedang dipilih oleh pengguna lain." },
        { status: 409 }
      );
    }

    await query("DELETE FROM public.desk_locks WHERE slot_id = $1 AND session_id = $2", [slotId, sessionId]);

    for (const dId of numericDeskIds) {
      await query(
        `INSERT INTO public.desk_locks (slot_id, desk_id, session_id, user_id, expires_at)
         VALUES ($1, $2, $3, $4, NOW() + INTERVAL '10 minutes')
         ON CONFLICT (slot_id, desk_id)
         DO UPDATE SET
           session_id = EXCLUDED.session_id,
           user_id = EXCLUDED.user_id,
           expires_at = EXCLUDED.expires_at
         WHERE public.desk_locks.expires_at <= NOW() OR public.desk_locks.session_id = EXCLUDED.session_id`,
        [slotId, dId, sessionId, userId ? Number(userId) : null]
      );
    }

    return NextResponse.json({ success: true, lockedDeskIds: numericDeskIds, wholeRoom: Boolean(wholeRoom) });
  } catch (error) {
    console.error("POST /api/slots/[id]/desks/lock error:", error);
    return NextResponse.json({ success: false, error: "Gagal mengunci meja: " + error.message }, { status: 500 });
  }
}
