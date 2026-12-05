import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { ensurePaymentMethodsTable } from "@/lib/payment-methods-db";
import { requireStaff } from "@/lib/session";

export async function GET(request) {
  const { error } = await requireStaff(request, ["ADMIN"]);
  if (error) return error;
  try {
    await ensurePaymentMethodsTable();
    const res = await query(
      "SELECT id, name, category, description, is_active, created_at FROM payment_methods ORDER BY id ASC"
    );
    return NextResponse.json({ success: true, paymentMethods: res.rows });
  } catch (error) {
    console.error("GET /api/admin/payment-methods error:", error);
    return NextResponse.json({ success: false, error: "Gagal memuat metode pembayaran." }, { status: 500 });
  }
}

export async function POST(request) {
  const { error } = await requireStaff(request, ["ADMIN"]);
  if (error) return error;
  try {
    await ensurePaymentMethodsTable();
    const body = await request.json();
    const name = (body.name || "").trim();
    if (!name) {
      return NextResponse.json({ success: false, error: "Nama metode wajib diisi." }, { status: 400 });
    }
    const res = await query(
      `INSERT INTO payment_methods (name, category, description, is_active)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [name, (body.category || "E-Wallet").trim(), (body.description || "").trim() || null, body.is_active !== false]
    );
    return NextResponse.json({ success: true, paymentMethod: res.rows[0] }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/payment-methods error:", error);
    return NextResponse.json({ success: false, error: "Gagal menambah metode pembayaran." }, { status: 500 });
  }
}

export async function PUT(request) {
  const { error } = await requireStaff(request, ["ADMIN"]);
  if (error) return error;
  try {
    await ensurePaymentMethodsTable();
    const body = await request.json();
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ success: false, error: "ID tidak valid." }, { status: 400 });
    }
    const res = await query(
      `UPDATE payment_methods
       SET name = $1, category = $2, description = $3, is_active = $4
       WHERE id = $5 RETURNING *`,
      [
        (body.name || "").trim(),
        (body.category || "E-Wallet").trim(),
        (body.description || "").trim() || null,
        body.is_active !== false,
        id,
      ]
    );
    if (res.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Metode tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ success: true, paymentMethod: res.rows[0] });
  } catch (error) {
    console.error("PUT /api/admin/payment-methods error:", error);
    return NextResponse.json({ success: false, error: "Gagal memperbarui metode pembayaran." }, { status: 500 });
  }
}

export async function DELETE(request) {
  const { error } = await requireStaff(request, ["ADMIN"]);
  if (error) return error;
  try {
    await ensurePaymentMethodsTable();
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ success: false, error: "ID tidak valid." }, { status: 400 });
    }
    await query("DELETE FROM payment_methods WHERE id = $1", [id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/payment-methods error:", error);
    return NextResponse.json({ success: false, error: "Gagal menghapus metode pembayaran." }, { status: 500 });
  }
}

