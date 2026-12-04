"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useLang } from "@/lib/i18n";

const CATEGORIES = ["Semua", "Tiket", "F&B", "Bank & E-Wallet", "Member"];

export default function PromoPage() {
  const { lang, localePath } = useLang();
  const isId = lang === "id";

  const [promos, setPromos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("Semua");
  const [copiedId, setCopiedId] = useState(null);
  const [activePromo, setActivePromo] = useState(null);

  useEffect(() => {
    let active = true;
    fetch("/api/promos")
      .then((r) => r.json())
      .then((data) => {
        if (active && data.success) {
          setPromos(data.promos || []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredPromos = useMemo(() => {
    if (selectedCategory === "Semua") return promos;
    return promos.filter((p) => (p.category || "Tiket") === selectedCategory);
  }, [promos, selectedCategory]);

  function copyCode(promo) {
    if (!promo.code) return;
    navigator.clipboard?.writeText(promo.code);
    setCopiedId(promo.id);
    setTimeout(() => setCopiedId(null), 1600);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-white via-[#F5FAFB] to-[#E6F4F6] text-slate-900">
      <SiteHeader />

      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-8 pb-24 space-y-8">
        {/* Breadcrumb */}
        <div className="text-xs text-slate-500">
          <Link href={localePath("/")} className="hover:underline">
            {isId ? "Beranda" : "Home"}
          </Link>{" "}
          / <strong className="text-slate-800">Promo</strong>
        </div>

        {/* Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#0E8A78] p-6 sm:p-10 text-white shadow-lg">
          <div className="relative z-10 max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300 backdrop-blur-xs">
              <i className="fi fi-rr-badge-percent text-xs leading-none" aria-hidden="true" />
              {isId ? "Penawaran Spesial Cinépolos" : "Cinépolos Special Offers"}
            </span>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              {isId ? "Promo & Cashback Pilihan" : "Exclusive Promos & Cashback"}
            </h1>
            <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed">
              {isId
                ? "Nikmati berbagai diskon tiket bioskop, paket c.snack hemat, hingga cashback pembayaran digital setiap hari."
                : "Enjoy movie ticket discounts, c.snack combo deals, and digital payment cashback every day."}
            </p>
          </div>
          <div className="pointer-events-none absolute -right-12 -bottom-12 h-56 w-56 rounded-full bg-amber-400/20 blur-3xl" />
        </section>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            const label =
              cat === "Semua"
                ? isId
                  ? "Semua"
                  : "All"
                : cat === "Tiket"
                  ? isId
                    ? "Tiket"
                    : "Tickets"
                  : cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                  active
                    ? "bg-slate-900 text-white shadow-xs"
                    : "bg-white text-slate-600 border border-slate-200 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Promo Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-64 rounded-2xl bg-white/80 border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : filteredPromos.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
            <p className="text-sm font-bold text-slate-800">
              {isId ? "Belum ada promo di kategori ini" : "No promos in this category yet"}
            </p>
            <p className="text-xs text-slate-500">
              {isId ? "Cek kategori lainnya atau kembali lagi nanti." : "Check other categories or come back later."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredPromos.map((promo) => (
              <article
                key={promo.id}
                className="group flex flex-col justify-between rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-xs hover:shadow-md transition-all"
              >
                <div>
                  {/* Top visual header */}
                  <div className="relative h-32 bg-gradient-to-br from-[#0E8A78] via-[#0B6B5D] to-slate-900 p-4 flex flex-col justify-between text-white">
                    {promo.image_url && (
                      <img
                        src={promo.image_url}
                        alt={promo.title}
                        className="absolute inset-0 h-full w-full object-cover opacity-35"
                      />
                    )}
                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <span className="rounded-full bg-white/20 backdrop-blur-xs px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                        {promo.category || "Tiket"}
                      </span>
                      {promo.discount_label && (
                        <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                          {promo.discount_label}
                        </span>
                      )}
                    </div>
                    <h2 className="relative z-10 text-base font-extrabold leading-snug line-clamp-2">
                      {promo.title}
                    </h2>
                  </div>

                  {/* Body */}
                  <div className="p-4 space-y-2">
                    {promo.subtitle && (
                      <p className="text-xs font-semibold text-slate-800 line-clamp-2">
                        {promo.subtitle}
                      </p>
                    )}
                    {promo.description && (
                      <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                        {promo.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Footer */}
                <div className="px-4 pb-4 pt-2 space-y-3 border-t border-slate-100">
                  {promo.code && (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 border border-dashed border-slate-300 px-3 py-2">
                      <span className="text-xs font-extrabold tracking-wider text-slate-900 truncate">
                        {promo.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyCode(promo)}
                        className="shrink-0 rounded-full bg-slate-900 px-3 py-1 text-[10px] font-bold text-white hover:bg-slate-800 transition"
                      >
                        {copiedId === promo.id
                          ? isId
                            ? "Tersalin!"
                            : "Copied!"
                          : isId
                            ? "Salin"
                            : "Copy"}
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {promo.valid_until
                        ? `${isId ? "Berlaku s/d" : "Valid until"} ${promo.valid_until}`
                        : isId
                          ? "Promo terbatas"
                          : "Limited offer"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActivePromo(promo)}
                      className="font-bold text-[#0E8A78] hover:underline"
                    >
                      {isId ? "Lihat Detail →" : "View Details →"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {/* Detail Modal */}
      {activePromo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setActivePromo(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-block rounded-full bg-[#E6EFF0] px-2.5 py-0.5 text-[10px] font-bold text-[#0E8A78] mb-1.5">
                  {activePromo.category || "Tiket"}
                </span>
                <h3 className="text-lg font-extrabold text-slate-900">{activePromo.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePromo(null)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500"
              >
                ✕
              </button>
            </div>

            {activePromo.description && (
              <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                {activePromo.description}
              </p>
            )}

            {activePromo.terms && (
              <div className="rounded-xl bg-slate-50 p-3.5 space-y-1">
                <p className="text-[11px] font-bold text-slate-800">
                  {isId ? "Syarat & Ketentuan:" : "Terms & Conditions:"}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">{activePromo.terms}</p>
              </div>
            )}

            {activePromo.code && (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-900 text-white px-4 py-2.5">
                <span className="text-xs font-extrabold tracking-widest">{activePromo.code}</span>
                <button
                  type="button"
                  onClick={() => copyCode(activePromo)}
                  className="rounded-full bg-amber-400 px-3 py-1 text-[11px] font-bold text-slate-950"
                >
                  {copiedId === activePromo.id
                    ? isId
                      ? "Tersalin!"
                      : "Copied!"
                    : isId
                      ? "Salin Kode"
                      : "Copy Code"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
