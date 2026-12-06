import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { ensurePaymentMethodsTable, inferPaymentCategory } from "@/lib/payment-methods-db";
import {
  fetchPaybridgePaymentMethods,
  getPaybridgeConfig,
  updatePaybridgeConfig,
} from "@/lib/paybridge";
import { requireStaff } from "@/lib/session";

export async function POST(request) {
  const { error } = await requireStaff(request, ["ADMIN"]);
  if (error) return error;

  try {
    await ensurePaymentMethodsTable();
    const body = await request.json().catch(() => ({}));
    const { baseUrl, apiKey, secretKey, isEnabled, live = false, amount = 50000, configOnly = false } = body;

    if (
      baseUrl !== undefined ||
      apiKey !== undefined ||
      secretKey !== undefined ||
      typeof isEnabled === "boolean"
    ) {
      await updatePaybridgeConfig({ baseUrl, apiKey, secretKey, isEnabled });
    }

    const cfg = await getPaybridgeConfig();
    if (configOnly) {
      return NextResponse.json({
        success: true,
        message: "Konfigurasi PayBridge disimpan.",
        gatewayConfig: {
          baseUrl: cfg.baseUrl,
          isEnabled: cfg.isEnabled,
          activeGateway: cfg.activeGateway,
          lastSyncedAt: cfg.lastSyncedAt,
          hasApiKey: Boolean(cfg.apiKey),
          hasSecretKey: Boolean(cfg.secretKey),
          apiKeyPreview: cfg.apiKey
            ? `${cfg.apiKey.slice(0, 4)}••••${cfg.apiKey.slice(-4)}`
            : "",
        },
      });
    }

    if (!cfg.hasCredentials) {
      return NextResponse.json(
        { success: false, error: "Isi Base URL dan X-API-KEY PayBridge terlebih dahulu." },
        { status: 400 }
      );
    }

    const gwRes = await fetchPaybridgePaymentMethods({ amount: Number(amount || 50000), live: Boolean(live), config: cfg });
    const channels = Array.isArray(gwRes?.data) ? gwRes.data : [];
    const gatewayName = String(gwRes?.gateway || "paybridge");

    if (channels.length === 0) {
      return NextResponse.json(
        { success: false, error: "PayBridge tidak mengembalikan daftar metode pembayaran aktif." },
        { status: 400 }
      );
    }

    const syncedCodes = [];
    for (const ch of channels) {
      const code = String(ch.code || ch.name || "").trim();
      const name = String(ch.name || ch.code || "").trim();
      const fee = Math.max(0, Number(ch.fee || 0));
      if (!name) continue;
      syncedCodes.push(code);

      const category = inferPaymentCategory(code, name);
      const desc = `Via ${gatewayName.toUpperCase()} (${code})${fee > 0 ? ` • Biaya admin Rp${fee.toLocaleString("id-ID")}` : " • Gratis biaya admin"}`;

      const existing = await query(
        `SELECT id FROM payment_methods WHERE LOWER(COALESCE(code, '')) = LOWER($1) OR LOWER(name) = LOWER($2) LIMIT 1`,
        [code, name]
      );

      if (existing.rows.length > 0) {
        await query(
          `UPDATE payment_methods
           SET code = $1, name = $2, category = $3, description = $4, fee = $5, gateway = $6, synced_from_gateway = TRUE, is_active = TRUE
           WHERE id = $7`,
          [code, name, category, desc, fee, gatewayName, existing.rows[0].id]
        );
      } else {
        await query(
          `INSERT INTO payment_methods (code, name, category, description, fee, gateway, synced_from_gateway, is_active)
           VALUES ($1, $2, $3, $4, $5, $6, TRUE, TRUE)`,
          [code, name, category, desc, fee, gatewayName]
        );
      }
    }

    // Deactivate previously synced or default methods that are no longer in PayBridge's active channel list
    await query(
      `UPDATE payment_methods
       SET is_active = FALSE
       WHERE NOT (LOWER(COALESCE(code, '')) = ANY($1::text[]))`,
      [syncedCodes.map((c) => c.toLowerCase())]
    );

    await updatePaybridgeConfig({ activeGateway: gatewayName, markSynced: true });

    const allMethods = await query(
      `SELECT id, code, name, category, description, COALESCE(fee, 0)::int AS fee, gateway, COALESCE(synced_from_gateway, FALSE) AS synced_from_gateway, is_active, created_at
       FROM payment_methods
       ORDER BY is_active DESC, id ASC`
    );

    return NextResponse.json({
      success: true,
      syncedCount: channels.length,
      gateway: gatewayName,
      source: gwRes?.source || "gateway",
      paymentMethods: allMethods.rows,
    });
  } catch (err) {
    console.error("POST /api/admin/payment-methods/sync error:", err);
    return NextResponse.json(
      { success: false, error: `Gagal sinkronisasi dari PayBridge: ${err.message}` },
      { status: err.status || 502 }
    );
  }
}
