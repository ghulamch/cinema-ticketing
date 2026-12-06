import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { ensurePaymentMethodsTable } from "@/lib/payment-methods-db";
import { getPaybridgeConfig } from "@/lib/paybridge";
import { requireStaff } from "@/lib/session";

export async function GET(request) {
  const { error } = await requireStaff(request, ["ADMIN"]);
  if (error) return error;
  try {
    await ensurePaymentMethodsTable();
    const [res, gwCfg] = await Promise.all([
      query(
        `SELECT id, code, name, category, description, COALESCE(fee, 0)::int AS fee, gateway, COALESCE(synced_from_gateway, FALSE) AS synced_from_gateway, is_active, created_at
         FROM payment_methods
         ORDER BY synced_from_gateway DESC, id ASC`
      ),
      getPaybridgeConfig(),
    ]);
    return NextResponse.json({
      success: true,
      paymentMethods: res.rows,
      gatewayConfig: {
        baseUrl: gwCfg.baseUrl,
        isEnabled: gwCfg.isEnabled,
        activeGateway: gwCfg.activeGateway,
        lastSyncedAt: gwCfg.lastSyncedAt,
        hasApiKey: Boolean(gwCfg.apiKey),
        hasSecretKey: Boolean(gwCfg.secretKey),
        apiKeyPreview: gwCfg.apiKey
          ? `${gwCfg.apiKey.slice(0, 4)}••••${gwCfg.apiKey.slice(-4)}`
          : "",
      },
    });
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
      `INSERT INTO payment_methods (code, name, category, description, fee, is_active)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [
        (body.code || "").trim() || null,
        name,
        (body.category || "E-Wallet").trim(),
        (body.description || "").trim() || null,
        Math.max(0, Number(body.fee || 0)),
        body.is_active !== false,
      ]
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
       SET code = $1, name = $2, category = $3, description = $4, fee = $5, is_active = $6
       WHERE id = $7 RETURNING *`,
      [
        (body.code || "").trim() || null,
        (body.name || "").trim(),
        (body.category || "E-Wallet").trim(),
        (body.description || "").trim() || null,
        Math.max(0, Number(body.fee || 0)),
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
