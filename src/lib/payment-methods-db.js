import { query } from "@/lib/db";

export async function ensurePaymentMethodsTable() {
  if (globalThis.__paymentMethodsTableReady) return;
  await query(`
    CREATE TABLE IF NOT EXISTS payment_methods (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      category VARCHAR(50) DEFAULT 'E-Wallet',
      description TEXT,
      is_active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  const countRes = await query("SELECT COUNT(*)::int AS total FROM payment_methods");
  if ((countRes.rows[0]?.total || 0) === 0) {
    await query(
      `INSERT INTO payment_methods (name, category, description, is_active)
       VALUES
       ('QRIS', 'QRIS', 'Scan QR dari semua aplikasi bank & e-wallet', TRUE),
       ('GoPay', 'E-Wallet', 'Bayar instan dengan saldo GoPay', TRUE),
       ('OVO', 'E-Wallet', 'Bayar instan dengan OVO Cash', TRUE),
       ('BCA Virtual Account', 'Virtual Account', 'Transfer otomatis via m-BCA / KlikBCA', TRUE),
       ('Mandiri Virtual Account', 'Virtual Account', 'Transfer otomatis via Livin by Mandiri', TRUE)`
    );
  }
  globalThis.__paymentMethodsTableReady = true;
}

