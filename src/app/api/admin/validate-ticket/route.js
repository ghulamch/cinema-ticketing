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
        COALESCE(sp.title, 'Coworking Hourly Booking') AS space_title,
        COALESCE(sp.category, 'HOURLY') AS category,
        COALESCE(sp.capacity_label, 'Per Jam') AS capacity_label,
        COALESCE(TO_CHAR(b.booking_date, 'YYYY-MM-DD'), TO_CHAR(ts.slot_date, 'YYYY-MM-DD')) AS slot_date,
        COALESCE(TO_CHAR(b.start_time, 'HH24:MI'), TO_CHAR(ts.start_time, 'HH24:MI')) AS start_time,
        COALESCE(TO_CHAR(b.end_time, 'HH24:MI'), TO_CHAR(ts.end_time, 'HH24:MI')) AS end_time,
        COALESCE(rm.name, fl.name, 'Lantai 1') AS room_name,
        COALESCE(rm.room_type, fl.room_type, 'FLOOR') AS room_type
      FROM public.bookings b
      LEFT JOIN public.users u ON b.user_id = u.id
      LEFT JOIN public.time_slots ts ON b.slot_id = ts.id
      LEFT JOIN public.spaces sp ON ts.space_id = sp.id
      LEFT JOIN public.rooms rm ON ts.room_id = rm.id
      LEFT JOIN public.rooms fl ON b.floor_id = fl.id
      WHERE UPPER(b.booking_code) = UPPER($1) OR EXISTS (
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
        dk.desk_tier,
        dr.name AS floor_name
      FROM public.booking_desks bd
      JOIN public.desks dk ON bd.desk_id = dk.id
      LEFT JOIN public.rooms dr ON dk.room_id = dr.id
      WHERE bd.booking_id = $1
      ORDER BY dr.name ASC, dk.row_label ASC, dk.seat_number ASC`,
      [booking.booking_id]
    );

    const deskList = desksRes.rows.map((d) => ({
      ...d,
      booking_seat_id: d.booking_desk_id,
      seat_status: d.desk_status,
    }));
    const actualFloors = Array.from(new Set(deskList.map((d) => d.floor_name).filter(Boolean))).join(", ");
    const bookingWithAliases = {
      ...booking,
      room_name: actualFloors || booking.room_name,
      movie_title: booking.space_title,
      studio_name: actualFloors || booking.room_name,
    };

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
          booking: bookingWithAliases,
          desks: deskList,
          seats: deskList,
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
          dk.desk_tier,
          dr.name AS floor_name
        FROM public.booking_desks bd
        JOIN public.desks dk ON bd.desk_id = dk.id
        LEFT JOIN public.rooms dr ON dk.room_id = dr.id
        WHERE bd.booking_id = $1
        ORDER BY dr.name ASC, dk.row_label ASC, dk.seat_number ASC`,
        [booking.booking_id]
      );

      const updatedList = updatedDesks.rows.map((d) => ({
        ...d,
        booking_seat_id: d.booking_desk_id,
        seat_status: d.desk_status,
      }));

      return NextResponse.json({
        success: true,
        message: "Check-in berhasil! Member dipersilakan masuk ke area kerja.",
        booking: bookingWithAliases,
        desks: updatedList,
        seats: updatedList,
      });
    }

    return NextResponse.json({
      success: true,
      message: "Reservasi valid.",
      booking: bookingWithAliases,
      desks: deskList,
      seats: deskList,
    });
  } catch (error) {
    console.error("Validate reservation error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal memverifikasi reservasi: " + error.message },
      { status: 500 }
    );
  }
}
