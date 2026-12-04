import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { ensurePaymentMethodsTable } from "@/lib/payment-methods-db";

export async function GET() {
  try {
    await ensurePaymentMethodsTable();
    const res = await query(
      "SELECT id, name, category, description, is_active FROM payment_methods WHERE is_active = TRUE ORDER BY id ASC"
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

