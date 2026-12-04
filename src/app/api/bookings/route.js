import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { computeEffectiveTicketPrice, getPricingSettings } from "@/lib/pricing-db";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const phoneNumber = searchParams.get("phoneNumber");

    if (!userId && !phoneNumber) {
      return NextResponse.json({ success: true, bookings: [] });
    }

    const [res, pricingSettings] = await Promise.all([
      query(
        `SELECT
           b.id,
           b.booking_code,
           b.total_amount,
           b.status,
           b.created_at,
           m.title AS movie_title,
           m.poster_src,
           st.name AS studio_name,
           c.name AS cinema_name,
           s.start_time AS show_time,
           s.show_date,
           s.base_price AS ticket_price,
           COALESCE(st.weekday_price, 35000) AS weekday_price,
           COALESCE(st.weekend_surcharge, 10000) AS weekend_surcharge,
           COALESCE(st.holiday_surcharge, 10000) AS holiday_surcharge,
           STRING_AGG(se.row_label || se.seat_number::text, ', ' ORDER BY se.row_label, se.seat_number) AS seats_list
         FROM bookings b
         LEFT JOIN schedules s ON b.schedule_id = s.id
         LEFT JOIN movies m ON s.movie_id = m.id
         LEFT JOIN studios st ON s.studio_id = st.id
         LEFT JOIN cinemas c ON st.cinema_id = c.id
         LEFT JOIN booking_seats bs ON bs.booking_id = b.id
         LEFT JOIN seats se ON bs.seat_id = se.id
         LEFT JOIN users u ON b.user_id = u.id
         WHERE ($1::int IS NOT NULL AND (b.user_id = $1::int OR ($1::int = 1 AND u.email = 'user@cinepolos.id')))
            OR (
              $2::text IS NOT NULL
              AND $2::text <> ''
              AND (
                u.phone_number = $2::text
                OR RIGHT(REGEXP_REPLACE(COALESCE(u.phone_number, ''), '\D', '', 'g'), 9) =
                   RIGHT(REGEXP_REPLACE($2::text, '\D', '', 'g'), 9)
              )
            )
         GROUP BY b.id, m.title, m.poster_src, st.name, c.name, s.start_time, s.show_date, s.base_price, st.weekday_price, st.weekend_surcharge, st.holiday_surcharge
         ORDER BY b.created_at DESC
         LIMIT 30`,
        [userId ? Number(userId) : null, phoneNumber || null]
      ),
      getPricingSettings(),
    ]);

    const enrichedBookings = res.rows.map((b) => {
      const effective = computeEffectiveTicketPrice({
        basePrice: b.ticket_price,
        studioWeekdayPrice: b.weekday_price,
        weekendSurcharge: b.weekend_surcharge,
        holidaySurcharge: b.holiday_surcharge,
        showDate: b.show_date,
        holidayDates: pricingSettings.holidayDates,
        weekendDays: pricingSettings.weekendDays,
      });
      return {
        ...b,
        ticket_price: effective.price,
        price_type: effective.priceType,
      };
    });

    return NextResponse.json({
      success: true,
      bookings: enrichedBookings,
      serviceFeePerTicket: pricingSettings.serviceFeePerTicket,
    });
  } catch (error) {
    console.error("Get bookings error:", error.message);
    return NextResponse.json({ success: false, error: error.message, bookings: [] }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      movieTitle,
      scheduleId: reqScheduleId,
      seatIds: reqSeatIds,
      sessionId,
      userId: reqUserId,
      seats = [],
      totalPrice,
      customerName,
      customerPhone,
    } = body;

    if (!movieTitle || (!seats.length && (!Array.isArray(reqSeatIds) || reqSeatIds.length === 0))) {
      return NextResponse.json(
        { success: false, error: "Data pemesanan tidak lengkap." },
        { status: 400 }
      );
    }

    try {
      await initDatabase();
    } catch {
      // Continue
    }

    // 1. Resolve user (guarantee userId exists in users table)
    let userId = reqUserId ? Number(reqUserId) : null;
    const phone = customerPhone || "081234567890";
    const name = customerName || "Penonton Cinépolos";
    if (userId) {
      const checkUser = await query("SELECT id FROM users WHERE id = $1 LIMIT 1", [userId]);
      if (checkUser.rows.length === 0) userId = null;
    }
    if (!userId) {
      const userRes = await query(
        "SELECT id FROM users WHERE phone_number = $1 LIMIT 1",
        [phone]
      );
      if (userRes.rows.length > 0) {
        userId = userRes.rows[0].id;
      } else {
        const fallbackUser = await query(
          "SELECT id FROM users ORDER BY (email = 'user@cinepolos.id') DESC, id ASC LIMIT 1"
        );
        userId = fallbackUser.rows[0]?.id || null;
      }
    }

    // 2. Resolve schedule & studio
    let scheduleId = reqScheduleId ? Number(reqScheduleId) : 1;
    let studioId = 1;
    const schedRes = reqScheduleId
      ? await query("SELECT id, studio_id FROM schedules WHERE id = $1 LIMIT 1", [scheduleId])
      : await query("SELECT id, studio_id FROM schedules LIMIT 1");
    if (schedRes.rows.length > 0) {
      scheduleId = schedRes.rows[0].id;
      studioId = schedRes.rows[0].studio_id;
    }

    // 3. Resolve exact seat IDs & prevent double booking
    const resolvedSeatIds = [];
    if (Array.isArray(reqSeatIds) && reqSeatIds.length > 0) {
      for (const sId of reqSeatIds) resolvedSeatIds.push(Number(sId));
    } else {
      for (const seatCode of seats) {
        const rowLabel = seatCode.charAt(0);
        const seatNumber = parseInt(seatCode.slice(1), 10) || 1;
        const seatRes = await query(
          "SELECT id FROM seats WHERE studio_id = $1 AND row_label = $2 AND seat_number = $3",
          [studioId, rowLabel, seatNumber]
        );
        if (seatRes.rows.length > 0) {
          resolvedSeatIds.push(seatRes.rows[0].id);
        }
      }
    }

    if (resolvedSeatIds.length > 0) {
      const bookedCheck = await query(
        `SELECT bs.seat_id
         FROM booking_seats bs
         JOIN bookings b ON bs.booking_id = b.id
         WHERE bs.schedule_id = $1
           AND bs.seat_id = ANY($2::int[])
           AND b.status NOT IN ('CANCELLED', 'EXPIRED')`,
        [scheduleId, resolvedSeatIds]
      );
      if (bookedCheck.rows.length > 0) {
        return NextResponse.json(
          { success: false, error: "Maaf, salah satu kursi baru saja dipesan oleh penonton lain." },
          { status: 409 }
        );
      }

      if (sessionId) {
        const lockCheck = await query(
          `SELECT seat_id
           FROM seat_locks
           WHERE schedule_id = $1
             AND seat_id = ANY($2::int[])
             AND session_id <> $3
             AND expires_at > NOW()`,
          [scheduleId, resolvedSeatIds, sessionId]
        ).catch(() => ({ rows: [] }));
        if (lockCheck.rows.length > 0) {
          return NextResponse.json(
            { success: false, error: "Kursi sedang dikunci oleh penonton lain." },
            { status: 409 }
          );
        }
      }
    }

    // 4. Generate booking code (CP = Cinépolos)
    const randomCode = "CP-" + Math.floor(100000 + Math.random() * 900000);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    // 5. Insert into bookings (PAID)
    const bookingRes = await query(
      `INSERT INTO bookings (booking_code, user_id, schedule_id, total_amount, status, expires_at)
       VALUES ($1, $2, $3, $4, 'PAID', $5)
       RETURNING id, booking_code, user_id, schedule_id, total_amount, status, created_at`,
      [randomCode, userId, scheduleId, totalPrice || 45000, expiresAt]
    );

    const bookingId = bookingRes.rows[0].id;
    const seatCount = resolvedSeatIds.length || seats.length || 1;
    const pricePerSeat = (totalPrice || 45000) / seatCount;

    // 6. Insert each seat into booking_seats
    for (let i = 0; i < seatCount; i++) {
      const seatId = resolvedSeatIds[i] || 1;
      const seatLabel = seats[i] || `S${seatId}`;
      const qrToken = `QR-${randomCode}-${seatLabel}-${Date.now()}`;

      await query(
        `INSERT INTO booking_seats (booking_id, schedule_id, seat_id, final_price, seat_status, qr_token)
         VALUES ($1, $2, $3, $4, 'BOOKED', $5)
         ON CONFLICT DO NOTHING`,
        [bookingId, scheduleId, seatId, pricePerSeat, qrToken]
      );
    }

    // Release session locks after booking confirmed
    if (sessionId) {
      await query("DELETE FROM seat_locks WHERE schedule_id = $1 AND session_id = $2", [
        scheduleId,
        sessionId,
      ]).catch(() => { });
    }

    // 7. Insert into payments
    await query(
      `INSERT INTO payments (booking_id, payer_name, payment_method, amount_paid, payment_status, paid_at)
       VALUES ($1, $2, 'M_TIXX_WALLET', $3, 'PAID', CURRENT_TIMESTAMP)`,
      [bookingId, name, totalPrice || 45000]
    );

    // 8. Insert into audit_logs
    await query(
      `INSERT INTO audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('bookings', $1, 'INSERT', '{}'::jsonb, $2::jsonb, $3)`,
      [
        bookingId,
        JSON.stringify({ booking_code: randomCode, seats, total: totalPrice, customerName: name }),
        name,
      ]
    );

    return NextResponse.json({
      success: true,
      message: "Tiket dan transaksi pembayaran berhasil disimpan di database!",
      booking: bookingRes.rows[0],
    });
  } catch (error) {
    console.error("Booking API error:", error.message);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
