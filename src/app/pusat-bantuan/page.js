"use client";

import { useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useLang } from "@/lib/i18n";
import { BRAND, AMBIENT_BG } from "@/lib/brand";

export default function HelpCenterPage() {
  const { lang, localePath } = useLang();
  const isId = lang === "id";
  const [openIdx, setOpenIdx] = useState(0);

  const faqs = [
    {
      q: `Bagaimana cara booking meja di ${BRAND.brandName}?`,
      a: "Buka menu Booking Meja (/ruang), pilih tanggal serta jam mulai dan jam selesai, pilih lantai pada denah interaktif, klik meja/kursi yang tersedia, lalu selesaikan pembayaran. QR Check-In akan langsung muncul di menu Pesanan Saya.",
    },
    {
      q: "Bagaimana cara kerja Poin Saya?",
      a: "Setiap pembayaran non-poin yang lunas otomatis memberi poin 10% dalam Rupiah. Anda bisa mengaktifkan opsi Pakai Poin Saya saat checkout untuk memotong total sewa atau membayar penuh jika saldo mencukupi.",
    },
    {
      q: "Bagaimana cara mengganti PIN/Password akun?",
      a: "Buka halaman Profil > Keamanan akun. Sistem akan mengirimkan kode OTP 6 digit ke email Anda untuk verifikasi sebelum Anda dapat membuat PIN/Password baru.",
    },
    {
      q: "Bagaimana cara check-in saat tiba di lokasi?",
      a: "Buka menu Pesanan Saya, pilih booking aktif Anda, lalu tunjukkan kode QR Check-In atau kode booking STD-XXXXXX kepada kasir/resepsionis untuk dipindai.",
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
          / <strong className="text-slate-800">{isId ? "Pusat bantuan" : "Help center"}</strong>
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900">
            {isId ? "Pusat Bantuan" : "Help Center"}
          </h1>
          <p className="text-xs text-slate-500">
            {`Pertanyaan yang sering diajukan seputar reservasi meja, poin, dan akun ${BRAND.brandName}.`}
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={item.q}
                className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left text-xs sm:text-sm font-bold text-slate-900 hover:bg-slate-50/70 transition"
                >
                  <span>{item.q}</span>
                  <span className="text-slate-400 text-xs shrink-0">{isOpen ? "▲" : "▼"}</span>
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-xs sm:text-[13px] text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
