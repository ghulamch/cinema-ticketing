"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { useLang } from "@/lib/i18n";
import { AMBIENT_BG } from "@/lib/brand";

export default function PromoPage() {
  const { lang, localePath } = useLang();
  const isId = lang === "id";

  const [promos, setPromos] = useState([]);
  const [loading, setLoading] = useState(true);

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

  return (
    <div style={AMBIENT_BG} className="min-h-screen text-slate-900">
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

        {/* Top Promos Grid */}
        <section className="space-y-4">
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            {isId ? "Nikmati top promo kami!" : "Enjoy our top promos!"}
          </h2>

          {/* 2-Column Wide Banner Grid */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="aspect-[16/9] rounded-2xl bg-white/80 border border-slate-200 animate-pulse" />
              ))}
            </div>
          ) : promos.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
              <p className="text-sm font-bold text-slate-800">
                {isId ? "Belum ada promo tersedia" : "No promos available yet"}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {promos.map((promo) => (
                <Link
                  key={promo.id}
                  href={localePath(`/promo/${promo.slug || promo.id}`)}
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
                      <div className="h-full w-full bg-gradient-to-br from-[var(--brand-primary)] to-slate-900 p-5 flex flex-col justify-end text-white">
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
      <MobileBottomNav active="promo" />
    </div>
  );
}
