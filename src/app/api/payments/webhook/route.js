import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { ensurePaymentMethodsTable } from "@/lib/payment-methods-db";
import { getPaybridgeConfig, verifyPaybridgeWebhookSignature } from "@/lib/paybridge";
import { sendBookingInvoiceEmail } from "@/lib/invoice-mailer";
import { settleBookingPoints, refundBookingPoints } from "@/lib/points";

export async function POST(request) {
  try {
    await ensurePaymentMethodsTable();
    const cfg = await getPaybridgeConfig();

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, error: "Invalid JSON payload." }, { status: 400 });
    }

    const signature = request.headers.get("x-signature") || request.headers.get("X-Signature") || "";
    if (cfg.secretKey) {
      const ok = verifyPaybridgeWebhookSignature(body, signature, cfg.secretKey);
      if (!ok) {
        return NextResponse.json({ success: false, error: "Invalid webhook signature" }, { status: 403 });
      }
    } else if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { success: false, error: "PayBridge webhook secret key is not configured." },
        { status: 500 }
      );
    }

    const reference = String(body.reference || "").trim();
    const merchantOrderId = String(body.merchant_order_id || "").trim();
    const nextStatusRaw = String(body.status || "").trim().toUpperCase();
    const validStatus = ["PENDING", "PAID", "FAILED", "EXPIRED"].includes(nextStatusRaw)
      ? nextStatusRaw
      : "PENDING";

    if (!reference && !merchantOrderId) {
      return NextResponse.json({ success: false, error: "Missing reference or merchant_order_id." }, { status: 422 });
    }

    const findRes = await query(
      `SELECT b.id AS booking_id, b.booking_code, b.status AS current_status
       FROM bookings b
       LEFT JOIN payments p ON p.booking_id = b.id
       WHERE ($1::text <> '' AND p.gateway_reference = $1::text)
          OR ($2::text <> '' AND p.merchant_order_id = $2::text)
          OR ($2::text <> '' AND b.booking_code = $2::text)
          OR ($2::text <> '' AND $2::text LIKE '%' || b.booking_code)
       ORDER BY b.id DESC
       LIMIT 1`,
      [reference, merchantOrderId]
    );

    if (findRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Booking reference not found." }, { status: 404 });
    }

    const booking = findRes.rows[0];
    await query(`UPDATE bookings SET status = $1 WHERE id = $2`, [validStatus, booking.booking_id]);
    if (validStatus === "PAID") {
      await query(
        `UPDATE payments SET payment_status = $1, paid_at = COALESCE(paid_at, CURRENT_TIMESTAMP) WHERE booking_id = $2`,
        [validStatus, booking.booking_id]
      );
      await settleBookingPoints(booking.booking_id);
      sendBookingInvoiceEmail(booking.booking_code).catch(() => {});
    } else {
      await query(`UPDATE payments SET payment_status = $1 WHERE booking_id = $2`, [validStatus, booking.booking_id]);
    }
    if (["FAILED", "EXPIRED", "CANCELLED"].includes(validStatus)) {
      await refundBookingPoints(booking.booking_id);
      await query(`DELETE FROM public.booking_desks WHERE booking_id = $1`, [booking.booking_id]);
    }

    return NextResponse.json({
      success: true,
      booking_code: booking.booking_code,
      status: validStatus,
    });
  } catch (error) {
    console.error("POST /api/payments/webhook error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
