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
      `INSERT INTO promos (title, subtitle, description, code, discount_label, category, image_url, valid_until, terms, is_active)
       VALUES
       ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE),
       ($10, $11, $12, $13, $14, $15, $16, $17, $18, TRUE),
       ($19, $20, $21, $22, $23, $24, $25, $26, $27, TRUE),
       ($28, $29, $30, $31, $32, $33, $34, $35, $36, TRUE)`,
      [
        "Nonton Hemat Akhir Pekan",
        "Potongan langsung Rp 15.000 untuk semua film 2D",
        "Nikmati pengalaman nonton lebih hemat setiap hari Jumat, Sabtu, dan Minggu di seluruh cabang Cinépolos.",
        "POLOSWEEKEND",
        "Diskon Rp 15.000",
        "Tiket",
        "/promos/promo-weekend.jpg",
        "31 Desember 2026",
        "Berlaku untuk minimal pembelian 2 tiket. Tidak dapat digabungkan dengan promo lain.",
        "Combo Popcorn & Cola Spesial",
        "Hemat 30% untuk pembelian paket c.snack",
        "Lengkapi momen nontonmu dengan paket Popcorn Caramel Medium + 2 Soft Drink harga spesial.",
        "SNACKPOLOS30",
        "Hemat 30%",
        "F&B",
        "/promos/promo-snack.jpg",
        "31 Desember 2026",
        "Berlaku untuk pembelian langsung di outlet maupun melalui pemesanan online.",
        "Cashback QRIS & E-Wallet",
        "Cashback hingga Rp 20.000 setiap transaksi",
        "Bayar tiket dan c.snack menggunakan QRIS atau e-wallet pilihan dan dapatkan cashback langsung.",
        "QRISPOLOS20",
        "Cashback 20%",
        "Bank & E-Wallet",
        "/promos/promo-qris.jpg",
        "31 Desember 2026",
        "Minimal transaksi Rp 50.000. Kuota promo terbatas setiap harinya.",
        "Buy 1 Get 1 Tiket Cinépolos",
        "Beli 1 dapat 2 tiket untuk penayangan pilihan",
        "Ajak teman atau pasangan nonton bareng lebih hemat dengan promo Buy 1 Get 1 khusus member Cinépolos.",
        "B1G1POLOS",
        "Buy 1 Get 1",
        "Member",
        "/promos/promo-b1g1.jpg",
        "31 Desember 2026",
        "Berlaku untuk 1x transaksi per akun per minggu. Hanya berlaku untuk studio reguler 2D.",
      ]
    );
  } else {
    // Backfill default images if seeded rows have null or .png image_url
    await query(`UPDATE promos SET image_url = '/promos/promo-weekend.jpg' WHERE code = 'POLOSWEEKEND' AND (image_url IS NULL OR image_url = '' OR image_url LIKE '%.png')`);
    await query(`UPDATE promos SET image_url = '/promos/promo-snack.jpg' WHERE code = 'SNACKPOLOS30' AND (image_url IS NULL OR image_url = '' OR image_url LIKE '%.png')`);
    await query(`UPDATE promos SET image_url = '/promos/promo-qris.jpg' WHERE code = 'QRISPOLOS20' AND (image_url IS NULL OR image_url = '' OR image_url LIKE '%.png')`);
    await query(`UPDATE promos SET image_url = '/promos/promo-b1g1.jpg' WHERE code = 'B1G1POLOS' AND (image_url IS NULL OR image_url = '' OR image_url LIKE '%.png')`);
  }
  globalThis.__promosTableReady = true;
}
