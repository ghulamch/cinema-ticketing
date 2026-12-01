import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function POST(request) {
  try {
    const body = await request.json();
    const code = (body.code || "").trim();
    const action = body.action || "VERIFY"; // "VERIFY" or "CHECK_IN"
    const officerName = body.officerName || "Cinema Officer";

    if (!code) {
      return NextResponse.json(
        { success: false, error: "Kode booking atau token QR wajib diisi." },
        { status: 400 }
      );
    }

    // 1. Look up booking and seats
    const bookingRes = await query(
      `SELECT 
        b.id AS booking_id,
        b.booking_code,
        b.total_amount,
        b.status AS booking_status,
        b.created_at,
        u.name AS customer_name,
        u.phone_number AS customer_phone,
        u.email AS customer_email,
        m.title AS movie_title,
        m.age_rating,
        TO_CHAR(s.show_date, 'YYYY-MM-DD') AS show_date,
        s.start_time,
        s.end_time,
        st.name AS studio_name,
        st.studio_type
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      JOIN schedules s ON b.schedule_id = s.id
      JOIN movies m ON s.movie_id = m.id
      JOIN studios st ON s.studio_id = st.id
      WHERE b.booking_code = $1 OR EXISTS (
        SELECT 1 FROM booking_seats bs WHERE bs.booking_id = b.id AND bs.qr_token = $1
      )
      LIMIT 1`,
      [code]
    );

    if (bookingRes.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: "Tiket tidak ditemukan. Periksa kembali kode booking atau QR token." },
        { status: 404 }
      );
    }

    const booking = bookingRes.rows[0];

    // 2. Fetch seats for this booking
    const seatsRes = await query(
      `SELECT 
        bs.id AS booking_seat_id,
        bs.final_price,
        bs.seat_status,
        bs.qr_token,
        bs.checked_in_at,
        se.row_label,
        se.seat_number,
        se.seat_tier
      FROM booking_seats bs
      JOIN seats se ON bs.seat_id = se.id
      WHERE bs.booking_id = $1
      ORDER BY se.row_label ASC, se.seat_number ASC`,
      [booking.booking_id]
    );

    const seatList = seatsRes.rows;

    // 3. Handle check-in action
    if (action === "CHECK_IN") {
      const alreadyCheckedIn = seatList.every((s) => s.seat_status === "CHECKED_IN");
      if (alreadyCheckedIn) {
        return NextResponse.json({
          success: true,
          alreadyCheckedIn: true,
          message: "Tiket ini sudah pernah di-check in sebelumnya.",
          booking,
          seats: seatList,
        });
      }

      // Update seats to CHECKED_IN
      await query(
        `UPDATE booking_seats 
         SET seat_status = 'CHECKED_IN', checked_in_at = CURRENT_TIMESTAMP 
         WHERE booking_id = $1`,
        [booking.booking_id]
      );

      // Record audit log
      await query(
        `INSERT INTO audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
         VALUES ($1, $2, 'TICKET_CHECK_IN', $3, $4, $5)`,
        [
          "booking_seats",
          booking.booking_id,
          JSON.stringify({ booking_code: booking.booking_code, previous_status: "BOOKED" }),
          JSON.stringify({ booking_code: booking.booking_code, new_status: "CHECKED_IN", timestamp: new Date().toISOString() }),
          officerName,
        ]
      );

      // Re-fetch updated seats
      const updatedSeats = await query(
        `SELECT 
          bs.id AS booking_seat_id,
          bs.final_price,
          bs.seat_status,
          bs.qr_token,
          bs.checked_in_at,
          se.row_label,
          se.seat_number,
          se.seat_tier
        FROM booking_seats bs
        JOIN seats se ON bs.seat_id = se.id
        WHERE bs.booking_id = $1
        ORDER BY se.row_label ASC, se.seat_number ASC`,
        [booking.booking_id]
      );

      return NextResponse.json({
        success: true,
        message: "Check-in berhasil! Penonton dipersilakan masuk ke studio.",
        booking,
        seats: updatedSeats.rows,
      });
    }

    // Default verify response
    return NextResponse.json({
      success: true,
      message: "Tiket valid.",
      booking,
      seats: seatList,
    });
  } catch (error) {
    console.error("Validate ticket error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal memverifikasi tiket: " + error.message },
      { status: 500 }
    );
  }
}
