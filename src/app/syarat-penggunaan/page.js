"use client";

import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useLang } from "@/lib/i18n";
import { BRAND, AMBIENT_BG } from "@/lib/brand";

export default function TermsPage() {
  const { lang, localePath } = useLang();
  const isId = lang === "id";

  const sections = isId
    ? [
        {
          title: "1. Ketentuan Umum",
          body: `Dengan mengakses dan menggunakan layanan ${BRAND.brandName}, Anda menyetujui untuk terikat oleh syarat dan ketentuan penggunaan ini. Layanan ini ditujukan untuk pemesanan tiket bioskop, informasi jadwal tayang, dan pengelolaan akun pelanggan.`,
        },
        {
          title: "2. Pemesanan & Pembayaran Tiket",
          body: "Tiket yang sudah dibeli dan dikonfirmasi tidak dapat dibatalkan, ditukar, atau dikembalikan dananya, kecuali terdapat pembatalan penayangan resmi dari pihak bioskop. Pastikan jadwal, lokasi bioskop, dan kursi yang dipilih sudah sesuai sebelum menyelesaikan pembayaran.",
        },
        {
          title: "3. Akun & Keamanan",
          body: `Anda bertanggung jawab menjaga kerahasiaan PIN dan kode OTP akun Anda. ${BRAND.brandName} tidak bertanggung jawab atas penyalahgunaan akun akibat kelalaian pengguna dalam menjaga informasi kredensial.`,
        },
        {
          title: "4. Tata Tertib Bioskop",
          body: "Pengunjung wajib membawa e-tiket atau kode booking yang sah saat memasuki studio. Dilarang membawa makanan/minuman dari luar serta merekam tayangan film di dalam studio.",
        },
      ]
    : [
        {
          title: "1. General Terms",
          body: `By accessing and using ${BRAND.brandName} services, you agree to be bound by these terms of use. This service is intended for cinema ticket booking, showtime information, and customer account management.`,
        },
        {
          title: "2. Ticket Booking & Payment",
          body: "Tickets that have been purchased and confirmed cannot be canceled, exchanged, or refunded, except in the event of an official screening cancellation by the cinema. Please verify the schedule, cinema location, and selected seats before completing payment.",
        },
        {
          title: "3. Account & Security",
          body: `You are responsible for maintaining the confidentiality of your account PIN and OTP codes. ${BRAND.brandName} is not liable for account misuse resulting from user negligence in safeguarding credentials.`,
        },
        {
          title: "4. Cinema Etiquette",
          body: "Visitors must present a valid e-ticket or booking code when entering the studio. Outside food and beverages as well as recording movies inside the studio are strictly prohibited.",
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
