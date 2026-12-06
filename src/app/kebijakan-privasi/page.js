"use client";

import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useLang } from "@/lib/i18n";
import { BRAND, AMBIENT_BG } from "@/lib/brand";

export default function PrivacyPolicyPage() {
  const { lang, localePath } = useLang();
  const isId = lang === "id";

  const sections = isId
    ? [
        {
          title: "1. Data yang Kami Kumpulkan",
          body: `Kami mengumpulkan informasi yang Anda berikan saat mendaftar dan menggunakan layanan ${BRAND.brandName}, seperti nama lengkap, alamat email, nomor telepon, tanggal lahir, serta domisili (provinsi dan kota).`,
        },
        {
          title: "2. Penggunaan Informasi",
          body: "Data Anda digunakan untuk memproses pemesanan tiket, mengirimkan kode OTP keamanan, menampilkan rekomendasi bioskop terdekat sesuai domisili, serta meningkatkan kualitas layanan kami.",
        },
        {
          title: "3. Perlindungan Data",
          body: `${BRAND.brandName} menjaga keamanan data pribadi Anda dan tidak akan menjual atau membagikan informasi pribadi kepada pihak ketiga tanpa persetujuan Anda, kecuali diwajibkan oleh hukum.`,
        },
        {
          title: "4. Hak Pengguna",
          body: "Anda dapat memperbarui informasi profil kapan saja melalui halaman Edit Profil atau menghubungi layanan pelanggan kami jika memerlukan bantuan terkait data akun Anda.",
        },
      ]
    : [
        {
          title: "1. Data We Collect",
          body: `We collect information you provide when registering and using ${BRAND.brandName} services, such as your full name, email address, phone number, date of birth, and domicile (province and city).`,
        },
        {
          title: "2. How We Use Information",
          body: "Your data is used to process ticket bookings, send security OTP codes, display nearby cinema recommendations based on your domicile, and improve our services.",
        },
        {
          title: "3. Data Protection",
          body: `${BRAND.brandName} protects your personal data and will never sell or share your personal information with third parties without your consent, except as required by law.`,
        },
        {
          title: "4. User Rights",
          body: "You may update your profile information at any time via the Edit Profile page or contact our customer care if you need assistance regarding your account data.",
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
          / <strong className="text-slate-800">{isId ? "Kebijakan privasi" : "Privacy policy"}</strong>
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900">
            {isId ? "Kebijakan Privasi" : "Privacy Policy"}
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
