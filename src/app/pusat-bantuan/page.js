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

  const faqs = isId
    ? [
        {
          q: `Bagaimana cara memesan tiket di ${BRAND.brandName}?`,
          a: "Pilih film yang sedang tayang, tentukan lokasi bioskop dan jam tayang, pilih kursi yang tersedia, lalu selesaikan pembayaran. E-tiket akan langsung muncul di menu Pesanan Saya.",
        },
        {
          q: "Bagaimana cara mengganti PIN akun?",
          a: "Buka halaman Profil > Keamanan akun (Ganti PIN). Sistem akan mengirimkan kode OTP 6 digit ke email Anda untuk verifikasi sebelum Anda dapat membuat PIN baru.",
        },
        {
          q: "Apakah tiket yang sudah dibeli bisa di-refund atau ubah jadwal?",
          a: "Tiket yang sudah terkonfirmasi tidak dapat dibatalkan atau diubah jadwalnya. Refund hanya berlaku jika terjadi pembatalan penayangan dari pihak bioskop.",
        },
        {
          q: "Bagaimana cara menunjukkan tiket saat masuk studio?",
          a: "Buka menu Pesanan Saya, pilih tiket aktif Anda, lalu tunjukkan kode QR atau kode booking kepada petugas di pintu masuk studio.",
        },
      ]
    : [
        {
          q: `How do I book tickets on ${BRAND.brandName}?`,
          a: "Select a now-playing movie, choose your cinema location and showtime, pick available seats, and complete payment. Your e-ticket will appear immediately under My Orders.",
        },
        {
          q: "How do I change my account PIN?",
          a: "Go to Profile > Account security (Change PIN). We will send a 6-digit OTP code to your email for verification before you can set a new PIN.",
        },
        {
          q: "Can purchased tickets be refunded or rescheduled?",
          a: "Confirmed tickets cannot be canceled or rescheduled. Refunds only apply if the cinema officially cancels the screening.",
        },
        {
          q: "How do I present my ticket at the studio entrance?",
          a: "Open My Orders, select your active ticket, and show the QR code or booking code to the staff at the studio entrance.",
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
            {isId
              ? `Pertanyaan yang sering diajukan seputar pemesanan tiket dan akun ${BRAND.brandName}.`
              : `Frequently asked questions about ticket booking and your ${BRAND.brandName} account.`}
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
