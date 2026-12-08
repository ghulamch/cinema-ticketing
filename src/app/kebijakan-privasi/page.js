"use client";

import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useLang } from "@/lib/i18n";
import { BRAND, AMBIENT_BG } from "@/lib/brand";

export default function PrivacyPolicyPage() {
  const { lang, localePath } = useLang();
  const isId = lang === "id";

  const sections = [
    {
      title: "1. Data yang Kami Kumpulkan",
      body: `Kami mengumpulkan informasi yang Anda berikan saat mendaftar dan menggunakan layanan ${BRAND.brandName}, seperti nama lengkap, alamat email, nomor telepon, tanggal lahir, serta domisili (provinsi dan kota).`,
    },
    {
      title: "2. Penggunaan Informasi",
      body: "Data Anda digunakan untuk memproses reservasi meja dan ruang working space, mengelola saldo Poin Saya, mengirimkan kode OTP keamanan serta invoice QR Check-In, dan meningkatkan kualitas layanan kami.",
    },
    {
      title: "3. Perlindungan Data",
      body: `${BRAND.brandName} menjaga keamanan data pribadi Anda dan tidak akan menjual atau membagikan informasi pribadi kepada pihak ketiga tanpa persetujuan Anda, kecuali diwajibkan oleh hukum.`,
    },
    {
      title: "4. Hak Pengguna",
      body: "Anda dapat memperbarui informasi profil kapan saja melalui halaman Edit Profil atau menghubungi layanan pelanggan kami jika memerlukan bantuan terkait data akun Anda.",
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
