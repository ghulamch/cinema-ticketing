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

  return (
    <div className="min-h-screen bg-gradient-to-br from-white via-[#F5FAFB] to-[#E6F4F6] text-slate-900">
      <SiteHeader />

      <main className="mx-auto max-w-5xl px-4 sm:px-6 pt-8 pb-24 space-y-8">
        {/* Breadcrumb */}
        <div className="text-xs text-slate-500">
          <Link href={localePath("/")} className="hover:underline">
            {isId ? "Beranda" : "Home"}
          </Link>{" "}
          / <strong className="text-slate-800">Promo</strong>
        </div>

        {/* Page Title */}
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Promo
        </h1>

        {/* Section 1: Promo menarik untuk kamu (Horizontal Carousel) */}
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            {isId ? "Promo menarik untuk kamu" : "Featured promos for you"}
          </h2>

          {loading ? (
            <div className="flex gap-4 overflow-hidden">
              {[1, 2].map((n) => (
                <div key={n} className="h-44 w-80 shrink-0 rounded-2xl bg-white/80 border border-slate-200 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory">
              {promos.map((promo) => (
                <Link
                  key={`featured-${promo.id}`}
                  href={localePath(`/promo/${promo.id}`)}
                  className="group relative block w-[82%] sm:w-[46%] lg:w-[42%] shrink-0 snap-start overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-900 shadow-xs hover:shadow-md transition-all"
                >
                  <div className="aspect-[16/9] w-full overflow-hidden">
                    {promo.image_url ? (
                      <img
                        src={promo.image_url}
                        alt={promo.title}
                        className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-[#0E8A78] to-slate-900 p-5 flex flex-col justify-end text-white">
                        <span className="text-xs font-bold uppercase text-amber-300">{promo.discount_label}</span>
                        <span className="text-base font-extrabold">{promo.title}</span>
                      </div>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Section 2: Nikmati top promo kami! */}
        <section className="space-y-4">
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            {isId ? "Nikmati top promo kami!" : "Enjoy our top promos!"}
          </h2>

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
                      ? "Hanya di c.polos"
                      : "Only on c.polos"
                    : cat === "F&B"
                      ? isId
                        ? "Hanya di outlet"
                        : "At outlet only"
                      : cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                    active
                      ? "bg-slate-900 text-white shadow-xs"
                      : "bg-white text-slate-700 border border-slate-300/80 hover:border-slate-400"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* 2-Column Wide Banner Grid */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="aspect-[16/9] rounded-2xl bg-white/80 border border-slate-200 animate-pulse" />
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {filteredPromos.map((promo) => (
                <Link
                  key={promo.id}
                  href={localePath(`/promo/${promo.id}`)}
                  className="group block overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-900 shadow-xs hover:shadow-md transition-all"
                >
                  <div className="aspect-[16/9] w-full overflow-hidden">
                    {promo.image_url ? (
                      <img
                        src={promo.image_url}
                        alt={promo.title}
                        className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-[#0E8A78] to-slate-900 p-5 flex flex-col justify-end text-white">
                        <span className="text-xs font-bold uppercase text-amber-300">{promo.discount_label}</span>
                        <span className="text-base font-extrabold">{promo.title}</span>
                      </div>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
