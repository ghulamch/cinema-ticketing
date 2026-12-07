"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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

  const [currentUser, setCurrentUser] = useState(null);
  const [venue, setVenue] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [availableSpaces, setAvailableSpaces] = useState([]);
  const [comingSoonSpaces, setComingSoonSpaces] = useState([]);
  const [promos, setPromos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("ALL");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
      if (raw) {
        try {
          setCurrentUser(JSON.parse(raw));
        } catch {
          // Ignore
        }
      }
    }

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
  const facilitiesList = String(
    venue?.facilities || "Wi-Fi 1Gbps, Specialty Coffee Bar, Monitor 4K, Printer, Soundproof Booth, Locker"
  )
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean);

  return (
    <div className="min-h-screen bg-[#FDF8F3] text-[#141414]">
      {/* Reference-Inspired Minimal Top Navigation */}
      <header className="sticky top-0 z-40 bg-[#FDF8F3]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-4">
          {/* Brand */}
          <Link href={localePath("/")} className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#141414] text-white text-xs font-extrabold">
              W
            </span>
            <span className="text-lg font-extrabold tracking-tight text-[#141414]">
              {liveBrand.brandName || BRAND.brandName}
            </span>
          </Link>

          {/* Center Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-xs font-semibold text-slate-700">
            <a href="#cara-kerja" className="hover:text-[#141414] transition">
              {isId ? "Cara kerja" : "How it works"}
            </a>
            <a href="#ruang-tersedia" className="hover:text-[#141414] transition">
              {isId ? "Ruang & meja" : "Spaces"}
            </a>
            <Link href={localePath("/lokasi")} className="hover:text-[#141414] transition">
              {isId ? "Lokasi hub" : "Location"}
            </Link>
            <Link href={localePath("/promo")} className="hover:text-[#141414] transition">
              {t.promo}
            </Link>
            {currentUser && (
              <Link href={localePath("/pesanan")} className="hover:text-[#141414] transition">
                {t.myOrders}
              </Link>
            )}
          </nav>

          {/* Right Pill CTA */}
          <div className="flex items-center gap-2.5">
            {currentUser ? (
              <Link
                href={localePath("/profil")}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-300/80 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-800 hover:border-slate-500 transition"
              >
                <i className="fi fi-rr-user text-xs" aria-hidden="true" />
                <span>{currentUser.fullName?.split(" ")[0] || "Akun"}</span>
              </Link>
            ) : (
              <Link
                href={localePath("/login")}
                className="hidden sm:inline-flex text-xs font-bold text-slate-700 hover:text-[#141414] px-2"
              >
                {t.login}
              </Link>
            )}

            <Link
              href={localePath("/ruang")}
              className="rounded-full bg-gradient-to-b from-[#EE6A4B] to-[#D94E32] px-4 sm:px-5 py-2 text-xs font-bold text-white shadow-[0_6px_16px_rgba(217,78,50,0.28)] hover:brightness-105 transition"
            >
              {isId ? "Booking Ruang" : "Book Space"}
            </Link>
          </div>
        </div>
      </header>

      <main className="pb-28">
        {/* Hero Section Matching Reference Composition */}
        <section className="relative overflow-hidden bg-gradient-to-b from-[#FDF8F3] via-[#FBF3EA] to-[#F7ECE0]">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 pt-8 sm:pt-14 pb-8 text-center relative z-10 space-y-5">
            <h1 className="font-['Playfair_Display',Georgia,serif] text-4xl sm:text-6xl font-bold tracking-tight text-[#141414] leading-[1.08]">
              {isId ? (
                <>
                  Booking ruang kerja
                  <br />
                  dalam 60 detik.
                </>
              ) : (
                <>
                  Book your workspace
                  <br />
                  in 60 seconds.
                </>
              )}
            </h1>

            <p className="mx-auto max-w-lg text-xs sm:text-sm text-slate-600 leading-relaxed">
              {isId
                ? `Pilih hot desk, focus pod, atau sewa seluruh ruang meeting di ${venueTitle}. Kunci meja real-time 10 menit, bayar QRIS/VA, dan langsung check-in.`
                : `Pick a hot desk, focus pod, or whole private meeting room at ${venueTitle}. Real-time 10-minute desk lock with instant QR check-in.`}
            </p>

            {/* Centered Dark Action Pill (like reference CTA card) */}
            <div className="flex flex-col items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => router.push(localePath("/ruang"))}
                className="inline-flex items-center gap-3.5 rounded-2xl bg-[#121212] px-5 py-3 text-left text-white shadow-[0_14px_30px_rgba(18,18,18,0.22)] hover:bg-[#1f1f1f] transition group"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#121212] shrink-0">
                  <i className="fi fi-rr-qr-scan text-lg leading-none" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-xs sm:text-sm font-extrabold">
                    {isId ? "Pilih Meja atau Ruangan" : "Select Desk or Room"}
                  </span>
                  <span className="block text-[11px] text-white/70">
                    {venueTitle} • {venue?.open_hours || "08:00 - 22:00 WIB"}
                  </span>
                </span>
                <span className="pl-1 text-white/70 group-hover:translate-x-0.5 transition">→</span>
              </button>

              <Link
                href={localePath("/lokasi")}
                className="text-[11px] font-bold text-slate-600 hover:text-[#141414] transition"
              >
                {isId ? "Lihat detail lokasi & fasilitas hub →" : "View hub location & facilities →"}
              </Link>
            </div>
          </div>

          {/* Full-Bleed Working Space Visual Blending Seamlessly Into Warm Sky */}
          <div className="relative mx-auto max-w-6xl px-0 sm:px-6 -mt-2 sm:-mt-4">
            <div className="relative h-[260px] sm:h-[380px] md:h-[440px] w-full overflow-hidden sm:rounded-t-3xl">
              <img
                src="/spaces/hero-workspace.jpg"
                alt={venueTitle}
                className="h-full w-full object-cover object-center"
              />
              {/* Soft top fade blending into the cream background just like reference */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-24 sm:h-32 bg-gradient-to-b from-[#F8EFE5] via-[#F8EFE5]/60 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#FDF8F3] to-transparent" />
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-10 space-y-14">
          {/* Section 1: Available Workspaces */}
          <section id="ruang-tersedia" className="space-y-5">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D94E32]">
                  {isId ? "Pilihan Ruang Kerja" : "Available Workspaces"}
                </p>
                <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-bold text-[#141414]">
                  {t.nowPlaying}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-56">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isId ? "Cari ruang..." : "Search space..."}
                    className="w-full rounded-full border border-slate-200 bg-white px-3.5 py-1.5 pl-8 text-xs text-slate-800 placeholder-slate-400 focus:border-[#141414] focus:outline-none"
                  />
                  <i
                    className="fi fi-rr-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"
                    aria-hidden="true"
                  />
                </div>

                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      activeCategory === cat
                        ? "bg-[#141414] text-white shadow-xs"
                        : "bg-white border border-slate-200 text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {cat === "ALL" ? (isId ? "Semua" : "All") : cat}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-4 overflow-x-auto pb-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="min-w-[250px] sm:min-w-0 h-72 rounded-2xl bg-stone-200/80 animate-pulse"
                  />
                ))}
              </div>
            ) : filteredAvailable.length === 0 ? (
              <div className="rounded-3xl bg-white border border-stone-200 p-8 text-center space-y-3">
                <p className="text-sm font-bold text-slate-800">
                  {isId
                    ? "Belum ada ruang kerja yang cocok dengan filter."
                    : "No workspaces match your current filter."}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory("ALL");
                    setSearchQuery("");
                  }}
                  className="rounded-full bg-[#141414] px-5 py-2 text-xs font-bold text-white"
                >
                  Reset Filter
                </button>
              </div>
            ) : (
              <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-4 overflow-x-auto sm:overflow-visible snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-2">
                {filteredAvailable.map((sp) => (
                  <Link
                    key={sp.id}
                    href={localePath(`/ruang/${slugifyTitle(sp.title)}`)}
                    className="snap-start shrink-0 w-[76vw] sm:w-auto group rounded-2xl bg-white border border-stone-200/90 overflow-hidden shadow-2xs hover:shadow-md hover:border-[#141414]/40 transition flex flex-col"
                  >
                    <div className="relative aspect-[4/3] bg-stone-100 overflow-hidden">
                      <img
                        src={getSpaceImage(sp)}
                        alt={sp.title}
                        loading="lazy"
                        className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                      />
                      <span className="absolute top-2.5 left-2.5 rounded-full bg-[#141414]/85 px-2.5 py-1 text-[10px] font-bold text-white">
                        {sp.category}
                      </span>
                      <span className="absolute bottom-2.5 right-2.5 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-[#141414] shadow-xs">
                        {MODE_LABELS[sp.bookingMode] || "Per Meja"}
                      </span>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between space-y-2.5">
                      <div className="space-y-1">
                        <h3 className="text-sm font-extrabold text-[#141414] line-clamp-1">{sp.title}</h3>
                        <p className="text-[11px] font-medium text-slate-500">
                          {sp.capacityLabel} • {sp.durationFormatted}
                        </p>
                        <p className="text-[11px] text-slate-500 line-clamp-1">{sp.amenities}</p>
                      </div>
                      <div className="pt-2.5 border-t border-stone-100 flex items-center justify-between">
                        <div>
                          <p className="text-[10px] text-slate-400">Mulai dari</p>
                          <p className="text-xs font-extrabold text-[#141414]">
                            {formatRupiah(sp.basePrice)}
                          </p>
                        </div>
                        <span className="rounded-full bg-[#FDF8F3] border border-stone-200 px-3 py-1 text-[11px] font-bold text-[#D94E32] group-hover:bg-[#141414] group-hover:text-white group-hover:border-[#141414] transition">
                          {t.buyTicket} →
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Section 2: How It Works */}
          <section id="cara-kerja" className="rounded-3xl bg-[#141414] text-white p-6 sm:p-9 shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#EE6A4B]">
                  {isId ? "Alur Booking Hybrid" : "Hybrid Booking Flow"}
                </p>
                <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-bold">
                  {isId ? "Per meja atau satu ruangan penuh" : "Per desk or whole private room"}
                </h2>
              </div>
              <Link href={localePath("/ruang")} className="text-xs font-bold text-[#EE6A4B] hover:underline">
                {isId ? "Lihat semua ruang →" : "Browse all spaces →"}
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-white/10 border border-white/10 p-5 space-y-1.5">
                <span className="text-xs font-extrabold text-[#EE6A4B]">01. Pilih Ruang &amp; Jam</span>
                <p className="text-sm font-bold">Hot Desk, Quiet Pod, atau Meeting Room</p>
                <p className="text-xs text-white/75">
                  Cek ketersediaan slot secara real-time di {venueTitle}.
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/10 p-5 space-y-1.5">
                <span className="text-xs font-extrabold text-[#EE6A4B]">02. Kunci Meja / Ruangan</span>
                <p className="text-sm font-bold">Hold 10 Menit Anti-Bentrok</p>
                <p className="text-xs text-white/75">
                  Pilih titik meja di denah interaktif atau aktifkan opsi Sewa Seluruh Ruangan.
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/10 p-5 space-y-1.5">
                <span className="text-xs font-extrabold text-[#EE6A4B]">03. Bayar &amp; Scan QR</span>
                <p className="text-sm font-bold">QRIS / Virtual Account Instan</p>
                <p className="text-xs text-white/75">
                  Tunjukkan QR Pass di meja resepsionis saat check-in.
                </p>
              </div>
            </div>
          </section>

          {/* Section 3: Coming Soon Carousel (Horizontal on Mobile & Desktop) */}
          {comingSoonSpaces.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D94E32]">
                    {isId ? "Area Baru Segera Dibuka" : "Opening Soon"}
                  </p>
                  <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl font-bold text-[#141414]">
                    {t.comingSoon}
                  </h2>
                </div>
                <Link
                  href={localePath("/ruang?tab=COMING_SOON")}
                  className="text-xs font-bold text-[#141414] hover:underline"
                >
                  {t.viewAll} →
                </Link>
              </div>

              <div className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-2">
                {comingSoonSpaces.map((sp) => (
                  <Link
                    key={sp.id}
                    href={localePath(`/ruang/${slugifyTitle(sp.title)}`)}
                    className="snap-start shrink-0 w-[64vw] sm:w-60 rounded-2xl bg-white border border-stone-200/90 overflow-hidden shadow-2xs hover:shadow-md transition"
                  >
                    <div className="relative aspect-[4/3] bg-stone-100">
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
                      <h3 className="text-xs font-extrabold text-[#141414] line-clamp-1">{sp.title}</h3>
                      <p className="text-[11px] text-slate-500">{sp.category}</p>
                      <p className="text-[11px] font-bold text-[#141414]">{formatRupiah(sp.basePrice)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Section 4: Single-Venue Hub + Promos */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 rounded-3xl bg-white border border-stone-200/90 p-6 shadow-2xs space-y-4">
              <div className="space-y-1">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D94E32]">
                  {isId ? "1 Lokasi Utama" : "Single Flagship Hub"}
                </p>
                <h2 className="font-['Playfair_Display',Georgia,serif] text-xl font-bold text-[#141414]">
                  {venueTitle}
                </h2>
                <p className="text-xs text-slate-500">
                  {venue?.address || "Jl. Jend. Sudirman Kav. 52-53, SCBD, Jakarta Selatan"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {facilitiesList.map((fac) => (
                  <span
                    key={fac}
                    className="rounded-full bg-[#FDF8F3] border border-stone-200 px-3 py-1 text-[11px] font-semibold text-slate-700"
                  >
                    {fac}
                  </span>
                ))}
              </div>
              <Link
                href={localePath("/lokasi")}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#141414] hover:underline"
              >
                {isId ? `Lihat ${rooms.length || 4} zona & kapasitas →` : "View zones & capacity →"}
              </Link>
            </div>

            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-['Playfair_Display',Georgia,serif] text-xl font-bold text-[#141414]">
                  Promo &amp; Paket Hemat
                </h2>
                <Link href={localePath("/promo")} className="text-xs font-bold text-[#D94E32] hover:underline">
                  {t.viewAll} →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {promos.map((pr) => (
                  <Link
                    key={pr.id}
                    href={localePath(`/promo/${pr.slug || pr.id}`)}
                    className="rounded-2xl bg-white border border-stone-200/90 p-4 shadow-2xs hover:shadow-md hover:border-[#141414]/30 transition space-y-2"
                  >
                    <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                      {pr.discount_label || pr.category}
                    </span>
                    <h3 className="text-xs font-extrabold text-[#141414] line-clamp-1">{pr.title}</h3>
                    <p className="text-[11px] text-slate-500 line-clamp-2">{pr.subtitle}</p>
                  </Link>
                ))}
              </div>
            </div>
          </section>

          {/* Footer */}
          <footer className="border-t border-stone-200 pt-8 pb-4 text-xs text-slate-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <p className="font-extrabold text-[#141414]">{footerBrand.brandName}</p>
              <p>{footerBrand.taglineId}</p>
              <p>{footerBrand.copyright}</p>
            </div>
            <div className="flex flex-wrap gap-4 font-semibold">
              <Link href={localePath("/lokasi")} className="hover:text-[#141414]">
                {t.cinemasLabel}
              </Link>
              <Link href={localePath("/ruang")} className="hover:text-[#141414]">
                {t.moviesLabel}
              </Link>
              <Link href={localePath("/pusat-bantuan")} className="hover:text-[#141414]">
                {t.helpCenter}
              </Link>
              <Link href={localePath("/syarat-penggunaan")} className="hover:text-[#141414]">
                {t.terms}
              </Link>
              <Link href={localePath("/kebijakan-privasi")} className="hover:text-[#141414]">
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
