import { NextResponse } from "next/server";
import { randomInt, randomUUID } from "crypto";
import { getPool, query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import {
  computeEffectiveTicketPrice,
  computeDeskTierPrice,
  getPricingSettings,
} from "@/lib/pricing-db";
import { computePromoDiscount, isPromoExpired } from "@/lib/promo-utils";
import { ensurePaymentMethodsTable } from "@/lib/payment-methods-db";
import {
  createPaybridgeTransaction,
  getPaybridgeConfig,
} from "@/lib/paybridge";
import { requireAuth } from "@/lib/session";
import { BRAND } from "@/lib/brand";
import { sendBookingInvoiceEmail } from "@/lib/invoice-mailer";
import { ensurePointsSchema, calculatePointsEarned } from "@/lib/points";

const MAX_DESKS_PER_BOOKING = 8;

export async function GET(request) {
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;

    await ensurePaymentMethodsTable();
    await ensurePointsSchema();

    const [res, pricingSettings] = await Promise.all([
      query(
        `SELECT
           b.id,
           b.booking_code,
           b.booking_scope,
           b.total_amount,
           COALESCE(b.points_used, 0)::int AS points_used,
           COALESCE(b.points_earned, 0)::int AS points_earned,
           b.status,
           b.expires_at,
           b.created_at,
           COALESCE(b.duration_hours, 1)::int AS duration_hours,
           COALESCE(sp.title, 'Coworking Hourly Booking') AS space_title,
           COALESCE(sp.title, 'Coworking Hourly Booking') AS movie_title,
           sp.image_src AS poster_src,
           sp.booking_mode,
           COALESCE(NULLIF(STRING_AGG(DISTINCT dr.name, ', '), ''), rm.name, fl.name, 'Lantai 1') AS room_name,
           COALESCE(NULLIF(STRING_AGG(DISTINCT dr.name, ', '), ''), rm.name, fl.name, 'Lantai 1') AS studio_name,
           COALESCE(v.name, fv.name, 'TitikFokus Hub') AS venue_name,
           COALESCE(v.name, fv.name, 'TitikFokus Hub') AS cinema_name,
           COALESCE(TO_CHAR(b.start_time, 'HH24:MI'), TO_CHAR(ts.start_time, 'HH24:MI')) AS show_time,
           COALESCE(TO_CHAR(b.end_time, 'HH24:MI'), TO_CHAR(ts.end_time, 'HH24:MI')) AS end_time,
           COALESCE(TO_CHAR(b.booking_date, 'YYYY-MM-DD'), TO_CHAR(ts.slot_date, 'YYYY-MM-DD')) AS show_date,
           COALESCE(sp.base_price, ts.base_price, 35000) AS ticket_price,
           COALESCE(rm.weekday_price, 35000) AS weekday_price,
           COALESCE(rm.weekday_surcharge, 0) AS weekday_surcharge,
           COALESCE(rm.weekend_surcharge, 10000) AS weekend_surcharge,
           COALESCE(rm.holiday_surcharge, 10000) AS holiday_surcharge,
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
           COUNT(bd.id)::int AS seat_count,
           COUNT(bd.id)::int AS desk_count,
           COALESCE(SUM(bd.final_price), 0)::int AS ticket_subtotal,
           COALESCE(
             JSON_AGG(
               JSON_BUILD_OBJECT(
                 'code', COALESCE(dk.desk_number, dk.row_label || dk.seat_number::text),
                 'floor', COALESCE(dr.name, rm.name, fl.name, 'Lantai 1'),
                 'tier', COALESCE(dk.desk_tier, 'STANDARD'),
                 'price', bd.final_price
               )
               ORDER BY dr.id, dk.row_label, dk.seat_number
             ) FILTER (WHERE bd.id IS NOT NULL),
             '[]'::json
           ) AS seats_detail,
           COALESCE(
             JSON_AGG(
               JSON_BUILD_OBJECT(
                 'code', COALESCE(dk.desk_number, dk.row_label || dk.seat_number::text),
                 'floor', COALESCE(dr.name, rm.name, fl.name, 'Lantai 1'),
                 'tier', COALESCE(dk.desk_tier, 'STANDARD'),
                 'price', bd.final_price
               )
               ORDER BY dr.id, dk.row_label, dk.seat_number
             ) FILTER (WHERE bd.id IS NOT NULL),
             '[]'::json
           ) AS desks_detail,
           STRING_AGG(COALESCE(dk.desk_number, dk.row_label || dk.seat_number::text) || COALESCE(' (' || dr.name || ')', ''), ', ' ORDER BY dr.id, dk.row_label, dk.seat_number) AS seats_list,
           STRING_AGG(COALESCE(dk.desk_number, dk.row_label || dk.seat_number::text) || COALESCE(' (' || dr.name || ')', ''), ', ' ORDER BY dr.id, dk.row_label, dk.seat_number) AS desks_list
         FROM public.bookings b
         LEFT JOIN public.time_slots ts ON b.slot_id = ts.id
         LEFT JOIN public.spaces sp ON ts.space_id = sp.id
         LEFT JOIN public.rooms rm ON ts.room_id = rm.id
         LEFT JOIN public.venues v ON rm.venue_id = v.id
         LEFT JOIN public.rooms fl ON b.floor_id = fl.id
         LEFT JOIN public.venues fv ON fl.venue_id = fv.id
         LEFT JOIN public.payments p ON p.booking_id = b.id
         LEFT JOIN public.booking_desks bd ON bd.booking_id = b.id
         LEFT JOIN public.desks dk ON bd.desk_id = dk.id
         LEFT JOIN public.rooms dr ON dk.room_id = dr.id
         WHERE b.user_id = $1
         GROUP BY b.id, sp.title, sp.image_src, sp.base_price, sp.booking_mode, rm.name, fl.name, v.name, fv.name, ts.start_time, ts.end_time, ts.slot_date, ts.base_price, rm.weekday_price, rm.weekday_surcharge, rm.weekend_surcharge, rm.holiday_surcharge, p.payment_method, p.payment_status, p.gateway_reference, p.merchant_order_id, p.payment_type, p.va_number, p.bank_code, p.checkout_url, p.qr_string, p.qr_code_url, p.qr_data_uri, p.expired_at, p.channel_fee
         ORDER BY b.created_at DESC
         LIMIT 50`,
        [auth.user.id],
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
    return NextResponse.json(
      { success: false, error: error.message, bookings: [] },
      { status: 500 },
    );
  }
}

export async function POST(request) {
  const pool = getPool();
  if (!pool) {
    return NextResponse.json(
      { success: false, error: "Database connection pool is not configured." },
      { status: 500 },
    );
  }

  let client;
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;
    const userId = auth.user.id;
    const customerDisplayName = auth.user.name || `Member ${BRAND.brandName}`;
    const isStaffUser = ["ADMIN", "OFFICER", "KASIR"].includes(
      String(auth.user.role || "").toUpperCase(),
    );

    const body = await request.json();
    const isWalkInPos = Boolean(body.isWalkIn) || isStaffUser;

    // Direct Hourly Floor Booking flow
    if (body.bookingDate && body.startHour && body.endHour && body.floorId) {
      const bookingDate = String(body.bookingDate).slice(0, 10);
      const startHour = String(body.startHour).slice(0, 5);
      const endHour = String(body.endHour).slice(0, 5);
      const floorId = Number(body.floorId);
      const numericDeskIds = [
        ...new Set(
          (body.deskIds || [])
            .map(Number)
            .filter((n) => Number.isInteger(n) && n > 0),
        ),
      ];

      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(bookingDate) ||
        !/^\d{2}:\d{2}$/.test(startHour) ||
        !/^\d{2}:\d{2}$/.test(endHour) ||
        startHour >= endHour
      ) {
        return NextResponse.json(
          { success: false, error: "Tanggal dan rentang jam tidak valid." },
          { status: 400 },
        );
      }
      const requestedStartDt = new Date(`${bookingDate}T${startHour}:00+07:00`);
      if (
        !Number.isNaN(requestedStartDt.getTime()) &&
        requestedStartDt.getTime() <= Date.now()
      ) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Jam booking yang dipilih sudah lewat. Silakan pilih jam atau tanggal berikutnya.",
          },
          { status: 400 },
        );
      }
      if (!floorId || numericDeskIds.length === 0) {
        return NextResponse.json(
          {
            success: false,
            error: "Pilih minimal 1 meja/kursi pada denah lantai.",
          },
          { status: 400 },
        );
      }
      if (numericDeskIds.length > MAX_DESKS_PER_BOOKING) {
        return NextResponse.json(
          {
            success: false,
            error: `Maksimal ${MAX_DESKS_PER_BOOKING} meja/kursi per transaksi.`,
          },
          { status: 400 },
        );
      }

      const startH = Number(startHour.split(":")[0]);
      const endH = Number(endHour.split(":")[0]);
      const durationHours = Math.max(1, endH - startH);

      try {
        await initDatabase();
      } catch {}
      await ensurePaymentMethodsTable();
      await ensurePointsSchema();

      client = await pool.connect();
      await client.query("BEGIN");

      const floorRes = await client.query(
        `SELECT id, name FROM public.rooms WHERE id = $1`,
        [floorId],
      );
      if (floorRes.rows.length === 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { success: false, error: "Lantai tidak ditemukan." },
          { status: 404 },
        );
      }
      const floorName = floorRes.rows[0].name;

      const desksRes = await client.query(
        `SELECT d.id, d.room_id, rm.name AS floor_name, d.desk_number, d.row_label, d.seat_number,
                COALESCE(d.space_category, 'INDIVIDUAL_DESK') AS space_category,
                COALESCE(d.hourly_price, 25000)::int AS hourly_price
         FROM public.desks d
         LEFT JOIN public.rooms rm ON rm.id = d.room_id
         WHERE d.id = ANY($1::int[]) AND COALESCE(d.is_active, TRUE) = TRUE
         FOR UPDATE OF d`,
        [numericDeskIds],
      );
      const primaryFloorId = desksRes.rows[0]?.room_id || floorId;
      const floorNames =
        [
          ...new Set(desksRes.rows.map((d) => d.floor_name).filter(Boolean)),
        ].join(", ") || floorName;

      if (desksRes.rows.length !== numericDeskIds.length) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            success: false,
            error: "Sebagian meja/kursi tidak ditemukan atau nonaktif.",
          },
          { status: 400 },
        );
      }

      const NON_BOOKABLE = new Set([
        "TOILET",
        "STAIRS",
        "ELEVATOR",
        "ENTRANCE",
        "PANTRY",
        "MUSHOLLA",
        "PRINTER",
      ]);
      if (
        desksRes.rows.some((d) =>
          NON_BOOKABLE.has(String(d.space_category || "").toUpperCase()),
        )
      ) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            success: false,
            error:
              "Fasilitas non-booking (toilet/tangga/dll) tidak dapat dipesan.",
          },
          { status: 400 },
        );
      }

      const overlapRes = await client.query(
        `SELECT bd.desk_id
         FROM public.booking_desks bd
         JOIN public.bookings b ON b.id = bd.booking_id
         LEFT JOIN public.time_slots ts ON ts.id = bd.slot_id
         WHERE bd.desk_id = ANY($1::int[])
           AND b.status NOT IN ('CANCELLED', 'EXPIRED', 'FAILED')
           AND (b.status = 'PAID' OR b.expires_at > NOW())
           AND COALESCE(bd.booking_date, b.booking_date, ts.slot_date) = $2::date
           AND COALESCE(bd.start_time, b.start_time, ts.start_time) < $4::time
           AND COALESCE(bd.end_time, b.end_time, ts.end_time) > $3::time`,
        [numericDeskIds, bookingDate, `${startHour}:00`, `${endHour}:00`],
      );

      if (overlapRes.rows.length > 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            success: false,
            error:
              "Sebagian meja sudah dipesan pada jam tersebut. Silakan pilih meja lain.",
          },
          { status: 409 },
        );
      }

      let verifiedPaymentMethod = "QRIS";
      let paymentChannelCode = "qris";
      let channelFee = 0;
      let isCashPayment = false;

      if (
        isStaffUser &&
        ["tunai", "cash"].includes(
          String(body.paymentMethod || "")
            .trim()
            .toLowerCase(),
        )
      ) {
        verifiedPaymentMethod = "Tunai";
        paymentChannelCode = "cash";
        channelFee = 0;
        isCashPayment = true;
      } else if (body.paymentMethodId) {
        const pmRes = await client.query(
          `SELECT id, name, code, fee, is_active FROM payment_methods WHERE id = $1 LIMIT 1`,
          [Number(body.paymentMethodId)],
        );
        if (pmRes.rows.length > 0 && pmRes.rows[0].is_active) {
          verifiedPaymentMethod = pmRes.rows[0].name;
          paymentChannelCode = String(
            pmRes.rows[0].code || "qris",
          ).toLowerCase();
          channelFee = Number(pmRes.rows[0].fee) || 0;
          isCashPayment =
            paymentChannelCode === "cash" ||
            verifiedPaymentMethod.toLowerCase().includes("tunai");
        }
      }

      const venuePriceRes = await client.query(
        `SELECT category_prices FROM public.venues ORDER BY id ASC LIMIT 1`,
      );
      const masterCatPrices =
        venuePriceRes.rows[0]?.category_prices &&
        typeof venuePriceRes.rows[0].category_prices === "object"
          ? venuePriceRes.rows[0].category_prices
          : {};

      const deskItems = desksRes.rows.map((d) => {
        const cat = String(d.space_category || "INDIVIDUAL_DESK").toUpperCase();
        const masterUnitPrice =
          masterCatPrices[cat] !== undefined
            ? Number(masterCatPrices[cat])
            : Number(d.hourly_price);
        return {
          ...d,
          hourly_price: masterUnitPrice,
          finalPrice: masterUnitPrice * durationHours,
        };
      });
      const subtotal = deskItems.reduce((acc, d) => acc + d.finalPrice, 0);

      const usePoints = Boolean(body.usePoints);
      const userPtsRes = await client.query(
        `SELECT COALESCE(points_balance, 0)::int AS points_balance FROM public.users WHERE id = $1 FOR UPDATE`,
        [userId],
      );
      let currentPointsBalance = Number(
        userPtsRes.rows[0]?.points_balance || 0,
      );
      let pointsUsed = 0;
      let isFullPoints = false;

      if (!isWalkInPos && usePoints && currentPointsBalance > 0) {
        if (currentPointsBalance >= subtotal) {
          pointsUsed = subtotal;
          channelFee = 0;
          isFullPoints = true;
          verifiedPaymentMethod = "Poin TitikFokus";
        } else {
          pointsUsed = Math.min(currentPointsBalance, subtotal + channelFee);
        }
        await client.query(
          `UPDATE public.users SET points_balance = COALESCE(points_balance, 0) - $1 WHERE id = $2`,
          [pointsUsed, userId],
        );
        currentPointsBalance -= pointsUsed;
      }

      const serverTotalAmount = isFullPoints
        ? 0
        : Math.max(0, subtotal + channelFee - pointsUsed);
      const pointsEarned =
        isFullPoints || isWalkInPos
          ? 0
          : calculatePointsEarned(serverTotalAmount);

      const randomCode = "STD-" + randomInt(100000, 1000000);
      let expiresAt = new Date(Date.now() + 15 * 60 * 1000);
      let initialBookingStatus = "PAID";
      let gatewayData = null;

      const gwConfig = await getPaybridgeConfig();
      if (!isFullPoints && !isCashPayment && gwConfig.isConfigured) {
        let callbackUrl = process.env.PAYBRIDGE_CALLBACK_URL || "";
        if (!callbackUrl) {
          const origin =
            process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
          if (origin && /^https?:\/\//i.test(origin)) {
            callbackUrl = `${origin.replace(/\/+$/, "")}/api/payments/webhook`;
          }
        }
        const deskSummary = deskItems
          .map((d) => `${d.desk_number} (${d.floor_name || floorName})`)
          .join(", ");
        const gwRes = await createPaybridgeTransaction({
          orderId: randomCode,
          amount: Math.max(1000, serverTotalAmount),
          paymentMethod: paymentChannelCode,
          callbackUrl,
          customerName: customerDisplayName,
          customerEmail: auth.user.email || undefined,
          description: `Booking ${floorNames} (${deskSummary}) ${startHour}-${endHour}`,
          config: gwConfig,
        });
        gatewayData = gwRes?.data || null;
        if (!gatewayData?.reference) {
          await client.query("ROLLBACK");
          return NextResponse.json(
            {
              success: false,
              error: "Gagal membuat transaksi di Payment Gateway.",
            },
            { status: 502 },
          );
        }
        initialBookingStatus = String(
          gatewayData.status || "PENDING",
        ).toUpperCase();
        if (gatewayData.expired_at) {
          const parsedExp = new Date(gatewayData.expired_at);
          if (!Number.isNaN(parsedExp.getTime())) expiresAt = parsedExp;
        }
      }

      const pointsSettledNow = initialBookingStatus === "PAID";
      if (pointsSettledNow && pointsEarned > 0) {
        await client.query(
          `UPDATE public.users SET points_balance = COALESCE(points_balance, 0) + $1 WHERE id = $2`,
          [pointsEarned, userId],
        );
        currentPointsBalance += pointsEarned;
      }

      const bookingRes = await client.query(
        `INSERT INTO public.bookings
           (booking_code, user_id, slot_id, floor_id, booking_date, start_time, end_time, duration_hours, booking_scope, total_amount, points_used, points_earned, points_settled, status, expires_at)
         VALUES ($1, $2, NULL, $3, $4::date, $5::time, $6::time, $7, 'HOURLY', $8, $9, $10, $11, $12, $13)
         RETURNING id, booking_code, user_id, floor_id, booking_date, start_time, end_time, duration_hours, booking_scope, total_amount, points_used, points_earned, status, expires_at, created_at`,
        [
          randomCode,
          userId,
          primaryFloorId,
          bookingDate,
          `${startHour}:00`,
          `${endHour}:00`,
          durationHours,
          serverTotalAmount,
          pointsUsed,
          pointsEarned,
          pointsSettledNow,
          initialBookingStatus,
          expiresAt,
        ],
      );
      const bookingId = bookingRes.rows[0].id;

      for (const d of deskItems) {
        const qrToken = `QR-${randomCode}-${d.desk_number}-${randomUUID().slice(0, 8)}`;
        await client.query(
          `INSERT INTO public.booking_desks
             (booking_id, slot_id, desk_id, booking_date, start_time, end_time, final_price, desk_status, qr_token)
           VALUES ($1, NULL, $2, $3::date, $4::time, $5::time, $6, 'BOOKED', $7)`,
          [
            bookingId,
            d.id,
            bookingDate,
            `${startHour}:00`,
            `${endHour}:00`,
            d.finalPrice,
            qrToken,
          ],
        );
      }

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
        ],
      );

      await client.query("COMMIT");

      if (initialBookingStatus === "PAID") {
        sendBookingInvoiceEmail(randomCode).catch(() => {});
      }

      return NextResponse.json({
        success: true,
        message:
          initialBookingStatus === "PAID"
            ? "Booking berhasil & invoice telah dikirim ke email Anda!"
            : "Pesanan dibuat! Silakan selesaikan pembayaran.",
        booking: bookingRes.rows[0],
        pointsBalance: currentPointsBalance,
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
    }

    const {
      spaceTitle,
      movieTitle,
      slotId: reqSlotId,
      scheduleId: reqScheduleId,
      expectedCount: reqExpectedCount,
      expectedSeatCount,
      deskIds: reqDeskIds,
      seatIds: reqSeatIds,
      wholeRoom: reqWholeRoom = false,
      sessionId,
      seats = [],
      desks = [],
      paymentMethod,
      paymentMethodId,
      paymentMethodCode,
      promoId,
      promoTitle,
    } = body;

    const effectiveTitle = spaceTitle || movieTitle;
    const effectiveSlotId = reqSlotId || reqScheduleId;
    const effectiveDeskIds =
      Array.isArray(reqDeskIds) && reqDeskIds.length > 0
        ? reqDeskIds
        : reqSeatIds;
    const effectiveDeskCodes =
      Array.isArray(desks) && desks.length > 0 ? desks : seats;
    const isWholeRoom = Boolean(reqWholeRoom);

    if (
      !effectiveTitle ||
      (!isWholeRoom &&
        !effectiveDeskCodes.length &&
        (!Array.isArray(effectiveDeskIds) || effectiveDeskIds.length === 0))
    ) {
      return NextResponse.json(
        { success: false, error: "Data pemesanan ruang tidak lengkap." },
        { status: 400 },
      );
    }

    const requestedCount =
      Array.isArray(effectiveDeskIds) && effectiveDeskIds.length > 0
        ? effectiveDeskIds.length
        : effectiveDeskCodes.length;
    const expectedCount = Number(reqExpectedCount ?? expectedSeatCount);
    if (
      !isWholeRoom &&
      Number.isInteger(expectedCount) &&
      expectedCount > 0 &&
      requestedCount !== expectedCount
    ) {
      return NextResponse.json(
        {
          success: false,
          error: `Jumlah meja yang dipilih (${requestedCount}) harus sesuai dengan jumlah (${expectedCount}).`,
        },
        { status: 400 },
      );
    }
    if (!isWholeRoom && requestedCount > MAX_DESKS_PER_BOOKING) {
      return NextResponse.json(
        {
          success: false,
          error: `Maksimal ${MAX_DESKS_PER_BOOKING} meja per transaksi.`,
        },
        { status: 400 },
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

    // 1. Lock & validate time_slot + room pricing
    const slotRes = effectiveSlotId
      ? await client.query(
          `SELECT ts.id, ts.space_id, ts.room_id, ts.base_price, ts.slot_date, ts.status,
                  ((ts.slot_date::timestamp + ts.start_time) <= (NOW() AT TIME ZONE 'Asia/Jakarta')) AS has_started,
                  sp.booking_mode,
                  COALESCE(sp.whole_room_price, 0)::int AS whole_room_price,
                  COALESCE(sp.base_price, ts.base_price, 35000) AS space_base_price,
                  COALESCE(rm.weekday_price, 35000) AS weekday_price,
                  COALESCE(rm.weekday_surcharge, 0) AS weekday_surcharge,
                  COALESCE(rm.weekend_surcharge, 10000) AS weekend_surcharge,
                  COALESCE(rm.holiday_surcharge, 10000) AS holiday_surcharge,
                  COALESCE(rm.vip_surcharge, 15000) AS vip_surcharge,
                  COALESCE(rm.sweetbox_surcharge, 20000) AS sweetbox_surcharge
           FROM public.time_slots ts
           JOIN public.spaces sp ON ts.space_id = sp.id
           JOIN public.rooms rm ON ts.room_id = rm.id
           WHERE ts.id = $1
           FOR UPDATE OF ts`,
          [Number(effectiveSlotId)],
        )
      : await client.query(
          `SELECT ts.id, ts.space_id, ts.room_id, ts.base_price, ts.slot_date, ts.status,
                  ((ts.slot_date::timestamp + ts.start_time) <= (NOW() AT TIME ZONE 'Asia/Jakarta')) AS has_started,
                  sp.booking_mode,
                  COALESCE(sp.whole_room_price, 0)::int AS whole_room_price,
                  COALESCE(sp.base_price, ts.base_price, 35000) AS space_base_price,
                  COALESCE(rm.weekday_price, 35000) AS weekday_price,
                  COALESCE(rm.weekday_surcharge, 0) AS weekday_surcharge,
                  COALESCE(rm.weekend_surcharge, 10000) AS weekend_surcharge,
                  COALESCE(rm.holiday_surcharge, 10000) AS holiday_surcharge,
                  COALESCE(rm.vip_surcharge, 15000) AS vip_surcharge,
                  COALESCE(rm.sweetbox_surcharge, 20000) AS sweetbox_surcharge
           FROM public.time_slots ts
           JOIN public.rooms rm ON ts.room_id = rm.id
           JOIN public.spaces sp ON ts.space_id = sp.id
           WHERE ts.status = 'OPEN' AND LOWER(sp.title) = LOWER($1)
           ORDER BY ts.slot_date ASC, ts.start_time ASC
           LIMIT 1
           FOR UPDATE OF ts`,
          [String(effectiveTitle).trim()],
        );

    if (slotRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, error: "Sesi waktu tidak ditemukan." },
        { status: 404 },
      );
    }

    const slot = slotRes.rows[0];
    if (slot.status !== "OPEN") {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, error: "Sesi waktu ini sudah ditutup." },
        { status: 400 },
      );
    }

    if (isWholeRoom && slot.booking_mode === "PER_DESK") {
      await client.query("ROLLBACK");
      return NextResponse.json(
        {
          success: false,
          error: "Paket ruang ini hanya mendukung pemesanan per meja.",
        },
        { status: 400 },
      );
    }
    if (!isWholeRoom && slot.booking_mode === "WHOLE_ROOM") {
      await client.query("ROLLBACK");
      return NextResponse.json(
        {
          success: false,
          error: "Paket ruang ini hanya mendukung pemesanan seluruh ruangan.",
        },
        { status: 400 },
      );
    }

    if (slot.has_started && !isStaffUser) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        {
          success: false,
          error: "Sesi waktu ini sudah dimulai dan tidak dapat dipesan online.",
        },
        { status: 400 },
      );
    }

    const slotId = slot.id;
    const roomId = slot.room_id;

    // 2. Resolve & verify desks belong strictly to slot.room_id
    const resolvedDesks = [];
    if (isWholeRoom) {
      const allDesksRes = await client.query(
        `SELECT id, desk_number, row_label, seat_number, desk_tier, price_multiplier
         FROM public.desks
         WHERE room_id = $1
         ORDER BY id ASC`,
        [roomId],
      );
      if (allDesksRes.rows.length === 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            success: false,
            error: "Denah meja untuk ruangan ini belum dikonfigurasi.",
          },
          { status: 400 },
        );
      }
      resolvedDesks.push(...allDesksRes.rows);
    } else if (Array.isArray(effectiveDeskIds) && effectiveDeskIds.length > 0) {
      const cleanIds = [
        ...new Set(
          effectiveDeskIds
            .map(Number)
            .filter((n) => Number.isInteger(n) && n > 0),
        ),
      ];
      if (cleanIds.length === 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { success: false, error: "ID meja tidak valid." },
          { status: 400 },
        );
      }
      const deskRows = await client.query(
        `SELECT id, desk_number, row_label, seat_number, desk_tier, price_multiplier
         FROM public.desks
         WHERE room_id = $1 AND id = ANY($2::int[])`,
        [roomId, cleanIds],
      );
      if (deskRows.rows.length !== cleanIds.length) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            success: false,
            error: "Salah satu meja tidak valid untuk ruangan ini.",
          },
          { status: 400 },
        );
      }
      resolvedDesks.push(...deskRows.rows);
    } else {
      for (const deskCode of effectiveDeskCodes) {
        const cleanCode = String(deskCode || "")
          .trim()
          .toUpperCase();
        const rowLabel = cleanCode.charAt(0);
        const seatNumber = parseInt(cleanCode.slice(1), 10);
        const deskRes = await client.query(
          `SELECT id, desk_number, row_label, seat_number, desk_tier, price_multiplier
           FROM public.desks
           WHERE room_id = $1 AND (UPPER(COALESCE(desk_number, '')) = $2 OR (row_label = $3 AND seat_number = $4))
           LIMIT 1`,
          [
            roomId,
            cleanCode,
            rowLabel,
            Number.isInteger(seatNumber) ? seatNumber : -1,
          ],
        );
        if (deskRes.rows.length === 0) {
          await client.query("ROLLBACK");
          return NextResponse.json(
            {
              success: false,
              error: `Meja ${cleanCode} tidak ditemukan di ruangan ini.`,
            },
            { status: 400 },
          );
        }
        resolvedDesks.push(deskRes.rows[0]);
      }
    }

    const resolvedDeskIds = resolvedDesks.map((d) => d.id);

    // 3. Prevent double booking & enforce desk_locks strictly
    const bookedCheck = await client.query(
      `SELECT bd.desk_id
       FROM public.booking_desks bd
       JOIN public.bookings b ON bd.booking_id = b.id
       WHERE bd.slot_id = $1
         AND bd.desk_id = ANY($2::int[])
         AND b.status NOT IN ('CANCELLED', 'EXPIRED', 'FAILED')`,
      [slotId, resolvedDeskIds],
    );
    if (bookedCheck.rows.length > 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        {
          success: false,
          error: isWholeRoom
            ? "Sebagian meja di ruangan ini sudah dipesan. Silakan pilih meja yang tersedia."
            : "Maaf, salah satu meja baru saja dipesan oleh pengguna lain.",
        },
        { status: 409 },
      );
    }

    const lockCheck = await client.query(
      `SELECT desk_id
       FROM public.desk_locks
       WHERE slot_id = $1
         AND desk_id = ANY($2::int[])
         AND expires_at > NOW()
         AND ($3::text IS NULL OR session_id <> $3)`,
      [slotId, resolvedDeskIds, sessionId ? String(sessionId) : null],
    );
    if (lockCheck.rows.length > 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, error: "Meja sedang dikunci oleh pengguna lain." },
        { status: 409 },
      );
    }

    // 4. Compute server-side authoritative price (never trust client totalPrice)
    const pricingSettings = await getPricingSettings();
    const effective = computeEffectiveTicketPrice({
      basePrice: slot.space_base_price,
      studioWeekdayPrice: slot.weekday_price,
      studioWeekdaySurcharge: slot.weekday_surcharge,
      weekendSurcharge: slot.weekend_surcharge,
      holidaySurcharge: slot.holiday_surcharge,
      showDate: slot.slot_date,
      holidayDates: pricingSettings.holidayDates,
      weekendDays: pricingSettings.weekendDays,
    });

    let deskPrices = [];
    if (isWholeRoom && Number(slot.whole_room_price || 0) > 0) {
      const wholePrice = Number(slot.whole_room_price);
      const perDeskFloor = Math.floor(wholePrice / resolvedDesks.length);
      const remainder = wholePrice - perDeskFloor * resolvedDesks.length;
      deskPrices = resolvedDesks.map((d, idx) => ({
        ...d,
        finalPrice: perDeskFloor + (idx === 0 ? remainder : 0),
      }));
    } else {
      deskPrices = resolvedDesks.map((d) => ({
        ...d,
        finalPrice: computeDeskTierPrice({
          baseTicketPrice: effective.price,
          deskTier: d.desk_tier,
          vipSurcharge: slot.vip_surcharge,
          sweetboxSurcharge: slot.sweetbox_surcharge,
        }),
      }));
    }
    const ticketSubtotal = deskPrices.reduce((sum, d) => sum + d.finalPrice, 0);

    // Validate payment method against active payment_methods (staff POS may also use Tunai/Cash)
    let verifiedPaymentMethod = "QRIS";
    let paymentChannelCode = "QRIS";
    let channelFee = 0;
    const isCashPayment =
      isStaffUser &&
      paymentMethod &&
      ["tunai", "cash"].includes(String(paymentMethod).trim().toLowerCase());

    if (isCashPayment) {
      verifiedPaymentMethod = "Tunai";
      paymentChannelCode = "CASH";
    } else if (
      paymentMethodId ||
      paymentMethodCode ||
      (paymentMethod && String(paymentMethod).trim())
    ) {
      const cleanPmId = Number(paymentMethodId);
      const pmLookup =
        Number.isInteger(cleanPmId) && cleanPmId > 0
          ? await client.query(
              "SELECT id, code, name, COALESCE(fee, 0)::int AS fee FROM payment_methods WHERE id = $1 AND is_active = true LIMIT 1",
              [cleanPmId],
            )
          : await client.query(
              `SELECT id, code, name, COALESCE(fee, 0)::int AS fee
             FROM payment_methods
             WHERE is_active = true
               AND (LOWER(COALESCE(code, '')) = LOWER($1) OR LOWER(name) = LOWER($2))
             LIMIT 1`,
              [
                String(paymentMethodCode || paymentMethod || "").trim(),
                String(paymentMethod || "").trim(),
              ],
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
                    target_space_id, target_space_ids, target_payment_methods
             FROM public.promos
             WHERE id = $1 AND is_active = true
             LIMIT 1`,
            [cleanPromoId],
          )
        : await client.query(
            `SELECT title, discount_label, discount_type, discount_value, min_tickets, min_spend, valid_until,
                    target_space_id, target_space_ids, target_payment_methods
             FROM public.promos
             WHERE LOWER(TRIM(title)) = LOWER($1) AND is_active = true
             LIMIT 1`,
            [cleanPromoTitle],
          );
      if (promoRes.rows.length > 0) {
        const promo = promoRes.rows[0];
        const notExpired = !isPromoExpired(promo.valid_until);
        const meetsTickets =
          deskPrices.length >= Number(promo.min_tickets || 0);
        const meetsSpend = ticketSubtotal >= Number(promo.min_spend || 0);

        let targetSpaces = [];
        try {
          targetSpaces = JSON.parse(promo.target_space_ids || "[]")
            .map(Number)
            .filter(Boolean);
        } catch {
          targetSpaces = [];
        }
        if (promo.target_space_id)
          targetSpaces.push(Number(promo.target_space_id));
        const spaceMatch =
          targetSpaces.length === 0 ||
          targetSpaces.includes(Number(slot.space_id));

        let targetPms = [];
        try {
          targetPms = JSON.parse(promo.target_payment_methods || "[]").map(
            (x) => String(x).toLowerCase(),
          );
        } catch {
          targetPms = [];
        }
        const pmMatch =
          targetPms.length === 0 ||
          targetPms.includes(verifiedPaymentMethod.toLowerCase());

        if (notExpired && meetsTickets && meetsSpend && spaceMatch && pmMatch) {
          promoDiscount = computePromoDiscount({
            promo,
            ticketSubtotal,
            seatUnitPrices: deskPrices.map((d) => d.finalPrice),
          });
        }
      }
    }

    const serviceFeeTotal =
      (isWholeRoom ? 1 : deskPrices.length) *
      (Number(pricingSettings.serviceFeePerTicket) || 0);
    const serverTotalAmount = Math.max(
      0,
      ticketSubtotal - promoDiscount + serviceFeeTotal + channelFee,
    );

    // 5. Generate cryptographically random booking code & optionally initiate PayBridge transaction
    const randomCode = "WM-" + randomInt(100000, 1000000);
    let expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    let initialBookingStatus = "PAID";
    let gatewayData = null;

    const gwConfig = await getPaybridgeConfig();
    if (!isCashPayment && gwConfig.isConfigured) {
      let callbackUrl = process.env.PAYBRIDGE_CALLBACK_URL || "";
      if (!callbackUrl) {
        const origin =
          process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
        if (origin && /^https?:\/\//i.test(origin)) {
          callbackUrl = `${origin.replace(/\/+$/, "")}/api/payments/webhook`;
        }
      }
      const deskSummary = isWholeRoom
        ? "Seluruh Ruangan"
        : deskPrices
            .map((d) => d.desk_number || `${d.row_label}${d.seat_number}`)
            .join(", ");
      const gwRes = await createPaybridgeTransaction({
        orderId: randomCode,
        amount: Math.max(1000, serverTotalAmount),
        paymentMethod: paymentChannelCode,
        callbackUrl,
        customerName: customerDisplayName,
        customerEmail: auth.user.email || undefined,
        description: `Booking ${effectiveTitle} (${deskSummary})`,
        config: gwConfig,
      });

      gatewayData = gwRes?.data || null;
      if (!gatewayData?.reference) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            success: false,
            error: "Gagal membuat transaksi di Payment Gateway PayBridge.",
          },
          { status: 502 },
        );
      }
      initialBookingStatus = String(
        gatewayData.status || "PENDING",
      ).toUpperCase();
      if (gatewayData.expired_at) {
        const parsedExp = new Date(gatewayData.expired_at);
        if (!Number.isNaN(parsedExp.getTime())) expiresAt = parsedExp;
      }
    }

    const bookingScope = isWholeRoom ? "WHOLE_ROOM" : "PER_DESK";
    const bookingRes = await client.query(
      `INSERT INTO public.bookings (booking_code, user_id, slot_id, booking_scope, total_amount, status, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, booking_code, user_id, slot_id, booking_scope, total_amount, status, expires_at, created_at`,
      [
        randomCode,
        userId,
        slotId,
        bookingScope,
        serverTotalAmount,
        initialBookingStatus,
        expiresAt,
      ],
    );

    const bookingId = bookingRes.rows[0].id;

    // 6. Insert each desk into booking_desks
    for (const d of deskPrices) {
      const deskLabel = d.desk_number || `${d.row_label}${d.seat_number}`;
      const qrToken = `QR-${randomCode}-${deskLabel}-${randomUUID().slice(0, 8)}`;

      await client.query(
        `INSERT INTO public.booking_desks (booking_id, slot_id, desk_id, final_price, desk_status, qr_token)
         VALUES ($1, $2, $3, $4, 'BOOKED', $5)`,
        [bookingId, slotId, d.id, d.finalPrice, qrToken],
      );
    }

    // Release session locks after booking confirmed
    if (sessionId) {
      await client.query(
        "DELETE FROM public.desk_locks WHERE slot_id = $1 AND session_id = $2",
        [slotId, String(sessionId)],
      );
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
      ],
    );

    // 8. Insert into audit_logs
    await client.query(
      `INSERT INTO audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('bookings', $1, 'INSERT', '{}'::jsonb, $2::jsonb, $3)`,
      [
        bookingId,
        JSON.stringify({
          booking_code: randomCode,
          booking_scope: bookingScope,
          desks: deskPrices.map(
            (d) => d.desk_number || `${d.row_label}${d.seat_number}`,
          ),
          total: serverTotalAmount,
          status: initialBookingStatus,
          gateway_reference: gatewayData?.reference || null,
          customerName: customerDisplayName,
        }),
        customerDisplayName,
      ],
    );

    await client.query("COMMIT");

    if (initialBookingStatus === "PAID") {
      sendBookingInvoiceEmail(randomCode).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      message:
        initialBookingStatus === "PAID"
          ? "Reservasi ruang kerja dan transaksi pembayaran berhasil disimpan!"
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
      { status: 500 },
    );
  } finally {
    if (client) client.release();
  }
}
