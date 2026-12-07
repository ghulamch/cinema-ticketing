import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { ensurePaymentMethodsTable } from "@/lib/payment-methods-db";
import {
  getPaybridgeConfig,
  getPaybridgeTransactionStatus,
  simulatePaybridgeTransaction,
} from "@/lib/paybridge";
import { requireAuth } from "@/lib/session";
import { sendBookingInvoiceEmail } from "@/lib/invoice-mailer";
import { settleBookingPoints, refundBookingPoints } from "@/lib/points";

async function loadAuthorizedBooking(code, user) {
  await ensurePaymentMethodsTable();
  const res = await query(
    `SELECT b.id, b.booking_code, b.user_id, b.status, b.total_amount, b.expires_at,
            p.gateway_reference, p.merchant_order_id, p.payment_status, p.checkout_url
     FROM bookings b
     LEFT JOIN payments p ON p.booking_id = b.id
     WHERE UPPER(b.booking_code) = UPPER($1)
     LIMIT 1`,
    [String(code || "").trim()]
  );
  if (res.rows.length === 0) return { error: NextResponse.json({ success: false, error: "Booking tidak ditemukan." }, { status: 404 }) };
  const booking = res.rows[0];
  const isStaff = ["ADMIN", "OFFICER", "KASIR"].includes(user.role);
  if (!isStaff && Number(booking.user_id) !== Number(user.id)) {
    return { error: NextResponse.json({ success: false, error: "Akses ditolak." }, { status: 403 }) };
  }
  return { booking };
}

export async function GET(request, context) {
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;
    const { code } = await context.params;
    const { booking, error } = await loadAuthorizedBooking(decodeURIComponent(String(code || "")), auth.user);
    if (error) return error;

    const cfg = await getPaybridgeConfig();
    if (booking.gateway_reference && cfg.isConfigured && booking.status === "PENDING") {
      try {
        const gw = await getPaybridgeTransactionStatus(booking.gateway_reference, cfg);
        const nextStatus = String(gw?.data?.status || "").toUpperCase();
        if (["PENDING", "PAID", "FAILED", "EXPIRED"].includes(nextStatus) && nextStatus !== booking.status) {
          await query(`UPDATE bookings SET status = $1 WHERE id = $2`, [nextStatus, booking.id]);
          if (nextStatus === "PAID") {
            await query(
              `UPDATE payments SET payment_status = $1, paid_at = COALESCE(paid_at, CURRENT_TIMESTAMP) WHERE booking_id = $2`,
              [nextStatus, booking.id]
            );
            await settleBookingPoints(booking.id);
            sendBookingInvoiceEmail(booking.booking_code).catch(() => {});
          } else {
            await query(`UPDATE payments SET payment_status = $1 WHERE booking_id = $2`, [nextStatus, booking.id]);
          }
          booking.status = nextStatus;
          booking.payment_status = nextStatus;
          if (["FAILED", "EXPIRED", "CANCELLED"].includes(nextStatus)) {
            await refundBookingPoints(booking.id);
            await query(`DELETE FROM public.booking_desks WHERE booking_id = $1`, [booking.id]);
          }
        }
      } catch (err) {
        console.warn("PayBridge status check warning:", err.message);
      }
    }

    return NextResponse.json({
      success: true,
      booking_code: booking.booking_code,
      status: booking.status,
      payment_status: booking.payment_status || booking.status,
      gateway_reference: booking.gateway_reference || null,
    });
  } catch (err) {
    console.error("GET /api/bookings/[code]/status error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request, context) {
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;
    const { code } = await context.params;
    const { booking, error } = await loadAuthorizedBooking(decodeURIComponent(String(code || "")), auth.user);
    if (error) return error;

    const body = await request.json().catch(() => ({}));
    const targetStatus = String(body.status || "PAID").toUpperCase() === "FAILED" ? "FAILED" : "PAID";

    const cfg = await getPaybridgeConfig();
    if (!booking.gateway_reference || !cfg.isConfigured) {
      return NextResponse.json(
        { success: false, error: "Transaksi ini tidak terhubung dengan referensi PayBridge." },
        { status: 400 }
      );
    }

    const simRes = await simulatePaybridgeTransaction(booking.gateway_reference, targetStatus, cfg);
    const updatedStatus = String(simRes?.data?.status || targetStatus).toUpperCase();
    const validStatus = ["PENDING", "PAID", "FAILED", "EXPIRED"].includes(updatedStatus)
      ? updatedStatus
      : targetStatus;

    await query(`UPDATE bookings SET status = $1 WHERE id = $2`, [validStatus, booking.id]);
    if (validStatus === "PAID") {
      await query(
        `UPDATE payments SET payment_status = $1, paid_at = COALESCE(paid_at, CURRENT_TIMESTAMP) WHERE booking_id = $2`,
        [validStatus, booking.id]
      );
      await settleBookingPoints(booking.id);
      sendBookingInvoiceEmail(booking.booking_code).catch(() => {});
    } else {
      await query(`UPDATE payments SET payment_status = $1 WHERE booking_id = $2`, [validStatus, booking.id]);
    }
    if (["FAILED", "EXPIRED", "CANCELLED"].includes(validStatus)) {
      await refundBookingPoints(booking.id);
      await query(`DELETE FROM public.booking_desks WHERE booking_id = $1`, [booking.id]);
    }

    return NextResponse.json({
      success: true,
      booking_code: booking.booking_code,
      status: validStatus,
    });
  } catch (err) {
    console.error("POST /api/bookings/[code]/status error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: err.status || 500 });
  }
}
