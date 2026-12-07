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

  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "Workmora").replace(
    /cin[eé]mora/gi,
    "Workmora"
  );
  const rawVenueName = venue?.name || `${brandDisplay} Hub SCBD`;
  const venueTitle = rawVenueName.replace(/cin[eé]mora/gi, "Workmora");

  const facilitiesList = String(
    venue?.facilities || "Wi-Fi 1Gbps, Specialty Coffee Bar, Monitor 4K, Printer, Soundproof Booth, Locker"
  )
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean);

  return (
    <div className="min-h-screen bg-[#FDF8F3] text-[#141414]">
      {/* Solid Minimal Header (No Glassmorphism Slop) */}
      <header className="sticky top-0 z-40 bg-[#FDF8F3] border-b border-stone-200/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-3.5">
          <Link href={localePath("/")} className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#141414] text-white text-xs font-extrabold">
              W
            </span>
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-[#141414]">
              {brandDisplay}
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-semibold text-stone-600">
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

          <div className="flex items-center gap-3">
            {currentUser ? (
              <Link
                href={localePath("/profil")}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#141414] hover:border-stone-400 transition"
              >
                <i className="fi fi-rr-user text-xs" aria-hidden="true" />
                <span>{currentUser.fullName?.split(" ")[0] || "Akun"}</span>
              </Link>
            ) : (
              <Link
                href={localePath("/login")}
                className="hidden sm:inline-flex text-xs font-semibold text-stone-700 hover:text-[#141414] px-2"
              >
                {t.login}
              </Link>
            )}

            <Link
              href={localePath("/ruang")}
              className="rounded-full bg-[#D94E32] px-4 sm:px-5 py-2 text-xs font-bold text-white hover:bg-[#c44228] transition"
            >
              {isId ? "Booking Ruang" : "Book Space"}
            </Link>
          </div>
        </div>
      </header>

      <main className="pb-28">
        {/* Centered Editorial Hero + Reference-Inspired Scene & Foreground Phone Preview */}
        <section className="relative overflow-hidden bg-[#FDF8F3]">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 pt-10 sm:pt-14 pb-8 text-center relative z-10 space-y-4">
            <h1 className="font-['Playfair_Display',Georgia,serif] text-4xl sm:text-6xl font-bold tracking-tight text-[#141414] leading-[1.06]">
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

            <p className="mx-auto max-w-md text-xs sm:text-sm text-stone-600 leading-relaxed">
              {isId
                ? `Pilih hot desk, focus pod, atau sewa seluruh ruang meeting di ${venueTitle}. Kunci meja real-time 10 menit dan langsung check-in.`
                : `Pick a hot desk, focus pod, or whole private meeting room at ${venueTitle} with real-time 10-minute lock and instant QR check-in.`}
            </p>

            {/* Tight, Intentional Primary CTA (No Boxy Oversized Slop) */}
            <div className="flex flex-col items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => router.push(localePath("/ruang"))}
                className="inline-flex items-center gap-2.5 rounded-full bg-[#141414] px-6 py-3 text-xs sm:text-sm font-bold text-white hover:bg-[#292524] transition"
              >
                <span>{isId ? "Pilih Meja atau Ruangan" : "Select Desk or Room"}</span>
                <span aria-hidden="true">→</span>
              </button>

              <Link
                href={localePath("/lokasi")}
                className="text-[11px] font-medium text-stone-500 hover:text-[#141414] transition"
              >
                {venueTitle} • {venue?.open_hours || "08:00 - 22:00 WIB"}
              </Link>
            </div>
          </div>

          {/* Wide Working Space Visual + Foreground Landscape Phone Desk-Map Preview */}
          <div className="relative mx-auto max-w-6xl px-0 sm:px-6">
            <div className="relative h-[280px] sm:h-[400px] md:h-[450px] w-full overflow-hidden sm:rounded-t-2xl border-t border-stone-200/60">
              <img
                src="/spaces/hero-workspace.jpg"
                alt={venueTitle}
                className="h-full w-full object-cover object-center"
              />
              {/* Soft warm cream top fade blending scene into hero sky */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-24 sm:h-36 bg-gradient-to-b from-[#FDF8F3] via-[#FDF8F3]/65 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#FDF8F3] to-transparent" />

              {/* Landscape Phone Mockup Echoing Reference POV */}
              <div className="absolute bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 w-[290px] sm:w-[360px] rounded-[22px] bg-[#141414] p-2 shadow-2xl border border-stone-700">
                <div className="rounded-[15px] bg-white px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#D94E32]">
                      Live Desk Map
                    </p>
                    <p className="text-xs font-extrabold text-[#141414] truncate">
                      Open Hot Desk • Meja A3 &amp; A4
                    </p>
                    <p className="text-[10px] text-stone-500">
                      Lock 10 menit • Mulai Rp45.000/sesi
                    </p>
                  </div>
                  <Link
                    href={localePath("/ruang")}
                    className="shrink-0 rounded-lg bg-[#141414] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#292524] transition"
                  >
                    Pesan
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-12 space-y-16">
          {/* Section 1: Available Workspaces */}
          <section id="ruang-tersedia" className="space-y-5">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#D94E32]">
                  {isId ? "Pilihan Ruang Kerja" : "Available Workspaces"}
                </p>
                <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-bold text-[#141414]">
                  {t.nowPlaying}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-52">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isId ? "Cari ruang..." : "Search space..."}
                    className="w-full rounded-lg border border-stone-200 bg-white px-3 py-1.5 pl-8 text-xs text-[#141414] placeholder-stone-400 focus:border-[#141414] focus:outline-none"
                  />
                  <i
                    className="fi fi-rr-search absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400 text-xs"
                    aria-hidden="true"
                  />
                </div>

                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      activeCategory === cat
                        ? "bg-[#141414] text-white"
                        : "bg-white border border-stone-200 text-stone-600 hover:border-stone-300"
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
                    className="min-w-[250px] sm:min-w-0 h-72 rounded-xl bg-stone-200/70 animate-pulse"
                  />
                ))}
              </div>
            ) : filteredAvailable.length === 0 ? (
              <div className="rounded-xl bg-white border border-stone-200 p-8 text-center space-y-3">
                <p className="text-sm font-bold text-[#141414]">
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
                  className="rounded-lg bg-[#141414] px-4 py-2 text-xs font-bold text-white"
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
                    className="snap-start shrink-0 w-[76vw] sm:w-auto group rounded-xl bg-white border border-stone-200 overflow-hidden hover:border-[#141414] transition flex flex-col"
                  >
                    <div className="relative aspect-[4/3] bg-stone-100 overflow-hidden">
                      <img
                        src={getSpaceImage(sp)}
                        alt={sp.title}
                        loading="lazy"
                        className="h-full w-full object-cover group-hover:scale-[1.03] transition duration-300"
                      />
                      <span className="absolute top-2.5 left-2.5 rounded-md bg-[#141414]/85 px-2 py-0.5 text-[10px] font-bold text-white">
                        {sp.category}
                      </span>
                      <span className="absolute bottom-2.5 right-2.5 rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-bold text-[#141414]">
                        {MODE_LABELS[sp.bookingMode] || "Per Meja"}
                      </span>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div className="space-y-1">
                        <h3 className="text-sm font-bold text-[#141414] line-clamp-1">{sp.title}</h3>
                        <p className="text-[11px] font-medium text-stone-500">
                          {sp.capacityLabel} • {sp.durationFormatted}
                        </p>
                        <p className="text-[11px] text-stone-500 line-clamp-1">{sp.amenities}</p>
                      </div>
                      <div className="pt-2.5 border-t border-stone-100 flex items-center justify-between">
                        <div>
                          <p className="text-[10px] text-stone-400">Mulai dari</p>
                          <p className="text-xs font-extrabold text-[#141414]">
                            {formatRupiah(sp.basePrice)}
                          </p>
                        </div>
                        <span className="text-[11px] font-bold text-[#D94E32] group-hover:translate-x-0.5 transition">
                          {t.buyTicket} →
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Section 2: Coming Soon Carousel (Horizontal on Mobile & Desktop) */}
          {comingSoonSpaces.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#D94E32]">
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
                    className="snap-start shrink-0 w-[64vw] sm:w-60 rounded-xl bg-white border border-stone-200 overflow-hidden hover:border-[#141414] transition"
                  >
                    <div className="relative aspect-[4/3] bg-stone-100">
                      <img
                        src={getSpaceImage(sp)}
                        alt={sp.title}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute top-2.5 left-2.5 rounded-md bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
                        {t.soonLabel}
                      </span>
                    </div>
                    <div className="p-3.5 space-y-1">
                      <h3 className="text-xs font-bold text-[#141414] line-clamp-1">{sp.title}</h3>
                      <p className="text-[11px] text-stone-500">{sp.category}</p>
                      <p className="text-[11px] font-bold text-[#141414]">{formatRupiah(sp.basePrice)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Section 3: Asymmetric Single-Venue Showcase + Zones List */}
          <section className="rounded-xl bg-white border border-stone-200 p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-4">
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#D94E32]">
                  {isId ? "1 Lokasi Flagship" : "Single Flagship Hub"}
                </p>
                <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl font-bold text-[#141414]">
                  {venueTitle}
                </h2>
                <p className="text-xs sm:text-sm text-stone-600">
                  {venue?.address || "Jl. Jend. Sudirman Kav. 52-53, SCBD, Jakarta Selatan"}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {facilitiesList.map((fac) => (
                  <span
                    key={fac}
                    className="rounded-md bg-[#FDF8F3] border border-stone-200 px-2.5 py-1 text-[11px] font-medium text-stone-700"
                  >
                    {fac}
                  </span>
                ))}
              </div>
              <Link
                href={localePath("/lokasi")}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#141414] hover:underline pt-1"
              >
                {isId ? "Lihat detail jam operasional & fasilitas →" : "View hub hours & amenities →"}
              </Link>
            </div>

            <div className="lg:col-span-6 divide-y divide-stone-200 border-t lg:border-t-0 lg:border-l border-stone-200 lg:pl-8 pt-4 lg:pt-0">
              {(rooms.length > 0
                ? rooms
                : [
                    { id: 1, name: "Zona A — Open Hot Desk", room_type: "OPEN_DESK", total_capacity: 24 },
                    { id: 2, name: "Zona B — Focus Quiet Pods", room_type: "QUIET_POD", total_capacity: 8 },
                    { id: 3, name: "Boardroom Sudirman", room_type: "MEETING_ROOM", total_capacity: 10 },
                    { id: 4, name: "Executive Private Suite", room_type: "PRIVATE_OFFICE", total_capacity: 6 },
                  ]
              ).map((rm) => (
                <div key={rm.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold text-[#141414]">{rm.name}</p>
                    <p className="text-[11px] text-stone-500">{rm.room_type}</p>
                  </div>
                  <span className="text-xs font-semibold text-stone-700 shrink-0">
                    {rm.total_capacity} meja
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Section 4: Promos (Only if promos exist) */}
          {promos.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl font-bold text-[#141414]">
                  Promo &amp; Paket Hemat
                </h2>
                <Link href={localePath("/promo")} className="text-xs font-bold text-[#D94E32] hover:underline">
                  {t.viewAll} →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {promos.map((pr) => (
                  <Link
                    key={pr.id}
                    href={localePath(`/promo/${pr.slug || pr.id}`)}
                    className="rounded-xl bg-white border border-stone-200 p-4 hover:border-[#141414] transition space-y-2"
                  >
                    <span className="inline-block rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      {pr.discount_label || pr.category}
                    </span>
                    <h3 className="text-xs font-bold text-[#141414] line-clamp-1">{pr.title}</h3>
                    <p className="text-[11px] text-stone-500 line-clamp-2">{pr.subtitle}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Footer */}
          <footer className="border-t border-stone-200 pt-8 pb-4 text-xs text-stone-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <p className="font-extrabold text-[#141414]">{brandDisplay}</p>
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
