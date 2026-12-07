import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { ensurePromosTable } from "@/lib/promos-db";

export async function GET() {
  try {
    await ensurePromosTable();
    const res = await query(
      `SELECT id, slug, title, subtitle, description, discount_label, category, image_url, valid_until, terms,
              target_space_id, target_space_ids, target_payment_methods, min_tickets, min_spend, discount_type, discount_value, is_active, created_at
       FROM public.promos
       WHERE is_active = TRUE
       ORDER BY id DESC`
    );
    return NextResponse.json({ success: true, promos: res.rows });
  } catch (error) {
    console.error("GET /api/promos error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memuat daftar promo." },
      { status: 500 }
    );
  }
}
