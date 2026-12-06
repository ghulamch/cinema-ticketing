import crypto from "crypto";
import { query } from "@/lib/db";

const DEFAULT_BASE_URL = "http://127.0.0.1:8000/api/v1";

export async function ensureGatewaySettingsTable() {
  if (globalThis.__gatewaySettingsReady) return;
  await query(`
    CREATE TABLE IF NOT EXISTS gateway_settings (
      id SERIAL PRIMARY KEY,
      provider VARCHAR(50) DEFAULT 'paybridge',
      base_url TEXT DEFAULT 'http://127.0.0.1:8000/api/v1',
      api_key TEXT DEFAULT '',
      secret_key TEXT DEFAULT '',
      active_gateway VARCHAR(50) DEFAULT '',
      is_enabled BOOLEAN DEFAULT TRUE,
      last_synced_at TIMESTAMPTZ,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await query(`ALTER TABLE gateway_settings ADD COLUMN IF NOT EXISTS is_enabled BOOLEAN DEFAULT TRUE`);
  const countRes = await query("SELECT COUNT(*)::int AS total FROM gateway_settings");
  if ((countRes.rows[0]?.total || 0) === 0) {
    await query(
      `INSERT INTO gateway_settings (provider, base_url, api_key, secret_key)
       VALUES ('paybridge', $1, $2, $3)`,
      [
        process.env.PAYBRIDGE_BASE_URL || DEFAULT_BASE_URL,
        process.env.PAYBRIDGE_API_KEY || "",
        process.env.PAYBRIDGE_SECRET_KEY || "",
      ]
    );
  }
  globalThis.__gatewaySettingsReady = true;
}

export async function getPaybridgeConfig() {
  await ensureGatewaySettingsTable();
  const res = await query("SELECT * FROM gateway_settings ORDER BY id ASC LIMIT 1");
  const row = res.rows[0] || {};
  const baseUrl = String(process.env.PAYBRIDGE_BASE_URL || row.base_url || DEFAULT_BASE_URL)
    .trim()
    .replace(/\/+$/, "");
  const apiKey = String(process.env.PAYBRIDGE_API_KEY || row.api_key || "").trim();
  const secretKey = String(process.env.PAYBRIDGE_SECRET_KEY || row.secret_key || "").trim();
  const isEnabled = row.is_enabled !== false;

  return {
    baseUrl,
    apiKey,
    secretKey,
    isEnabled,
    activeGateway: row.active_gateway || "",
    lastSyncedAt: row.last_synced_at || null,
    hasCredentials: Boolean(baseUrl && apiKey),
    isConfigured: Boolean(isEnabled && baseUrl && apiKey),
  };
}

export async function updatePaybridgeConfig({
  baseUrl,
  apiKey,
  secretKey,
  activeGateway,
  isEnabled,
  markSynced = false,
}) {
  await ensureGatewaySettingsTable();
  const curRes = await query("SELECT * FROM gateway_settings ORDER BY id ASC LIMIT 1");
  const cur = curRes.rows[0];
  if (!cur) return null;

  const nextBase = baseUrl !== undefined ? String(baseUrl).trim().replace(/\/+$/, "") : cur.base_url;
  const nextApi = apiKey !== undefined && String(apiKey).trim() !== "" ? String(apiKey).trim() : cur.api_key;
  const nextSecret =
    secretKey !== undefined && String(secretKey).trim() !== "" ? String(secretKey).trim() : cur.secret_key;
  const nextGw = activeGateway !== undefined ? String(activeGateway) : cur.active_gateway;
  const nextEnabled = typeof isEnabled === "boolean" ? isEnabled : cur.is_enabled !== false;

  const upd = await query(
    `UPDATE gateway_settings
     SET base_url = $1,
         api_key = $2,
         secret_key = $3,
         active_gateway = $4,
         is_enabled = $5,
         last_synced_at = CASE WHEN $6 THEN NOW() ELSE last_synced_at END,
         updated_at = NOW()
     WHERE id = $7
     RETURNING *`,
    [nextBase || DEFAULT_BASE_URL, nextApi, nextSecret, nextGw, nextEnabled, Boolean(markSynced), cur.id]
  );
  return upd.rows[0];
}

async function paybridgeRequest(
  path,
  { method = "GET", body = null, config = null, allowWhenDisabled = false } = {}
) {
  const cfg = config || (await getPaybridgeConfig());
  const ready = allowWhenDisabled ? Boolean(cfg.baseUrl && cfg.apiKey) : Boolean(cfg.isConfigured);
  if (!ready) {
    throw new Error(
      cfg.isEnabled === false
        ? "PayBridge Gateway sedang dinonaktifkan."
        : "PayBridge API Key belum dikonfigurasi."
    );
  }

  const url = `${cfg.baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  const headers = {
    Accept: "application/json",
    "X-API-KEY": cfg.apiKey,
  };
  if (body !== null) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(url, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });

  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { message: text };
  }

  if (!res.ok) {
    const errMsg = json?.message || json?.error || `PayBridge HTTP ${res.status}`;
    const err = new Error(errMsg);
    err.status = res.status;
    err.payload = json;
    throw err;
  }

  return json;
}

export async function fetchPaybridgePaymentMethods({ amount = 50000, live = false, config = null } = {}) {
  const params = new URLSearchParams();
  if (amount) params.set("amount", String(amount));
  if (live) params.set("live", "1");
  const qs = params.toString() ? `?${params.toString()}` : "";
  return paybridgeRequest(`/payment-methods${qs}`, {
    method: "GET",
    config,
    allowWhenDisabled: true,
  });
}

export async function createPaybridgeTransaction({
  orderId,
  amount,
  paymentMethod = "QRIS",
  callbackUrl,
  customerName,
  customerEmail,
  description,
  config = null,
}) {
  const payload = {
    order_id: String(orderId),
    amount: Number(amount),
    payment_method: String(paymentMethod || "QRIS"),
  };
  if (callbackUrl) payload.callback_url = callbackUrl;
  if (customerName) payload.customer_name = customerName;
  if (customerEmail) payload.customer_email = customerEmail;
  if (description) payload.description = description;

  return paybridgeRequest("/transactions", {
    method: "POST",
    body: payload,
    config,
  });
}

export async function getPaybridgeTransactionStatus(reference, config = null) {
  return paybridgeRequest(`/transactions/${encodeURIComponent(String(reference))}`, {
    method: "GET",
    config,
  });
}

export async function simulatePaybridgeTransaction(reference, status = "PAID", config = null) {
  return paybridgeRequest(`/transactions/${encodeURIComponent(String(reference))}/simulate`, {
    method: "POST",
    body: { status },
    config,
  });
}

export function verifyPaybridgeWebhookSignature(body, signatureHeader, secretKey) {
  if (!secretKey || !signatureHeader || !body || typeof body !== "object") return false;
  const canonicalPayload = {
    merchant_order_id: body.merchant_order_id,
    reference: body.reference,
    amount: body.amount,
    status: body.status,
  };
  const expected = crypto
    .createHmac("sha256", String(secretKey))
    .update(JSON.stringify(canonicalPayload))
    .digest("hex");

  const sigBuf = Buffer.from(String(signatureHeader).trim());
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}
