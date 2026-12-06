import { query } from "@/lib/db";
import { BRAND } from "@/lib/brand";

export function slugifyPromo(text) {
  return (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function ensurePromosTable() {
  if (globalThis.__promosTableReadyV5) return;
  await query(`
    CREATE TABLE IF NOT EXISTS promos (
      id SERIAL PRIMARY KEY,
      slug TEXT UNIQUE,
      title TEXT NOT NULL,
      subtitle TEXT,
      description TEXT,
      code VARCHAR(50),
      discount_label VARCHAR(60),
      category VARCHAR(50) DEFAULT 'Tiket',
      image_url TEXT,
      valid_until VARCHAR(60),
      terms TEXT,
      target_movie_id INTEGER,
      min_tickets INTEGER DEFAULT 1,
      discount_type VARCHAR(30) DEFAULT 'fixed',
      discount_value INTEGER DEFAULT 0,
      is_active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  // Safe migrations for existing tables
  await query(`ALTER TABLE promos ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE`);
  await query(`ALTER TABLE promos ADD COLUMN IF NOT EXISTS target_movie_id INTEGER`);
  await query(`ALTER TABLE promos ADD COLUMN IF NOT EXISTS target_movie_ids TEXT DEFAULT '[]'`);
  await query(`ALTER TABLE promos ADD COLUMN IF NOT EXISTS target_payment_methods TEXT DEFAULT '[]'`);
  await query(`ALTER TABLE promos ADD COLUMN IF NOT EXISTS min_spend INTEGER DEFAULT 0`);
  await query(`ALTER TABLE promos ADD COLUMN IF NOT EXISTS min_tickets INTEGER DEFAULT 1`);
  await query(`ALTER TABLE promos ADD COLUMN IF NOT EXISTS discount_type VARCHAR(30) DEFAULT 'fixed'`);
  await query(`ALTER TABLE promos ADD COLUMN IF NOT EXISTS discount_value INTEGER DEFAULT 0`);

  const countRes = await query("SELECT COUNT(*)::int AS total FROM promos");
  if ((countRes.rows[0]?.total || 0) === 0) {
    await query(
      `INSERT INTO promos (slug, title, subtitle, description, code, discount_label, category, image_url, valid_until, terms, min_tickets, discount_type, discount_value, is_active)
       VALUES
       ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, TRUE),
       ($14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, TRUE),
       ($27, $28, $29, $30, $31, $32, $33, $34, $35, $36, $37, $38, $39, TRUE),
       ($40, $41, $42, $43, $44, $45, $46, $47, $48, $49, $50, $51, $52, TRUE)`,
      [
        "nonton-hemat-akhir-pekan",
        "Nonton Hemat Akhir Pekan",
        "Potongan langsung Rp 15.000 untuk semua film 2D",
        `Nikmati pengalaman nonton lebih hemat setiap hari Jumat, Sabtu, dan Minggu di seluruh cabang ${BRAND.brandName}.`,
        "POLOSWEEKEND",
        "Diskon Rp 15.000",
        "Tiket",
        "/promos/promo-weekend.jpg",
        "31 Desember 2026",
        "Berlaku untuk minimal pembelian 2 tiket. Tidak dapat digabungkan dengan promo lain.",
        2,
        "fixed",
        15000,

        "combo-popcorn-cola-spesial",
        "Combo Popcorn & Cola Spesial",
        "Hemat 30% untuk pembelian paket c.snack",
        "Lengkapi momen nontonmu dengan paket Popcorn Caramel Medium + 2 Soft Drink harga spesial.",
        "SNACKPOLOS30",
        "Hemat 30%",
        "F&B",
        "/promos/promo-snack.jpg",
        "31 Desember 2026",
        "Berlaku untuk pembelian langsung di outlet maupun melalui pemesanan online.",
        1,
        "percent",
        30,

        "cashback-qris-ewallet",
        "Cashback QRIS & E-Wallet",
        "Cashback hingga 20% setiap transaksi",
        "Bayar tiket dan c.snack menggunakan QRIS atau e-wallet pilihan dan dapatkan potongan langsung.",
        "QRISPOLOS20",
        "Cashback 20%",
        "Bank & E-Wallet",
        "/promos/promo-qris.jpg",
        "31 Desember 2026",
        "Minimal transaksi 1 tiket. Kuota promo terbatas setiap harinya.",
        1,
        "percent",
        20,

        "buy-1-get-1-tiket-cinepolos",
        `Buy 1 Get 1 Tiket ${BRAND.brandName}`,
        "Beli 1 dapat 2 tiket untuk penayangan pilihan",
        `Ajak teman atau pasangan nonton bareng lebih hemat dengan promo Buy 1 Get 1 khusus member ${BRAND.brandName}.`,
        "B1G1POLOS",
        "Buy 1 Get 1",
        "Member",
        "/promos/promo-b1g1.jpg",
        "31 Desember 2026",
        "Berlaku untuk minimal pembelian 2 tiket. Hanya berlaku untuk studio reguler 2D.",
        2,
        "b1g1",
        0,
      ]
    );
  } else {
    // Backfill slugs & default images for existing rows
    const rowsRes = await query("SELECT id, title, slug FROM promos");
    for (const r of rowsRes.rows) {
      if (!r.slug) {
        const s = `${slugifyPromo(r.title)}-${r.id}`;
        await query("UPDATE promos SET slug = $1 WHERE id = $2", [s, r.id]);
      }
    }
    await query(`UPDATE promos SET image_url = '/promos/promo-weekend.jpg' WHERE code = 'POLOSWEEKEND' AND (image_url IS NULL OR image_url = '' OR image_url LIKE '%.png')`);
    await query(`UPDATE promos SET image_url = '/promos/promo-snack.jpg' WHERE code = 'SNACKPOLOS30' AND (image_url IS NULL OR image_url = '' OR image_url LIKE '%.png')`);
    await query(`UPDATE promos SET image_url = '/promos/promo-qris.jpg' WHERE code = 'QRISPOLOS20' AND (image_url IS NULL OR image_url = '' OR image_url LIKE '%.png')`);
    await query(`UPDATE promos SET image_url = '/promos/promo-b1g1.jpg' WHERE code = 'B1G1POLOS' AND (image_url IS NULL OR image_url = '' OR image_url LIKE '%.png')`);
    await query(`UPDATE promos SET discount_type = 'fixed', discount_value = 15000 WHERE code = 'POLOSWEEKEND' AND COALESCE(discount_value, 0) = 0`);
    await query(`UPDATE promos SET discount_type = 'percent', discount_value = 30 WHERE code = 'SNACKPOLOS30' AND COALESCE(discount_value, 0) = 0`);
    await query(`UPDATE promos SET discount_type = 'percent', discount_value = 20 WHERE code = 'QRISPOLOS20' AND COALESCE(discount_value, 0) = 0`);
    await query(`UPDATE promos SET discount_type = 'b1g1', discount_value = 0 WHERE code = 'B1G1POLOS' AND COALESCE(discount_type, '') <> 'b1g1'`);
  }
  globalThis.__promosTableReadyV5 = true;
}
