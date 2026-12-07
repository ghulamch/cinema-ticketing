"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { useLang } from "@/lib/i18n";
import { AMBIENT_BG, BRAND, getFooterBrandDisplay } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";
import { slugifyTitle } from "@/lib/slug";

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

const MODE_LABELS = {
  PER_DESK: "Per Meja",
  WHOLE_ROOM: "Seluruh Ruangan",
  HYBRID: "Per Meja / Seluruh Ruang",
};

export default function WorkspaceLandingPage() {
  const router = useRouter();
  const { lang, localePath, t } = useLang();
  const isId = lang === "id";
  const liveBrand = useLiveBrand();
  const footerBrand = getFooterBrandDisplay(liveBrand);

  const [venue, setVenue] = useState(null);
  const [availableSpaces, setAvailableSpaces] = useState([]);
  const [comingSoonSpaces, setComingSoonSpaces] = useState([]);
  const [promos, setPromos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/spaces?limit=20", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/promos", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([spacesRes, promosRes]) => {
        if (spacesRes.success && spacesRes.data) {
          setVenue(spacesRes.data.venue || null);
          setAvailableSpaces(spacesRes.data.availableSpaces || []);
          setComingSoonSpaces(spacesRes.data.comingSoonSpaces || []);
        }
        if (promosRes.success) {
          setPromos((promosRes.promos || []).slice(0, 4));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filteredAvailable = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return availableSpaces;
    return availableSpaces.filter(
      (s) =>
        (s.title || "").toLowerCase().includes(q) ||
        (s.category || "").toLowerCase().includes(q) ||
        (s.amenities || "").toLowerCase().includes(q)
    );
  }, [availableSpaces, searchQuery]);

  const venueTitle = venue?.name || `${liveBrand.brandName || BRAND.brandName} Hub SCBD`;

  return (
    <div style={AMBIENT_BG} className="min-h-screen text-slate-900">
      <SiteHeader selectedCity={venueTitle} transparentAtTop={false} />

      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-6 pb-28 space-y-10">
        {/* Hero Single-Venue Working Space Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-[var(--brand-primary)] text-white p-6 sm:p-10 shadow-lg">
          <div className="relative z-10 max-w-2xl space-y-4">
            <Link
              href={localePath("/lokasi")}
              className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-[11px] font-bold text-white/95 hover:bg-white/25 transition"
            >
              <i className="fi fi-rr-marker text-xs" aria-hidden="true" />
              <span>{venueTitle}</span>
              <span className="opacity-70">•</span>
              <span>{venue?.open_hours || "08:00 - 22:00 WIB"}</span>
            </Link>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              {t.heroTitle1 || "Ruang Kerja Produktif, Fokus & Kolaboratif"}
            </h1>

            <p className="text-xs sm:text-sm text-white/80 max-w-xl">
              {venue?.address ||
                "Pesan hot desk harian, quiet pod, atau seluruh ruang meeting dengan kunci kursi real-time dan pembayaran QRIS/VA instan."}
            </p>

            {/* Search Bar */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full rounded-full bg-white px-4 py-3 pl-10 text-xs sm:text-sm text-slate-900 placeholder-slate-400 shadow-sm focus:outline-none"
                />
                <i
                  className="fi fi-rr-search absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm"
                  aria-hidden="true"
                />
              </div>
              <button
                type="button"
                onClick={() => router.push(localePath("/ruang"))}
                className="rounded-full bg-[var(--brand-accent)] px-6 py-3 text-xs sm:text-sm font-extrabold text-white shadow-sm hover:opacity-95 transition shrink-0"
              >
                {isId ? "Lihat Semua Ruang" : "Explore Spaces"}
              </button>
            </div>
          </div>
        </section>

        {/* Quick Navigation Pills */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Link
            href={localePath("/ruang")}
            className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs hover:border-[var(--brand-primary)] transition flex items-center gap-3"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]">
              <i className="fi fi-rr-chair-office text-base" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-slate-900">{t.moviesLabel}</p>
              <p className="text-[11px] text-slate-500">Hot Desk & Pods</p>
            </div>
          </Link>

          <Link
            href={localePath("/lokasi")}
            className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs hover:border-[var(--brand-primary)] transition flex items-center gap-3"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <i className="fi fi-rr-building text-base" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-slate-900">{t.cinemasLabel}</p>
              <p className="text-[11px] text-slate-500">1 Hub Utama</p>
            </div>
          </Link>

          <Link
            href={localePath("/promo")}
            className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs hover:border-[var(--brand-primary)] transition flex items-center gap-3"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <i className="fi fi-rr-badge-percent text-base" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-slate-900">{t.promo}</p>
              <p className="text-[11px] text-slate-500">Diskon & Cashback</p>
            </div>
          </Link>

          <Link
            href={localePath("/pesanan")}
            className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs hover:border-[var(--brand-primary)] transition flex items-center gap-3"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <i className="fi fi-rr-qr-scan text-base" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-slate-900">{t.myOrders}</p>
              <p className="text-[11px] text-slate-500">Pass QR Check-In</p>
            </div>
          </Link>
        </section>

        {/* Section 1: Ruang Tersedia (Carousel on Mobile + Grid on Desktop) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900">
              {t.nowPlaying}
            </h2>
            <Link
              href={localePath("/ruang")}
              className="text-xs font-bold text-[var(--brand-primary)] hover:underline"
            >
              {t.seeAll} →
            </Link>
          </div>

          {loading ? (
            <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-4 overflow-x-auto pb-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="min-w-[240px] sm:min-w-0 h-72 rounded-2xl bg-slate-200 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-4 overflow-x-auto sm:overflow-visible snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-2">
              {filteredAvailable.map((sp) => (
                <Link
                  key={sp.id}
                  href={localePath(`/ruang/${slugifyTitle(sp.title)}`)}
                  className="snap-start shrink-0 w-[72vw] sm:w-auto group rounded-2xl bg-white border border-slate-200/80 overflow-hidden shadow-2xs hover:shadow-md transition flex flex-col"
                >
                  <div className="relative h-44 bg-slate-100 overflow-hidden">
                    <img
                      src={sp.posterSrc || "/poster-hotdesk.jpg"}
                      alt={sp.title}
                      loading="lazy"
                      className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                    />
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-slate-900/85 px-2.5 py-1 text-[10px] font-bold text-white">
                      {sp.category}
                    </span>
                    <span className="absolute bottom-2.5 right-2.5 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-slate-900">
                      {MODE_LABELS[sp.bookingMode] || "Per Meja"}
                    </span>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900 line-clamp-1">{sp.title}</h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {sp.capacityLabel} • {sp.durationFormatted}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-xs font-extrabold text-[var(--brand-primary)]">
                        {formatRupiah(sp.basePrice)}
                      </span>
                      <span className="text-[11px] font-bold text-[var(--brand-accent)]">
                        {t.buyTicket} →
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Section 2: Segera Hadir (Horizontal Carousel on Mobile & Desktop) */}
        {comingSoonSpaces.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900">
                {t.comingSoon}
              </h2>
              <Link
                href={localePath("/ruang?tab=COMING_SOON")}
                className="text-xs font-bold text-[var(--brand-primary)] hover:underline"
              >
                {t.viewAll} →
              </Link>
            </div>

            <div className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-2">
              {comingSoonSpaces.map((sp) => (
                <Link
                  key={sp.id}
                  href={localePath(`/ruang/${slugifyTitle(sp.title)}`)}
                  className="snap-start shrink-0 w-[62vw] sm:w-56 rounded-2xl bg-white border border-slate-200/80 overflow-hidden shadow-2xs hover:shadow-md transition"
                >
                  <div className="relative h-40 bg-slate-100">
                    <img
                      src={sp.posterSrc || "/poster-hotdesk.jpg"}
                      alt={sp.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                      {t.soonLabel}
                    </span>
                  </div>
                  <div className="p-3.5 space-y-1">
                    <h3 className="text-xs font-extrabold text-slate-900 line-clamp-1">{sp.title}</h3>
                    <p className="text-[11px] text-slate-500">{sp.category}</p>
                    <p className="text-[11px] font-bold text-[var(--brand-primary)]">
                      {formatRupiah(sp.basePrice)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Section 3: Promos */}
        {promos.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900">
                Promo & Paket Hemat
              </h2>
              <Link href={localePath("/promo")} className="text-xs font-bold text-[var(--brand-primary)] hover:underline">
                {t.viewAll} →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {promos.map((pr) => (
                <Link
                  key={pr.id}
                  href={localePath(`/promo/${pr.slug || pr.id}`)}
                  className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs hover:shadow-md transition space-y-2"
                >
                  <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                    {pr.discount_label || pr.category}
                  </span>
                  <h3 className="text-xs font-extrabold text-slate-900 line-clamp-2">{pr.title}</h3>
                  <p className="text-[11px] text-slate-500 line-clamp-2">{pr.subtitle}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Footer */}
        <footer className="border-t border-slate-200 pt-8 pb-4 text-xs text-slate-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <p className="font-extrabold text-slate-800">{footerBrand.brandName}</p>
            <p>{footerBrand.taglineId}</p>
            <p>{footerBrand.copyright}</p>
          </div>
          <div className="flex flex-wrap gap-4 font-semibold">
            <Link href={localePath("/lokasi")} className="hover:text-slate-900">
              {t.cinemasLabel}
            </Link>
            <Link href={localePath("/ruang")} className="hover:text-slate-900">
              {t.moviesLabel}
            </Link>
            <Link href={localePath("/pusat-bantuan")} className="hover:text-slate-900">
              {t.helpCenter}
            </Link>
            <Link href={localePath("/syarat-penggunaan")} className="hover:text-slate-900">
              {t.terms}
            </Link>
            <Link href={localePath("/kebijakan-privasi")} className="hover:text-slate-900">
              {t.privacyPolicy}
            </Link>
          </div>
        </footer>
      </main>

      <MobileBottomNav active="home" />
    </div>
  );
}
