import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { ensurePaymentMethodsTable } from "@/lib/payment-methods-db";

export async function GET() {
  try {
    await ensurePaymentMethodsTable();
    const res = await query(
      `SELECT id, code, name, category, description, COALESCE(fee, 0)::int AS fee, gateway, COALESCE(synced_from_gateway, FALSE) AS synced_from_gateway, is_active
       FROM payment_methods
       WHERE is_active = TRUE
       ORDER BY id ASC`
    );
    return NextResponse.json({ success: true, paymentMethods: res.rows });
  } catch (error) {
    console.error("GET /api/payment-methods error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memuat metode pembayaran." },
      { status: 500 }
    );
  }
}
