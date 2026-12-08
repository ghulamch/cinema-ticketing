"use client";

import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useLang } from "@/lib/i18n";
import { BRAND, AMBIENT_BG } from "@/lib/brand";

export default function TermsPage() {
  const { lang, localePath } = useLang();
  const isId = lang === "id";

  const sections = [
    {
      title: "1. Ketentuan Umum",
      body: `Dengan mengakses dan menggunakan layanan ${BRAND.brandName}, Anda menyetujui untuk terikat oleh syarat dan ketentuan penggunaan ini. Layanan ini ditujukan untuk reservasi meja dan ruang working space per jam, pengelolaan poin loyalitas, serta manajemen akun pelanggan.`,
    },
    {
      title: "2. Reservasi & Pembayaran",
      body: "Reservasi yang sudah dibayar dan dikonfirmasi tidak dapat dibatalkan, ditukar, atau dikembalikan dananya, kecuali terdapat kendala operasional resmi dari pihak pengelola. Pastikan tanggal, jam sewa, lantai, dan meja/kursi yang dipilih sudah sesuai sebelum menyelesaikan pembayaran.",
    },
    {
      title: "3. Akun, Poin & Keamanan",
      body: `Anda bertanggung jawab menjaga kerahasiaan password/PIN dan kode OTP akun Anda. ${BRAND.brandName} tidak bertanggung jawab atas penyalahgunaan akun akibat kelalaian pengguna dalam menjaga informasi kredensial.`,
    },
    {
      title: "4. Tata Tertib Working Space",
      body: "Pengunjung wajib menunjukkan QR Check-In atau kode booking yang sah kepada kasir/resepsionis saat tiba di lokasi, menjaga ketenangan di zona fokus, serta menyelesaikan penggunaan meja sesuai durasi sewa yang dipesan.",
    },
  ];

  return (
    <div style={AMBIENT_BG} className="min-h-screen text-slate-900">
      <SiteHeader />

      <main className="mx-auto max-w-3xl px-4 sm:px-6 pt-8 pb-20 space-y-6">
        <div className="text-xs text-slate-500">
          <Link href={localePath("/")} className="hover:underline">
            {isId ? "Beranda" : "Home"}
          </Link>{" "}
          /{" "}
          <Link href={localePath("/profil")} className="hover:underline">
            {isId ? "Profil" : "Profile"}
          </Link>{" "}
          / <strong className="text-slate-800">{isId ? "Syarat penggunaan" : "Terms of use"}</strong>
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900">
            {isId ? "Syarat Penggunaan" : "Terms of Use"}
          </h1>
          <p className="text-xs text-slate-500">
            {isId ? "Terakhir diperbarui: Desember 2026" : "Last updated: December 2026"}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 space-y-5 shadow-xs">
          {sections.map((sec) => (
            <section key={sec.title} className="space-y-1.5">
              <h2 className="text-sm font-bold text-slate-900">{sec.title}</h2>
              <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">{sec.body}</p>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
