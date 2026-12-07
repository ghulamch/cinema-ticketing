import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireStaff } from "@/lib/session";

export async function POST(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;

    const body = await request.json();
    const code = (body.code || "").trim();
    const action = body.action || "VERIFY";
    const officerName = auth.user.name || "Workspace Officer";

    if (!code) {
      return NextResponse.json(
        { success: false, error: "Kode booking atau token QR wajib diisi." },
        { status: 400 }
      );
    }

    const bookingRes = await query(
      `SELECT
        b.id AS booking_id,
        b.booking_code,
        b.booking_scope,
        b.total_amount,
        b.status AS booking_status,
        b.created_at,
        COALESCE(u.name, 'Pengguna Terhapus') AS customer_name,
        COALESCE(u.phone_number, '-') AS customer_phone,
        COALESCE(u.email, '-') AS customer_email,
        sp.title AS space_title,
        sp.category,
        sp.capacity_label,
        TO_CHAR(ts.slot_date, 'YYYY-MM-DD') AS slot_date,
        ts.start_time,
        ts.end_time,
        rm.name AS room_name,
        rm.room_type
      FROM public.bookings b
      LEFT JOIN public.users u ON b.user_id = u.id
      JOIN public.time_slots ts ON b.slot_id = ts.id
      JOIN public.spaces sp ON ts.space_id = sp.id
      JOIN public.rooms rm ON ts.room_id = rm.id
      WHERE b.booking_code = $1 OR EXISTS (
        SELECT 1 FROM public.booking_desks bd WHERE bd.booking_id = b.id AND bd.qr_token = $1
      )
      LIMIT 1`,
      [code]
    );

    if (bookingRes.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: "Reservasi tidak ditemukan. Periksa kembali kode booking atau QR token." },
        { status: 404 }
      );
    }

    const booking = bookingRes.rows[0];

    const desksRes = await query(
      `SELECT
        bd.id AS booking_desk_id,
        bd.final_price,
        bd.desk_status,
        bd.qr_token,
        bd.checked_in_at,
        dk.desk_number,
        dk.row_label,
        dk.seat_number,
        dk.desk_tier
      FROM public.booking_desks bd
      JOIN public.desks dk ON bd.desk_id = dk.id
      WHERE bd.booking_id = $1
      ORDER BY dk.row_label ASC, dk.seat_number ASC`,
      [booking.booking_id]
    );

    const deskList = desksRes.rows;

    if (action === "CHECK_IN") {
      if (booking.booking_status !== "PAID" && booking.booking_status !== "CONFIRMED") {
        return NextResponse.json(
          { success: false, error: `Reservasi belum lunas (status: ${booking.booking_status}). Check-in ditolak.` },
          { status: 400 }
        );
      }
      if (deskList.length === 0) {
        return NextResponse.json(
          { success: false, error: "Data meja/ruangan pada reservasi ini tidak ditemukan." },
          { status: 400 }
        );
      }
      const alreadyCheckedIn = deskList.every((d) => d.desk_status === "CHECKED_IN");
      if (alreadyCheckedIn) {
        return NextResponse.json({
          success: true,
          alreadyCheckedIn: true,
          message: "Reservasi ini sudah pernah di-check in sebelumnya.",
          booking,
          desks: deskList,
        });
      }

      await query(
        `UPDATE public.booking_desks
         SET desk_status = 'CHECKED_IN', checked_in_at = CURRENT_TIMESTAMP
         WHERE booking_id = $1`,
        [booking.booking_id]
      );

      await query(
        `INSERT INTO public.audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
         VALUES ($1, $2, 'DESK_CHECK_IN', $3, $4, $5)`,
        [
          "booking_desks",
          booking.booking_id,
          JSON.stringify({ booking_code: booking.booking_code, previous_status: "BOOKED" }),
          JSON.stringify({ booking_code: booking.booking_code, new_status: "CHECKED_IN", timestamp: new Date().toISOString() }),
          officerName,
        ]
      );

      const updatedDesks = await query(
        `SELECT
          bd.id AS booking_desk_id,
          bd.final_price,
          bd.desk_status,
          bd.qr_token,
          bd.checked_in_at,
          dk.desk_number,
          dk.row_label,
          dk.seat_number,
          dk.desk_tier
        FROM public.booking_desks bd
        JOIN public.desks dk ON bd.desk_id = dk.id
        WHERE bd.booking_id = $1
        ORDER BY dk.row_label ASC, dk.seat_number ASC`,
        [booking.booking_id]
      );

      return NextResponse.json({
        success: true,
        message: "Check-in berhasil! Member dipersilakan masuk ke area kerja.",
        booking,
        desks: updatedDesks.rows,
      });
    }

    return NextResponse.json({
      success: true,
      message: "Reservasi valid.",
      booking,
      desks: deskList,
    });
  } catch (error) {
    console.error("Validate reservation error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal memverifikasi reservasi: " + error.message },
      { status: 500 }
    );
  }
}
