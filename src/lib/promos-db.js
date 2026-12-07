import { query } from "@/lib/db";
import { BRAND } from "@/lib/brand";

export function slugifyPromo(text) {
  return (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function ensurePromosTable() {
  if (globalThis.__promosTableReadyV6) return;
  await query(`
    CREATE TABLE IF NOT EXISTS public.promos (
      id SERIAL PRIMARY KEY,
      slug TEXT UNIQUE,
      title TEXT NOT NULL,
      subtitle TEXT,
      description TEXT,
      code VARCHAR(50),
      discount_label VARCHAR(60),
      category VARCHAR(50) DEFAULT 'Ruang Kerja',
      image_url TEXT,
      valid_until VARCHAR(60),
      terms TEXT,
      target_space_id INTEGER,
      target_space_ids TEXT DEFAULT '[]',
      target_payment_methods TEXT DEFAULT '[]',
      min_tickets INTEGER DEFAULT 1,
      min_spend INTEGER DEFAULT 0,
      discount_type VARCHAR(30) DEFAULT 'fixed',
      discount_value INTEGER DEFAULT 0,
      is_active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  await query(`ALTER TABLE public.promos ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE`);
  await query(`ALTER TABLE public.promos ADD COLUMN IF NOT EXISTS target_space_id INTEGER`);
  await query(`ALTER TABLE public.promos ADD COLUMN IF NOT EXISTS target_space_ids TEXT DEFAULT '[]'`);
  await query(`ALTER TABLE public.promos ADD COLUMN IF NOT EXISTS target_payment_methods TEXT DEFAULT '[]'`);
  await query(`ALTER TABLE public.promos ADD COLUMN IF NOT EXISTS min_spend INTEGER DEFAULT 0`);
  await query(`ALTER TABLE public.promos ADD COLUMN IF NOT EXISTS min_tickets INTEGER DEFAULT 1`);
  await query(`ALTER TABLE public.promos ADD COLUMN IF NOT EXISTS discount_type VARCHAR(30) DEFAULT 'fixed'`);
  await query(`ALTER TABLE public.promos ADD COLUMN IF NOT EXISTS discount_value INTEGER DEFAULT 0`);

  const countRes = await query("SELECT COUNT(*)::int AS total FROM public.promos");
  if ((countRes.rows[0]?.total || 0) === 0) {
    await query(
      `INSERT INTO public.promos (slug, title, subtitle, description, code, discount_label, category, image_url, valid_until, terms, min_tickets, discount_type, discount_value, is_active)
       VALUES
       ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, TRUE),
       ($14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, TRUE),
       ($27, $28, $29, $30, $31, $32, $33, $34, $35, $36, $37, $38, $39, TRUE)`,
      [
        "hemat-produktivitas-akhir-pekan",
        "Hemat Produktivitas Akhir Pekan",
        "Potongan langsung Rp 15.000 untuk pemesanan meja kerja",
        `Nikmati pengalaman kerja tenang setiap akhir pekan di ${BRAND.brandName}.`,
        "WORKWEEKEND",
        "Diskon Rp 15.000",
        "Ruang Kerja",
        "/promos/promo-weekend.jpg",
        "31 Desember 2026",
        "Berlaku untuk minimal reservasi 2 meja atau paket rapat. Tidak dapat digabungkan dengan promo lain.",
        2,
        "fixed",
        15000,

        "cashback-qris-member",
        "Cashback QRIS & E-Wallet",
        "Hemat 20% setiap transaksi non-tunai",
        "Bayar sewa meja kerja dan ruang meeting menggunakan QRIS atau e-wallet pilihan dan dapatkan potongan langsung.",
        "QRISWORK20",
        "Hemat 20%",
        "Bank & E-Wallet",
        "/promos/promo-qris.jpg",
        "31 Desember 2026",
        "Berlaku untuk minimal 1 meja/sesi. Kuota promo harian terbatas.",
        1,
        "percent",
        20,

        "paket-team-sprint-2-meja",
        `Paket Kolaborasi Tim ${BRAND.brandName}`,
        "Beli 2 slot meja bayar lebih hemat",
        `Kerja bareng tim atau rekan proyek jadi lebih nyaman dengan promo khusus member ${BRAND.brandName}.`,
        "TEAMWORKB1G1",
        "Buy 1 Get 1",
        "Member",
        "/promos/promo-b1g1.jpg",
        "31 Desember 2026",
        "Berlaku untuk minimal reservasi 2 meja di zona Open Hot Desk.",
        2,
        "b1g1",
        0,
      ]
    );
  }
  globalThis.__promosTableReadyV6 = true;
}
