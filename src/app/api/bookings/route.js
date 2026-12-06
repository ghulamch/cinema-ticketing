import { NextResponse } from "next/server";
import { randomInt, randomUUID } from "crypto";
import { getPool, query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { computeEffectiveTicketPrice, computeSeatTierPrice, getPricingSettings } from "@/lib/pricing-db";
import { computePromoDiscount, isPromoExpired } from "@/lib/promo-utils";
import { ensurePaymentMethodsTable } from "@/lib/payment-methods-db";
import { createPaybridgeTransaction, getPaybridgeConfig } from "@/lib/paybridge";
import { requireAuth } from "@/lib/session";
import { BRAND } from "@/lib/brand";

const MAX_SEATS_PER_BOOKING = 8;

export async function GET(request) {
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;

    await ensurePaymentMethodsTable();

    const [res, pricingSettings] = await Promise.all([
      query(
        `SELECT
           b.id,
           b.booking_code,
           b.total_amount,
           b.status,
           b.expires_at,
           b.created_at,
           m.title AS movie_title,
           m.poster_src,
           st.name AS studio_name,
           c.name AS cinema_name,
           s.start_time AS show_time,
           s.show_date,
           COALESCE(m.base_price, s.base_price, 35000) AS ticket_price,
           COALESCE(st.weekday_price, 35000) AS weekday_price,
           COALESCE(st.weekday_surcharge, 0) AS weekday_surcharge,
           COALESCE(st.weekend_surcharge, 10000) AS weekend_surcharge,
           COALESCE(st.holiday_surcharge, 10000) AS holiday_surcharge,
           p.payment_method,
           p.payment_status,
           p.gateway_reference,
           p.merchant_order_id,
           p.payment_type,
           p.va_number,
           p.bank_code,
           p.checkout_url,
           p.qr_string,
           p.qr_code_url,
           p.qr_data_uri,
           COALESCE(p.expired_at, b.expires_at) AS payment_expired_at,
           COALESCE(p.channel_fee, 0)::int AS channel_fee,
           COUNT(bs.id)::int AS seat_count,
           COALESCE(SUM(bs.final_price), 0)::int AS ticket_subtotal,
           COALESCE(
             JSON_AGG(
               JSON_BUILD_OBJECT(
                 'code', se.row_label || se.seat_number::text,
                 'tier', COALESCE(se.seat_tier, 'STANDARD'),
                 'price', bs.final_price
               )
               ORDER BY se.row_label, se.seat_number
             ) FILTER (WHERE bs.id IS NOT NULL),
             '[]'::json
           ) AS seats_detail,
           STRING_AGG(se.row_label || se.seat_number::text, ', ' ORDER BY se.row_label, se.seat_number) AS seats_list
         FROM bookings b
         LEFT JOIN schedules s ON b.schedule_id = s.id
         LEFT JOIN movies m ON s.movie_id = m.id
         LEFT JOIN studios st ON s.studio_id = st.id
         LEFT JOIN cinemas c ON st.cinema_id = c.id
         LEFT JOIN payments p ON p.booking_id = b.id
         LEFT JOIN booking_seats bs ON bs.booking_id = b.id
         LEFT JOIN seats se ON bs.seat_id = se.id
         WHERE b.user_id = $1
         GROUP BY b.id, m.title, m.poster_src, m.base_price, st.name, c.name, s.start_time, s.show_date, s.base_price, st.weekday_price, st.weekday_surcharge, st.weekend_surcharge, st.holiday_surcharge, p.payment_method, p.payment_status, p.gateway_reference, p.merchant_order_id, p.payment_type, p.va_number, p.bank_code, p.checkout_url, p.qr_string, p.qr_code_url, p.qr_data_uri, p.expired_at, p.channel_fee
         ORDER BY b.created_at DESC
         LIMIT 50`,
        [auth.user.id]
      ),
      getPricingSettings(),
    ]);

    const enrichedBookings = res.rows.map((b) => {
      const effective = computeEffectiveTicketPrice({
        basePrice: b.ticket_price,
        studioWeekdayPrice: b.weekday_price,
        studioWeekdaySurcharge: b.weekday_surcharge,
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
  const pool = getPool();
  if (!pool) {
    return NextResponse.json({ success: false, error: "Database connection pool is not configured." }, { status: 500 });
  }

  let client;
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;
    const userId = auth.user.id;
    const customerDisplayName = auth.user.name || `Penonton ${BRAND.brandName}`;

    const body = await request.json();
    const {
      movieTitle,
      scheduleId: reqScheduleId,
      expectedSeatCount,
      seatIds: reqSeatIds,
      sessionId,
      seats = [],
      paymentMethod,
      paymentMethodId,
      paymentMethodCode,
      promoId,
      promoTitle,
    } = body;

    if (!movieTitle || (!seats.length && (!Array.isArray(reqSeatIds) || reqSeatIds.length === 0))) {
      return NextResponse.json(
        { success: false, error: "Data pemesanan tidak lengkap." },
        { status: 400 }
      );
    }

    const requestedCount = Array.isArray(reqSeatIds) && reqSeatIds.length > 0 ? reqSeatIds.length : seats.length;
    const expectedCount = Number(expectedSeatCount);
    if (Number.isInteger(expectedCount) && expectedCount > 0 && requestedCount !== expectedCount) {
      return NextResponse.json(
        { success: false, error: `Jumlah kursi yang dipilih (${requestedCount}) harus sesuai dengan jumlah tiket (${expectedCount}).` },
        { status: 400 }
      );
    }
    if (requestedCount > MAX_SEATS_PER_BOOKING) {
      return NextResponse.json(
        { success: false, error: `Maksimal ${MAX_SEATS_PER_BOOKING} kursi per transaksi.` },
        { status: 400 }
      );
    }

    try {
      await initDatabase();
    } catch {
      // Continue
    }
    await ensurePaymentMethodsTable();

    client = await pool.connect();
    await client.query("BEGIN");

    // 1. Lock & validate schedule + studio pricing
    const schedRes = reqScheduleId
      ? await client.query(
          `SELECT s.id, s.movie_id, s.studio_id, s.base_price, s.show_date, s.status,
                  ((s.show_date + s.start_time) AT TIME ZONE 'Asia/Jakarta') <= NOW() AS has_started,
                  COALESCE(m.base_price, s.base_price, 35000) AS movie_base_price,
                  COALESCE(st.weekday_price, 35000) AS weekday_price,
                  COALESCE(st.weekday_surcharge, 0) AS weekday_surcharge,
                  COALESCE(st.weekend_surcharge, 10000) AS weekend_surcharge,
                  COALESCE(st.holiday_surcharge, 10000) AS holiday_surcharge,
                  COALESCE(st.vip_surcharge, 15000) AS vip_surcharge,
                  COALESCE(st.sweetbox_surcharge, 20000) AS sweetbox_surcharge
           FROM schedules s
           JOIN movies m ON s.movie_id = m.id
           JOIN studios st ON s.studio_id = st.id
           WHERE s.id = $1
           FOR UPDATE OF s`,
          [Number(reqScheduleId)]
        )
      : await client.query(
          `SELECT s.id, s.movie_id, s.studio_id, s.base_price, s.show_date, s.status,
                  ((s.show_date + s.start_time) AT TIME ZONE 'Asia/Jakarta') <= NOW() AS has_started,
                  COALESCE(m.base_price, s.base_price, 35000) AS movie_base_price,
                  COALESCE(st.weekday_price, 35000) AS weekday_price,
                  COALESCE(st.weekday_surcharge, 0) AS weekday_surcharge,
                  COALESCE(st.weekend_surcharge, 10000) AS weekend_surcharge,
                  COALESCE(st.holiday_surcharge, 10000) AS holiday_surcharge,
                  COALESCE(st.vip_surcharge, 15000) AS vip_surcharge,
                  COALESCE(st.sweetbox_surcharge, 20000) AS sweetbox_surcharge
           FROM schedules s
           JOIN studios st ON s.studio_id = st.id
           JOIN movies m ON s.movie_id = m.id
           WHERE s.status = 'OPEN' AND LOWER(m.title) = LOWER($1)
           ORDER BY s.show_date ASC, s.start_time ASC
           LIMIT 1
           FOR UPDATE OF s`,
          [String(movieTitle).trim()]
        );

    if (schedRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, error: "Jadwal tayang tidak ditemukan." },
        { status: 404 }
      );
    }

    const schedule = schedRes.rows[0];
    if (schedule.status !== "OPEN") {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, error: "Jadwal tayang ini sudah ditutup." },
        { status: 400 }
      );
    }

    const isStaffUser = ["ADMIN", "PETUGAS_OUTLET", "PETUGAS_BIOSKOP", "OFFICER"].includes(auth.user.role);
    if (schedule.has_started && !isStaffUser) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, error: "Jadwal tayang ini sudah dimulai dan tidak dapat dipesan online." },
        { status: 400 }
      );
    }

    const scheduleId = schedule.id;
    const studioId = schedule.studio_id;

    // 2. Resolve & verify seats belong strictly to schedule.studio_id
    const resolvedSeats = [];
    if (Array.isArray(reqSeatIds) && reqSeatIds.length > 0) {
      const cleanIds = [...new Set(reqSeatIds.map(Number).filter((n) => Number.isInteger(n) && n > 0))];
      if (cleanIds.length === 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { success: false, error: "ID kursi tidak valid." },
          { status: 400 }
        );
      }
      const seatRows = await client.query(
        `SELECT id, row_label, seat_number, seat_tier, price_multiplier
         FROM seats
         WHERE studio_id = $1 AND id = ANY($2::int[])`,
        [studioId, cleanIds]
      );
      if (seatRows.rows.length !== cleanIds.length) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { success: false, error: "Salah satu kursi tidak valid untuk studio ini." },
          { status: 400 }
        );
      }
      resolvedSeats.push(...seatRows.rows);
    } else {
      for (const seatCode of seats) {
        const cleanCode = String(seatCode || "").trim().toUpperCase();
        const rowLabel = cleanCode.charAt(0);
        const seatNumber = parseInt(cleanCode.slice(1), 10);
        if (!rowLabel || !Number.isInteger(seatNumber)) {
          await client.query("ROLLBACK");
          return NextResponse.json({ success: false, error: "Format kode kursi tidak valid." }, { status: 400 });
        }
        const seatRes = await client.query(
          "SELECT id, row_label, seat_number, seat_tier, price_multiplier FROM seats WHERE studio_id = $1 AND row_label = $2 AND seat_number = $3",
          [studioId, rowLabel, seatNumber]
        );
        if (seatRes.rows.length === 0) {
          await client.query("ROLLBACK");
          return NextResponse.json({ success: false, error: `Kursi ${cleanCode} tidak ditemukan di studio ini.` }, { status: 400 });
        }
        resolvedSeats.push(seatRes.rows[0]);
      }
    }

    const resolvedSeatIds = resolvedSeats.map((s) => s.id);

    // 3. Prevent double booking & enforce seat_locks strictly
    const bookedCheck = await client.query(
      `SELECT bs.seat_id
       FROM booking_seats bs
       JOIN bookings b ON bs.booking_id = b.id
       WHERE bs.schedule_id = $1
         AND bs.seat_id = ANY($2::int[])
         AND b.status NOT IN ('CANCELLED', 'EXPIRED', 'FAILED')`,
      [scheduleId, resolvedSeatIds]
    );
    if (bookedCheck.rows.length > 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, error: "Maaf, salah satu kursi baru saja dipesan oleh penonton lain." },
        { status: 409 }
      );
    }

    const lockCheck = await client.query(
      `SELECT seat_id
       FROM seat_locks
       WHERE schedule_id = $1
         AND seat_id = ANY($2::int[])
         AND expires_at > NOW()
         AND ($3::text IS NULL OR session_id <> $3)`,
      [scheduleId, resolvedSeatIds, sessionId ? String(sessionId) : null]
    );
    if (lockCheck.rows.length > 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, error: "Kursi sedang dikunci oleh penonton lain." },
        { status: 409 }
      );
    }

    // 4. Compute server-side authoritative price (never trust client totalPrice)
    const pricingSettings = await getPricingSettings();
    const effective = computeEffectiveTicketPrice({
      basePrice: schedule.movie_base_price,
      studioWeekdayPrice: schedule.weekday_price,
      studioWeekdaySurcharge: schedule.weekday_surcharge,
      weekendSurcharge: schedule.weekend_surcharge,
      holidaySurcharge: schedule.holiday_surcharge,
      showDate: schedule.show_date,
      holidayDates: pricingSettings.holidayDates,
      weekendDays: pricingSettings.weekendDays,
    });

    const seatPrices = resolvedSeats.map((s) => ({
      ...s,
      finalPrice: computeSeatTierPrice({
        baseTicketPrice: effective.price,
        seatTier: s.seat_tier,
        vipSurcharge: schedule.vip_surcharge,
        sweetboxSurcharge: schedule.sweetbox_surcharge,
      }),
    }));
    const ticketSubtotal = seatPrices.reduce((sum, s) => sum + s.finalPrice, 0);

    // Validate payment method against active payment_methods (staff POS may also use Tunai/Cash)
    let verifiedPaymentMethod = "QRIS";
    let paymentChannelCode = "QRIS";
    let channelFee = 0;
    const isCashPayment =
      isStaffUser && paymentMethod && ["tunai", "cash"].includes(String(paymentMethod).trim().toLowerCase());

    if (isCashPayment) {
      verifiedPaymentMethod = "Tunai";
      paymentChannelCode = "CASH";
    } else if (paymentMethodId || paymentMethodCode || (paymentMethod && String(paymentMethod).trim())) {
      const cleanPmId = Number(paymentMethodId);
      const pmLookup = Number.isInteger(cleanPmId) && cleanPmId > 0
        ? await client.query(
            "SELECT id, code, name, COALESCE(fee, 0)::int AS fee FROM payment_methods WHERE id = $1 AND is_active = true LIMIT 1",
            [cleanPmId]
          )
        : await client.query(
            `SELECT id, code, name, COALESCE(fee, 0)::int AS fee
             FROM payment_methods
             WHERE is_active = true
               AND (LOWER(COALESCE(code, '')) = LOWER($1) OR LOWER(name) = LOWER($2))
             LIMIT 1`,
            [String(paymentMethodCode || paymentMethod || "").trim(), String(paymentMethod || "").trim()]
          );

      if (pmLookup.rows.length > 0) {
        verifiedPaymentMethod = pmLookup.rows[0].name;
        paymentChannelCode = pmLookup.rows[0].code || pmLookup.rows[0].name;
        channelFee = Math.max(0, Number(pmLookup.rows[0].fee || 0));
      } else if (paymentMethod && String(paymentMethod).trim()) {
        paymentChannelCode = String(paymentMethodCode || paymentMethod).trim();
      }
    }

    // Validate promo if provided
    let promoDiscount = 0;
    const cleanPromoId = Number(promoId);
    const hasPromoId = Number.isInteger(cleanPromoId) && cleanPromoId > 0;
    const cleanPromoTitle = promoTitle ? String(promoTitle).trim() : "";

    if (hasPromoId || cleanPromoTitle) {
      const promoRes = hasPromoId
        ? await client.query(
            `SELECT title, discount_label, discount_type, discount_value, min_tickets, min_spend, valid_until,
                    target_movie_id, target_movie_ids, target_payment_methods
             FROM promos
             WHERE id = $1 AND is_active = true
             LIMIT 1`,
            [cleanPromoId]
          )
        : await client.query(
            `SELECT title, discount_label, discount_type, discount_value, min_tickets, min_spend, valid_until,
                    target_movie_id, target_movie_ids, target_payment_methods
             FROM promos
             WHERE LOWER(TRIM(title)) = LOWER($1) AND is_active = true
             LIMIT 1`,
            [cleanPromoTitle]
          );
      if (promoRes.rows.length > 0) {
        const promo = promoRes.rows[0];
        const notExpired = !isPromoExpired(promo.valid_until);
        const meetsTickets = seatPrices.length >= Number(promo.min_tickets || 0);
        const meetsSpend = ticketSubtotal >= Number(promo.min_spend || 0);

        let targetMovies = [];
        try {
          targetMovies = JSON.parse(promo.target_movie_ids || "[]").map(Number).filter(Boolean);
        } catch {
          targetMovies = [];
        }
        if (promo.target_movie_id) targetMovies.push(Number(promo.target_movie_id));
        const movieMatch = targetMovies.length === 0 || targetMovies.includes(Number(schedule.movie_id));

        let targetPms = [];
        try {
          targetPms = JSON.parse(promo.target_payment_methods || "[]").map((x) => String(x).toLowerCase());
        } catch {
          targetPms = [];
        }
        const pmMatch = targetPms.length === 0 || targetPms.includes(verifiedPaymentMethod.toLowerCase());

        if (notExpired && meetsTickets && meetsSpend && movieMatch && pmMatch) {
          promoDiscount = computePromoDiscount({
            promo,
            ticketSubtotal,
            seatUnitPrices: seatPrices.map((s) => s.finalPrice),
          });
        }
      }
    }

    const serviceFeeTotal = seatPrices.length * (Number(pricingSettings.serviceFeePerTicket) || 0);
    const serverTotalAmount = Math.max(0, ticketSubtotal - promoDiscount + serviceFeeTotal + channelFee);

    // 5. Generate cryptographically random booking code & optionally initiate PayBridge transaction
    const randomCode = "CP-" + randomInt(100000, 1000000);
    let expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    let initialBookingStatus = "PAID";
    let gatewayData = null;

    const gwConfig = await getPaybridgeConfig();
    if (!isCashPayment && gwConfig.isConfigured) {
      let callbackUrl = process.env.PAYBRIDGE_CALLBACK_URL || "";
      if (!callbackUrl) {
        const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
        if (origin && /^https?:\/\//i.test(origin)) {
          callbackUrl = `${origin.replace(/\/+$/, "")}/api/payments/webhook`;
        }
      }
      const seatSummary = seatPrices.map((s) => `${s.row_label}${s.seat_number}`).join(", ");
      const gwRes = await createPaybridgeTransaction({
        orderId: randomCode,
        amount: Math.max(1000, serverTotalAmount),
        paymentMethod: paymentChannelCode,
        callbackUrl,
        customerName: customerDisplayName,
        customerEmail: auth.user.email || undefined,
        description: `Tiket ${movieTitle} (${seatSummary})`,
        config: gwConfig,
      });

      gatewayData = gwRes?.data || null;
      if (!gatewayData?.reference) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { success: false, error: "Gagal membuat transaksi di Payment Gateway PayBridge." },
          { status: 502 }
        );
      }
      initialBookingStatus = String(gatewayData.status || "PENDING").toUpperCase();
      if (gatewayData.expired_at) {
        const parsedExp = new Date(gatewayData.expired_at);
        if (!Number.isNaN(parsedExp.getTime())) expiresAt = parsedExp;
      }
    }

    const bookingRes = await client.query(
      `INSERT INTO bookings (booking_code, user_id, schedule_id, total_amount, status, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, booking_code, user_id, schedule_id, total_amount, status, expires_at, created_at`,
      [randomCode, userId, scheduleId, serverTotalAmount, initialBookingStatus, expiresAt]
    );

    const bookingId = bookingRes.rows[0].id;

    // 6. Insert each seat into booking_seats
    for (const s of seatPrices) {
      const seatLabel = `${s.row_label}${s.seat_number}`;
      const qrToken = `QR-${randomCode}-${seatLabel}-${randomUUID().slice(0, 8)}`;

      await client.query(
        `INSERT INTO booking_seats (booking_id, schedule_id, seat_id, final_price, seat_status, qr_token)
         VALUES ($1, $2, $3, $4, 'BOOKED', $5)`,
        [bookingId, scheduleId, s.id, s.finalPrice, qrToken]
      );
    }

    // Release session locks after booking confirmed
    if (sessionId) {
      await client.query("DELETE FROM seat_locks WHERE schedule_id = $1 AND session_id = $2", [
        scheduleId,
        String(sessionId),
      ]);
    }

    // 7. Insert into payments using verified method, gateway data & server-computed amount
    const paidAt = initialBookingStatus === "PAID" ? new Date() : null;
    await client.query(
      `INSERT INTO payments (
         booking_id, payer_name, payment_method, amount_paid, payment_status, paid_at,
         gateway_reference, merchant_order_id, payment_type, va_number, bank_code,
         checkout_url, qr_string, qr_code_url, qr_data_uri, expired_at, channel_fee
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)`,
      [
        bookingId,
        customerDisplayName,
        verifiedPaymentMethod,
        serverTotalAmount,
        initialBookingStatus,
        paidAt,
        gatewayData?.reference || null,
        gatewayData?.merchant_order_id || null,
        gatewayData?.payment_type || null,
        gatewayData?.va_number || null,
        gatewayData?.bank_code || null,
        gatewayData?.checkout_url || null,
        gatewayData?.qr_string || null,
        gatewayData?.qr_code_url || null,
        gatewayData?.qr_data_uri || null,
        expiresAt,
        channelFee,
      ]
    );

    // 8. Insert into audit_logs
    await client.query(
      `INSERT INTO audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('bookings', $1, 'INSERT', '{}'::jsonb, $2::jsonb, $3)`,
      [
        bookingId,
        JSON.stringify({
          booking_code: randomCode,
          seats: seatPrices.map((s) => `${s.row_label}${s.seat_number}`),
          total: serverTotalAmount,
          status: initialBookingStatus,
          gateway_reference: gatewayData?.reference || null,
          customerName: customerDisplayName,
        }),
        customerDisplayName,
      ]
    );

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message:
        initialBookingStatus === "PAID"
          ? "Tiket dan transaksi pembayaran berhasil disimpan di database!"
          : "Pesanan dibuat! Silakan selesaikan pembayaran melalui PayBridge.",
      booking: bookingRes.rows[0],
      payment: gatewayData
        ? {
            reference: gatewayData.reference,
            merchant_order_id: gatewayData.merchant_order_id,
            payment_type: gatewayData.payment_type || null,
            va_number: gatewayData.va_number || null,
            bank_code: gatewayData.bank_code || null,
            checkout_url: gatewayData.checkout_url,
            qr_string: gatewayData.qr_string,
            qr_code_url: gatewayData.qr_code_url,
            qr_data_uri: gatewayData.qr_data_uri,
            expired_at: expiresAt.toISOString(),
            status: initialBookingStatus,
          }
        : null,
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }
    console.error("Booking API error:", error.message);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  } finally {
    if (client) client.release();
  }
}
