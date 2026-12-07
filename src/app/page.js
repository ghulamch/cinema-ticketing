"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { useLang } from "@/lib/i18n";
import { BRAND, getFooterBrandDisplay } from "@/lib/brand";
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

const FALLBACK_IMAGE_BY_CATEGORY = {
  "Hot Desk": "/spaces/hot-desk.jpg",
  "Quiet Pod": "/spaces/quiet-pod.jpg",
  "Meeting Room": "/spaces/hero-workspace.jpg",
  "Private Office": "/spaces/quiet-pod.jpg",
};

function getSpaceImage(space) {
  const src = space?.posterSrc || space?.poster_src || "";
  if (src && !src.includes("poster-hotdesk") && !src.includes("poster-hunger-games")) {
    return src;
  }
  return FALLBACK_IMAGE_BY_CATEGORY[space?.category] || "/spaces/hot-desk.jpg";
}

export default function WorkspaceLandingPage() {
  const router = useRouter();
  const { lang, localePath, t } = useLang();
  const isId = lang === "id";
  const liveBrand = useLiveBrand();
  const footerBrand = getFooterBrandDisplay(liveBrand);

  const [venue, setVenue] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [availableSpaces, setAvailableSpaces] = useState([]);
  const [comingSoonSpaces, setComingSoonSpaces] = useState([]);
  const [promos, setPromos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("ALL");

  useEffect(() => {
    Promise.all([
      fetch("/api/spaces?limit=24", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/venue", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/promos", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([spacesRes, venueRes, promosRes]) => {
        if (spacesRes.success && spacesRes.data) {
          setVenue(spacesRes.data.venue || null);
          setAvailableSpaces(spacesRes.data.availableSpaces || []);
          setComingSoonSpaces(spacesRes.data.comingSoonSpaces || []);
        }
        if (venueRes.success) {
          if (venueRes.venue) setVenue(venueRes.venue);
          setRooms(venueRes.rooms || []);
        }
        if (promosRes.success) {
          setPromos((promosRes.promos || []).slice(0, 4));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(availableSpaces.map((s) => s.category).filter(Boolean)));
    return ["ALL", ...unique];
  }, [availableSpaces]);

  const filteredAvailable = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return availableSpaces.filter((s) => {
      const catMatch = activeCategory === "ALL" || s.category === activeCategory;
      const qMatch =
        !q ||
        (s.title || "").toLowerCase().includes(q) ||
        (s.category || "").toLowerCase().includes(q) ||
        (s.amenities || "").toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [availableSpaces, activeCategory, searchQuery]);

  const venueTitle = venue?.name || `${liveBrand.brandName || BRAND.brandName} Hub SCBD`;
  const totalDeskCount = rooms.reduce((sum, r) => sum + Number(r.total_capacity || 0), 0) || 48;
  const openSlotsTotal = rooms.reduce((sum, r) => sum + Number(r.open_slots || 0), 0);
  const facilitiesList = String(
    venue?.facilities || "Wi-Fi 1Gbps, Specialty Coffee Bar, Monitor 4K, Printer, Soundproof Booth, Locker"
  )
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-slate-900">
      <SiteHeader selectedCity={venueTitle} transparentAtTop={false} />

      <main className="pb-28">
        {/* 1. Architectural Split Hero Section */}
        <section className="border-b border-slate-200/80 bg-gradient-to-b from-white via-[#FAF8F5] to-[#FAF8F5]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Left Editorial Copy */}
              <div className="lg:col-span-6 space-y-5">
                <Link
                  href={localePath("/lokasi")}
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--brand-primary)]/15 bg-white px-3.5 py-1.5 text-[11px] font-bold text-[var(--brand-primary)] shadow-2xs hover:border-[var(--brand-primary)]/35 transition"
                >
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{venueTitle}</span>
                  <span className="text-slate-300">•</span>
                  <span className="text-slate-600">{venue?.open_hours || "08:00 - 22:00 WIB"}</span>
                </Link>

                <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0B1F44] leading-[1.12]">
                  {isId ? (
                    <>
                      Ruang Kerja Tenang untuk <span className="text-[#B87355]">Fokus &amp; Kolaborasi</span>
                    </>
                  ) : (
                    <>
                      Designed Workspaces for <span className="text-[#B87355]">Deep Focus &amp; Teams</span>
                    </>
                  )}
                </h1>

                <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                  {isId
                    ? "Reservasi hot desk harian, focus pod kedap suara, hingga seluruh ruang meeting dalam satu lokasi premium. Kunci meja real-time 10 menit, bayar QRIS/VA, dan langsung check-in dengan QR."
                    : "Book daily hot desks, acoustic focus pods, or whole private meeting rooms at our flagship hub with real-time 10-minute desk lock and instant QR check-in."}
                </p>

                {/* Search + Primary Actions */}
                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      className="w-full rounded-full border border-slate-300/90 bg-white px-4 py-3 pl-10 text-xs sm:text-sm text-slate-900 placeholder-slate-400 shadow-2xs focus:border-[#0B1F44] focus:outline-none"
                    />
                    <i
                      className="fi fi-rr-search absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm"
                      aria-hidden="true"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => router.push(localePath("/ruang"))}
                    className="rounded-full bg-[#0B1F44] px-6 py-3 text-xs sm:text-sm font-extrabold text-white shadow-sm hover:bg-[#132d5e] transition shrink-0"
                  >
                    {isId ? "Booking Ruang" : "Book a Space"}
                  </button>
                </div>

                {/* Trust Stats Strip */}
                <div className="grid grid-cols-3 gap-4 pt-3 border-t border-slate-200/80 max-w-md">
                  <div>
                    <p className="text-lg sm:text-xl font-extrabold text-[#0B1F44]">{rooms.length || 4}</p>
                    <p className="text-[11px] font-medium text-slate-500">
                      {isId ? "Zona Kerja" : "Work Zones"}
                    </p>
                  </div>
                  <div>
                    <p className="text-lg sm:text-xl font-extrabold text-[#0B1F44]">{totalDeskCount}+</p>
                    <p className="text-[11px] font-medium text-slate-500">
                      {isId ? "Meja & Pod" : "Desks & Pods"}
                    </p>
                  </div>
                  <div>
                    <p className="text-lg sm:text-xl font-extrabold text-[#B87355]">
                      {openSlotsTotal > 0 ? `${openSlotsTotal}` : "1 Gbps"}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">
                      {openSlotsTotal > 0
                        ? isId
                          ? "Sesi Terbuka"
                          : "Open Slots"
                        : "Fiber Wi-Fi"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Architectural Visual Showcase */}
              <div className="lg:col-span-6">
                <div className="relative rounded-3xl overflow-hidden border border-slate-200/80 bg-slate-900 shadow-xl aspect-[16/10] sm:aspect-[16/11]">
                  <img
                    src="/spaces/hero-workspace.jpg"
                    alt={venueTitle}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B1F44]/85 via-[#0B1F44]/20 to-transparent" />

                  <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-end justify-between gap-3 text-white">
                    <div>
                      <span className="inline-block rounded-full bg-[#B87355] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider mb-1.5">
                        Single-Venue Flagship
                      </span>
                      <p className="text-sm sm:text-base font-extrabold">{venueTitle}</p>
                      <p className="text-[11px] text-white/80 line-clamp-1">
                        {venue?.address || "Jl. Jend. Sudirman Kav. 52-53, SCBD, Jakarta Selatan"}
                      </p>
                    </div>
                    <Link
                      href={localePath("/lokasi")}
                      className="rounded-full bg-white/95 px-4 py-2 text-[11px] font-extrabold text-[#0B1F44] hover:bg-white transition shrink-0"
                    >
                      {isId ? "Profil Lokasi →" : "Hub Info →"}
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-8 space-y-12">
          {/* 2. Quick Utility Bar */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Link
              href={localePath("/ruang")}
              className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs hover:border-[#0B1F44] transition flex items-center gap-3"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B1F44]/10 text-[#0B1F44]">
                <i className="fi fi-rr-chair-office text-base" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-slate-900">{t.moviesLabel}</p>
                <p className="text-[11px] text-slate-500">Hot Desk &amp; Pods</p>
              </div>
            </Link>

            <Link
              href={localePath("/lokasi")}
              className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs hover:border-[#0B1F44] transition flex items-center gap-3"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#B87355]/15 text-[#B87355]">
                <i className="fi fi-rr-building text-base" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-slate-900">{t.cinemasLabel}</p>
                <p className="text-[11px] text-slate-500">1 Hub Utama</p>
              </div>
            </Link>

            <Link
              href={localePath("/promo")}
              className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs hover:border-[#0B1F44] transition flex items-center gap-3"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <i className="fi fi-rr-badge-percent text-base" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-slate-900">{t.promo}</p>
                <p className="text-[11px] text-slate-500">Diskon &amp; Cashback</p>
              </div>
            </Link>

            <Link
              href={localePath("/pesanan")}
              className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs hover:border-[#0B1F44] transition flex items-center gap-3"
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

          {/* 3. Available Workspaces (Filterable Grid on Desktop + Snap Carousel on Mobile) */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#B87355]">
                  {isId ? "Siap Dipesan Hari Ini" : "Ready to Book Today"}
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0B1F44]">
                  {t.nowPlaying}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      activeCategory === cat
                        ? "bg-[#0B1F44] text-white shadow-xs"
                        : "bg-white border border-slate-200 text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {cat === "ALL" ? (isId ? "Semua" : "All") : cat}
                  </button>
                ))}
                <Link
                  href={localePath("/ruang")}
                  className="ml-1 text-xs font-extrabold text-[#B87355] hover:underline"
                >
                  {t.seeAll} →
                </Link>
              </div>
            </div>

            {loading ? (
              <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-4 overflow-x-auto pb-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="min-w-[250px] sm:min-w-0 h-72 rounded-2xl bg-slate-200/80 animate-pulse"
                  />
                ))}
              </div>
            ) : filteredAvailable.length === 0 ? (
              <div className="rounded-3xl bg-white border border-slate-200/90 p-8 text-center space-y-3">
                <p className="text-sm font-bold text-slate-800">
                  {isId
                    ? "Belum ada ruang kerja yang sesuai dengan filter Anda."
                    : "No workspaces match your current filter."}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory("ALL");
                    setSearchQuery("");
                  }}
                  className="rounded-full bg-[#0B1F44] px-5 py-2 text-xs font-bold text-white"
                >
                  {isId ? "Reset Filter" : "Reset Filter"}
                </button>
              </div>
            ) : (
              <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-4 overflow-x-auto sm:overflow-visible snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-2">
                {filteredAvailable.map((sp) => (
                  <Link
                    key={sp.id}
                    href={localePath(`/ruang/${slugifyTitle(sp.title)}`)}
                    className="snap-start shrink-0 w-[76vw] sm:w-auto group rounded-2xl bg-white border border-slate-200/80 overflow-hidden shadow-2xs hover:shadow-md hover:border-[#0B1F44]/40 transition flex flex-col"
                  >
                    <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                      <img
                        src={getSpaceImage(sp)}
                        alt={sp.title}
                        loading="lazy"
                        className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                      />
                      <span className="absolute top-2.5 left-2.5 rounded-full bg-[#0B1F44]/90 px-2.5 py-1 text-[10px] font-bold text-white">
                        {sp.category}
                      </span>
                      <span className="absolute bottom-2.5 right-2.5 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-slate-900 shadow-xs">
                        {MODE_LABELS[sp.bookingMode] || "Per Meja"}
                      </span>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between space-y-2.5">
                      <div className="space-y-1">
                        <h3 className="text-sm font-extrabold text-slate-900 line-clamp-1">{sp.title}</h3>
                        <p className="text-[11px] font-medium text-slate-500">
                          {sp.capacityLabel} • {sp.durationFormatted}
                        </p>
                        <p className="text-[11px] text-slate-500 line-clamp-1">{sp.amenities}</p>
                      </div>
                      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between">
                        <div>
                          <p className="text-[10px] text-slate-400">Mulai dari</p>
                          <p className="text-xs font-extrabold text-[#0B1F44]">
                            {formatRupiah(sp.basePrice)}
                          </p>
                        </div>
                        <span className="rounded-full bg-[#FAF8F5] border border-slate-200 px-3 py-1 text-[11px] font-bold text-[#B87355] group-hover:bg-[#0B1F44] group-hover:text-white group-hover:border-[#0B1F44] transition">
                          {t.buyTicket} →
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* 4. How Hybrid Booking Works */}
          <section className="rounded-3xl bg-[#0B1F44] text-white p-6 sm:p-8 shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#B87355]">
                  {isId ? "Alur Reservasi Fleksibel" : "Flexible Booking Flow"}
                </p>
                <h2 className="text-lg sm:text-2xl font-extrabold">
                  {isId ? "Pesan Per Meja atau Satu Ruangan Penuh" : "Book Per Desk or Whole Private Room"}
                </h2>
              </div>
              <Link href={localePath("/ruang")} className="text-xs font-bold text-[#E6A98F] hover:underline">
                {isId ? "Mulai Booking →" : "Start Booking →"}
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-white/10 border border-white/10 p-4 space-y-1.5">
                <span className="text-xs font-extrabold text-[#E6A98F]">01. Pilih Ruang &amp; Sesi</span>
                <p className="text-sm font-bold">Hot Desk, Pod, atau Meeting Room</p>
                <p className="text-xs text-white/75">
                  Pilih kategori ruang dan sesi waktu yang tersedia di {venueTitle}.
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/10 p-4 space-y-1.5">
                <span className="text-xs font-extrabold text-[#E6A98F]">02. Kunci Meja / Ruangan</span>
                <p className="text-sm font-bold">Kunci Real-Time 10 Menit</p>
                <p className="text-xs text-white/75">
                  Pilih titik meja di denah interaktif atau aktifkan opsi Sewa Seluruh Ruangan.
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/10 p-4 space-y-1.5">
                <span className="text-xs font-extrabold text-[#E6A98F]">03. Bayar &amp; Check-In QR</span>
                <p className="text-sm font-bold">QRIS / Virtual Account Instan</p>
                <p className="text-xs text-white/75">
                  Selesaikan pembayaran dan tunjukkan QR Pass di meja resepsionis saat tiba.
                </p>
              </div>
            </div>
          </section>

          {/* 5. Coming Soon Carousel (Horizontal on Mobile & Desktop) */}
          {comingSoonSpaces.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#B87355]">
                    {isId ? "Area Baru Segera Dibuka" : "Opening Soon"}
                  </p>
                  <h2 className="text-xl font-extrabold tracking-tight text-[#0B1F44]">
                    {t.comingSoon}
                  </h2>
                </div>
                <Link
                  href={localePath("/ruang?tab=COMING_SOON")}
                  className="text-xs font-bold text-[#0B1F44] hover:underline"
                >
                  {t.viewAll} →
                </Link>
              </div>

              <div className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-2">
                {comingSoonSpaces.map((sp) => (
                  <Link
                    key={sp.id}
                    href={localePath(`/ruang/${slugifyTitle(sp.title)}`)}
                    className="snap-start shrink-0 w-[64vw] sm:w-60 rounded-2xl bg-white border border-slate-200/80 overflow-hidden shadow-2xs hover:shadow-md transition"
                  >
                    <div className="relative aspect-[4/3] bg-slate-100">
                      <img
                        src={getSpaceImage(sp)}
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
                      <p className="text-[11px] font-bold text-[#0B1F44]">{formatRupiah(sp.basePrice)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* 6. Single-Venue Facilities + Promos */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200/80 p-6 shadow-2xs space-y-4">
              <div className="space-y-1">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#B87355]">
                  {isId ? "Fasilitas Hub Utama" : "Hub Amenities"}
                </p>
                <h2 className="text-lg font-extrabold text-[#0B1F44]">{venueTitle}</h2>
                <p className="text-xs text-slate-500">
                  {venue?.address || "Jl. Jend. Sudirman Kav. 52-53, SCBD, Jakarta Selatan"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {facilitiesList.map((fac) => (
                  <span
                    key={fac}
                    className="rounded-full bg-[#FAF8F5] border border-slate-200 px-3 py-1 text-[11px] font-semibold text-slate-700"
                  >
                    {fac}
                  </span>
                ))}
              </div>
              <Link
                href={localePath("/lokasi")}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0B1F44] hover:underline"
              >
                {isId ? "Lihat detail zona & kapasitas →" : "View zone details & capacity →"}
              </Link>
            </div>

            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-[#0B1F44]">Promo &amp; Paket Hemat</h2>
                <Link href={localePath("/promo")} className="text-xs font-bold text-[#B87355] hover:underline">
                  {t.viewAll} →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {promos.map((pr) => (
                  <Link
                    key={pr.id}
                    href={localePath(`/promo/${pr.slug || pr.id}`)}
                    className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs hover:shadow-md hover:border-[#0B1F44]/30 transition space-y-2"
                  >
                    <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                      {pr.discount_label || pr.category}
                    </span>
                    <h3 className="text-xs font-extrabold text-slate-900 line-clamp-1">{pr.title}</h3>
                    <p className="text-[11px] text-slate-500 line-clamp-2">{pr.subtitle}</p>
                  </Link>
                ))}
              </div>
            </div>
          </section>

          {/* Footer */}
          <footer className="border-t border-slate-200 pt-8 pb-4 text-xs text-slate-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <p className="font-extrabold text-[#0B1F44]">{footerBrand.brandName}</p>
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
        </div>
      </main>

      <MobileBottomNav active="home" />
    </div>
  );
}
