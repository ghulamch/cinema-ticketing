import { query } from "@/lib/db";

export async function ensurePromosTable() {
  if (globalThis.__promosTableReady) return;
  await query(`
    CREATE TABLE IF NOT EXISTS promos (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      subtitle TEXT,
      description TEXT,
      code VARCHAR(50),
      discount_label VARCHAR(60),
      category VARCHAR(50) DEFAULT 'Tiket',
      image_url TEXT,
      valid_until VARCHAR(60),
      terms TEXT,
      is_active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  const countRes = await query("SELECT COUNT(*)::int AS total FROM promos");
  if ((countRes.rows[0]?.total || 0) === 0) {
    await query(
      `INSERT INTO promos (title, subtitle, description, code, discount_label, category, valid_until, terms, is_active)
       VALUES
       ($1, $2, $3, $4, $5, $6, $7, $8, TRUE),
       ($9, $10, $11, $12, $13, $14, $15, $16, TRUE),
       ($17, $18, $19, $20, $21, $22, $23, $24, TRUE)`,
      [
        "Nonton Hemat Akhir Pekan",
        "Potongan langsung Rp 15.000 untuk semua film 2D",
        "Nikmati pengalaman nonton lebih hemat setiap hari Jumat, Sabtu, dan Minggu di seluruh cabang Cinépolos.",
        "POLOSWEEKEND",
        "Diskon Rp 15.000",
        "Tiket",
        "31 Des 2026",
        "Berlaku untuk minimal pembelian 2 tiket. Tidak dapat digabungkan dengan promo lain.",
        "Combo Popcorn & Cola Spesial",
        "Hemat 30% untuk pembelian paket c.snack",
        "Lengkapi momen nontonmu dengan paket Popcorn Caramel Medium + 2 Soft Drink harga spesial.",
        "SNACKPOLOS30",
        "Hemat 30%",
        "F&B",
        "31 Des 2026",
        "Berlaku untuk pembelian langsung di outlet maupun melalui pemesanan online.",
        "Cashback QRIS & E-Wallet",
        "Cashback hingga Rp 20.000 setiap transaksi",
        "Bayar tiket dan c.snack menggunakan QRIS atau e-wallet pilihan dan dapatkan cashback langsung.",
        "QRISPOLOS20",
        "Cashback 20%",
        "Bank & E-Wallet",
        "31 Des 2026",
        "Minimal transaksi Rp 50.000. Kuota promo terbatas setiap harinya.",
      ]
    );
  }
  globalThis.__promosTableReady = true;
}
