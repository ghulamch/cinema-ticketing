import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { ensurePromosTable, slugifyPromo } from "@/lib/promos-db";
import { requireStaff } from "@/lib/session";

export async function GET(request) {
  const { error } = await requireStaff(request, ["ADMIN"]);
  if (error) return error;
  try {
    await ensurePromosTable();
    const res = await query(
      `SELECT id, slug, title, subtitle, description, code, discount_label, category, image_url, valid_until, terms,
              target_space_id, target_space_ids, target_payment_methods, min_tickets, min_spend, discount_type, discount_value, is_active, created_at
       FROM public.promos
       ORDER BY id DESC`
    );
    return NextResponse.json({ success: true, promos: res.rows });
  } catch (error) {
    console.error("GET /api/admin/promos error:", error);
    return NextResponse.json({ success: false, error: "Gagal memuat promo." }, { status: 500 });
  }
}

export async function POST(request) {
  const { error } = await requireStaff(request, ["ADMIN"]);
  if (error) return error;
  try {
    await ensurePromosTable();
    const body = await request.json();
    const title = (body.title || "").trim();
    if (!title) {
      return NextResponse.json({ success: false, error: "Judul promo wajib diisi." }, { status: 400 });
    }

    const baseSlug = slugifyPromo(title) || "promo";
    const slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;

    const targetSpaceIdsJson = JSON.stringify(
      Array.isArray(body.target_space_ids)
        ? body.target_space_ids.map(Number)
        : Array.isArray(body.target_movie_ids)
          ? body.target_movie_ids.map(Number)
          : []
    );
    const targetPaymentMethodsJson = JSON.stringify(Array.isArray(body.target_payment_methods) ? body.target_payment_methods : []);

    const res = await query(
      `INSERT INTO public.promos (slug, title, subtitle, description, code, discount_label, category, image_url, valid_until, terms, target_space_id, target_space_ids, target_payment_methods, min_tickets, min_spend, discount_type, discount_value, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
       RETURNING *`,
      [
        slug,
        title,
        (body.subtitle || "").trim() || null,
        (body.description || "").trim() || null,
        (body.code || "").trim().toUpperCase() || null,
        (body.discount_label || "").trim() || null,
        (body.category || "Ruang Kerja").trim(),
        (body.image_url || "").trim() || null,
        (body.valid_until || "").trim() || null,
        (body.terms || "").trim() || null,
        body.target_space_id || body.target_movie_id ? Number(body.target_space_id || body.target_movie_id) : null,
        targetSpaceIdsJson,
        targetPaymentMethodsJson,
        Math.max(1, Number(body.min_tickets || 1)),
        Math.max(0, Number(body.min_spend || 0)),
        body.discount_type || "fixed",
        Number(body.discount_value || 0),
        body.is_active !== false,
      ]
    );
    return NextResponse.json({ success: true, promo: res.rows[0] }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/promos error:", error);
    return NextResponse.json({ success: false, error: "Gagal menambah promo." }, { status: 500 });
  }
}

export async function PUT(request) {
  const { error } = await requireStaff(request, ["ADMIN"]);
  if (error) return error;
  try {
    await ensurePromosTable();
    const body = await request.json();
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ success: false, error: "ID promo tidak valid." }, { status: 400 });
    }

    const targetSpaceIdsJson = JSON.stringify(
      Array.isArray(body.target_space_ids)
        ? body.target_space_ids.map(Number)
        : Array.isArray(body.target_movie_ids)
          ? body.target_movie_ids.map(Number)
          : []
    );
    const targetPaymentMethodsJson = JSON.stringify(Array.isArray(body.target_payment_methods) ? body.target_payment_methods : []);

    const res = await query(
      `UPDATE public.promos
       SET title = $1,
           subtitle = $2,
           description = $3,
           code = $4,
           discount_label = $5,
           category = $6,
           image_url = $7,
           valid_until = $8,
           terms = $9,
           target_space_id = $10,
           target_space_ids = $11,
           target_payment_methods = $12,
           min_tickets = $13,
           min_spend = $14,
           discount_type = $15,
           discount_value = $16,
           is_active = $17
       WHERE id = $18
       RETURNING *`,
      [
        (body.title || "").trim(),
        (body.subtitle || "").trim() || null,
        (body.description || "").trim() || null,
        (body.code || "").trim().toUpperCase() || null,
        (body.discount_label || "").trim() || null,
        (body.category || "Ruang Kerja").trim(),
        (body.image_url || "").trim() || null,
        (body.valid_until || "").trim() || null,
        (body.terms || "").trim() || null,
        body.target_space_id || body.target_movie_id ? Number(body.target_space_id || body.target_movie_id) : null,
        targetSpaceIdsJson,
        targetPaymentMethodsJson,
        Math.max(1, Number(body.min_tickets || 1)),
        Math.max(0, Number(body.min_spend || 0)),
        body.discount_type || "fixed",
        Number(body.discount_value || 0),
        body.is_active !== false,
        id,
      ]
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Promo tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ success: true, promo: res.rows[0] });
  } catch (error) {
    console.error("PUT /api/admin/promos error:", error);
    return NextResponse.json({ success: false, error: "Gagal memperbarui promo." }, { status: 500 });
  }
}

export async function DELETE(request) {
  const { error } = await requireStaff(request, ["ADMIN"]);
  if (error) return error;
  try {
    await ensurePromosTable();
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ success: false, error: "ID promo tidak valid." }, { status: 400 });
    }
    await query("DELETE FROM promos WHERE id = $1", [id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/promos error:", error);
    return NextResponse.json({ success: false, error: "Gagal menghapus promo." }, { status: 500 });
  }
}
