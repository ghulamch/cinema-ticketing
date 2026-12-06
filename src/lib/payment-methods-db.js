import { query } from "@/lib/db";

export async function ensurePaymentMethodsTable() {
  if (globalThis.__paymentMethodsTableReadyV3) return;
  await query(`
    CREATE TABLE IF NOT EXISTS payment_methods (
      id SERIAL PRIMARY KEY,
      code VARCHAR(50),
      name TEXT NOT NULL,
      category VARCHAR(50) DEFAULT 'E-Wallet',
      description TEXT,
      fee INTEGER DEFAULT 0,
      gateway VARCHAR(50),
      synced_from_gateway BOOLEAN DEFAULT FALSE,
      is_active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  await query(`ALTER TABLE payment_methods ADD COLUMN IF NOT EXISTS code VARCHAR(50)`);
  await query(`ALTER TABLE payment_methods ADD COLUMN IF NOT EXISTS fee INTEGER DEFAULT 0`);
  await query(`ALTER TABLE payment_methods ADD COLUMN IF NOT EXISTS gateway VARCHAR(50)`);
  await query(`ALTER TABLE payment_methods ADD COLUMN IF NOT EXISTS synced_from_gateway BOOLEAN DEFAULT FALSE`);

  // Also ensure PayBridge tracking columns exist on payments table
  await query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS gateway_reference VARCHAR(100)`);
  await query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS merchant_order_id VARCHAR(100)`);
  await query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS checkout_url TEXT`);
  await query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS qr_string TEXT`);
  await query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS qr_code_url TEXT`);
  await query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS qr_data_uri TEXT`);
  await query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS expired_at TIMESTAMPTZ`);
  await query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS channel_fee INTEGER DEFAULT 0`);
  await query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS payment_type VARCHAR(50)`);
  await query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS va_number VARCHAR(100)`);
  await query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS bank_code VARCHAR(30)`);

  const countRes = await query("SELECT COUNT(*)::int AS total FROM payment_methods");
  if ((countRes.rows[0]?.total || 0) === 0) {
    await query(
      `INSERT INTO payment_methods (code, name, category, description, fee, is_active)
       VALUES
       ('QRIS', 'QRIS', 'QRIS', 'Scan QR dari semua aplikasi bank & e-wallet', 0, TRUE),
       ('GP', 'GoPay', 'E-Wallet', 'Bayar instan dengan saldo GoPay', 0, TRUE),
       ('OV', 'OVO', 'E-Wallet', 'Bayar instan dengan OVO Cash', 0, TRUE),
       ('BC', 'BCA Virtual Account', 'Virtual Account', 'Transfer otomatis via m-BCA / KlikBCA', 0, TRUE),
       ('M2', 'Mandiri Virtual Account', 'Virtual Account', 'Transfer otomatis via Livin by Mandiri', 0, TRUE)`
    );
  }
  globalThis.__paymentMethodsTableReadyV3 = true;
}

export function inferPaymentCategory(code, name) {
  const txt = `${code || ""} ${name || ""}`.toLowerCase();
  if (txt.includes("qris") || code === "SP" || code === "NQ") return "QRIS";
  if (txt.includes("virtual") || txt.includes("va") || ["bc", "m2", "br", "bn", "i1"].includes(String(code || "").toLowerCase())) {
    return "Virtual Account";
  }
  if (txt.includes("retail") || txt.includes("alfamart") || txt.includes("indomaret")) return "Retail";
  if (txt.includes("kartu") || txt.includes("card") || txt.includes("credit")) return "Kartu Kredit/Debit";
  return "E-Wallet";
}
