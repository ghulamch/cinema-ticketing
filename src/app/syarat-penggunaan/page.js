"use client";

import Link from "next/link";
import { EditorialHeader } from "@/components/EditorialHeader";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";

export default function TermsPage() {
  const liveBrand = useLiveBrand();
  const brandName = String(liveBrand.brandName || BRAND.brandName || "TitikFokus").replace(
    /cin[eé]mora|workmora|studyholic/gi,
    "TitikFokus"
  );

  const sections = [
    {
      title: "1. Ketentuan Umum",
      body: `Dengan mengakses dan menggunakan layanan ${brandName}, Anda menyetujui untuk terikat oleh syarat dan ketentuan penggunaan ini. Layanan ini ditujukan untuk reservasi meja dan ruang working space per jam, pengelolaan poin loyalitas, serta manajemen akun pelanggan.`,
    },
    {
      title: "2. Reservasi & Pembayaran",
      body: "Reservasi yang sudah dibayar dan dikonfirmasi tidak dapat dibatalkan, ditukar, atau dikembalikan dananya, kecuali terdapat kendala operasional resmi dari pihak pengelola. Pastikan tanggal, jam sewa, lantai, dan meja/kursi yang dipilih sudah sesuai sebelum menyelesaikan pembayaran.",
    },
    {
      title: "3. Akun, Poin & Keamanan",
      body: `Anda bertanggung jawab menjaga kerahasiaan password/PIN dan kode OTP akun Anda. ${brandName} tidak bertanggung jawab atas penyalahgunaan akun akibat kelalaian pengguna dalam menjaga informasi kredensial.`,
    },
    {
      title: "4. Tata Tertib Working Space",
      body: "Pengunjung wajib menunjukkan QR Check-In atau kode booking yang sah kepada kasir/resepsionis saat tiba di lokasi, menjaga ketenangan di zona fokus, serta menyelesaikan penggunaan meja sesuai durasi sewa yang dipesan.",
    },
  ];

  return (
    <div className="min-h-screen bg-[#FDF8F3] text-[#141414] selection:bg-[#D94E32]/15 selection:text-[#141414]">
      <EditorialHeader />

      <main className="mx-auto max-w-3xl px-4 sm:px-6 pt-8 pb-20 space-y-6">
        <div className="text-xs text-stone-500">
          <Link href="/" className="hover:text-[#141414] hover:underline">
            Beranda
          </Link>{" "}
          / <strong className="text-[#141414]">Syarat Penggunaan</strong>
        </div>

        <div className="space-y-1.5 border-b border-stone-200 pb-5">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#D94E32]">
            {brandName} • Ketentuan Layanan
          </p>
          <h1 className="font-['Playfair_Display',Georgia,serif] text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-[#141414]">
            Syarat Penggunaan
          </h1>
          <p className="text-xs text-stone-500">Terakhir diperbarui: Desember 2026</p>
        </div>

        <div className="rounded-2xl bg-white border border-stone-200 p-6 sm:p-8 space-y-6 shadow-xs">
          {sections.map((sec) => (
            <section key={sec.title} className="space-y-1.5">
              <h2 className="text-sm font-extrabold text-[#141414]">{sec.title}</h2>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">{sec.body}</p>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
