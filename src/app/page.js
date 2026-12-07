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

const FACILITIES = [
  {
    icon: "fi-rr-clock",
    title: "08:00 - 22:00 WIB",
    desc: "Jam operasional yang dirancang untuk mendukung produktivitas Anda sepanjang hari.",
    acBadge: false,
  },
  {
    icon: "fi-rr-wifi",
    title: "High Speed WiFi",
    desc: "Tersedia WiFi kecepatan tinggi 1Gbps yang meningkatkan efisiensi pekerjaan dan meeting online.",
    acBadge: false,
  },
  {
    icon: "fi-rr-print",
    title: "Free Printing",
    desc: "Kami menyediakan layanan printing gratis untuk dokumen penting yang Anda butuhkan.",
    acBadge: false,
  },
  {
    icon: "fi-rr-cup-straw-alt",
    title: "Free Flow",
    desc: "Air minum gratis yang dapat diisi ulang tersedia kapan saja selama sesi coworking Anda.",
    acBadge: false,
  },
  {
    icon: "fi-rr-smoking",
    title: "Smoking Indoor",
    desc: "Tersedia ruangan khusus ber-AC bagi Anda yang ingin bekerja sambil merokok dengan nyaman.",
    acBadge: true,
  },
  {
    icon: "fi-rr-ban",
    title: "No-Smoking Indoor",
    desc: "Tersedia juga zona fokus bebas asap rokok bagi Anda yang menginginkan udara segar.",
    acBadge: true,
  },
  {
    icon: "fi-rr-mosque",
    title: "Musholla",
    desc: "Jangan lupakan beribadah ketika bekerja. Kami menyediakan musholla yang bersih dan nyaman.",
    acBadge: false,
  },
  {
    icon: "fi-rr-snowflake",
    title: "Fresh AC",
    desc: "Dilengkapi pendingin ruangan di berbagai sudut untuk menciptakan suasana sejuk dan fokus.",
    acBadge: false,
  },
];

const DEFAULT_SPACE_TYPES = [
  {
    id: "individual-desk",
    title: "Individual Desk",
    subtitle: "Sendirian aja tapi nyaman!",
    capacity: "1 Orang",
    priceLabel: "Rp 45.000",
    unitLabel: "/sesi /desk",
    image: "/spaces/quiet-pod.jpg",
  },
  {
    id: "group-desk",
    title: "Group Desk",
    subtitle: "Sendirian boleh, bareng-bareng juga boleh.",
    capacity: "1 - 12 Orang",
    priceLabel: "Rp 45.000",
    unitLabel: "/sesi /desk",
    image: "/spaces/hot-desk.jpg",
  },
  {
    id: "study-room",
    title: "Study Room",
    subtitle: "Ruang privat untuk berkelompok, meeting, les privat, dll.",
    capacity: "1 - 11 Orang",
    priceLabel: "Rp 175.000",
    unitLabel: "/sesi /ruangan",
    image: "/spaces/hero-workspace.jpg",
  },
  {
    id: "collaborate-room",
    title: "Collaborate Room",
    subtitle: "Ruang privat untuk kegiatan produktif skala besar.",
    capacity: "1 - 23 Orang",
    priceLabel: "Rp 350.000",
    unitLabel: "/sesi /ruangan",
    image: "/spaces/hero-workspace.jpg",
  },
];

const FAQ_ITEMS = [
  {
    q: "Apakah bisa pesan per meja saja atau harus satu ruangan penuh?",
    a: "Keduanya bisa. Untuk area terbuka seperti Individual Desk atau Group Desk Anda bisa memilih meja tertentu di denah. Untuk Study Room dan Collaborate Room tersedia opsi sewa seluruh ruangan secara privat.",
  },
  {
    q: "Bagaimana cara kerja sistem poin?",
    a: "Setiap transaksi pada jam 14.00 - 21.00 WIB otomatis mendapatkan 10% Cashback Point. Akumulasi poin dapat langsung ditukarkan sebagai potongan diskon pada sesi pagi/siang (10.00 - 14.00 WIB) dan berlaku selama 7 hari.",
  },
  {
    q: "Berapa lama meja yang saya pilih akan dikunci?",
    a: "Begitu Anda memilih meja atau ruangan, sistem mengunci slot tersebut selama 10 menit agar tidak diambil pengguna lain sambil Anda menyelesaikan pembayaran.",
  },
  {
    q: "Metode pembayaran apa saja yang tersedia?",
    a: "Anda dapat membayar secara instan menggunakan QRIS maupun Virtual Account bank melalui integrasi PayBridge. Setelah lunas, kode QR Check-In langsung aktif di halaman Pesanan Saya.",
  },
  {
    q: "Apakah fasilitas Free Flow dan Free Printing sudah termasuk harga sewa?",
    a: "Ya, seluruh tamu yang memiliki reservasi aktif berhak menikmati High Speed WiFi 1Gbps, Free Flow air minum, akses Musholla, serta kuota Free Printing di lokasi.",
  },
];

export default function CoworkingLandingPage() {
  const router = useRouter();
  const { lang, localePath, t } = useLang();
  const isId = lang === "id";
  const liveBrand = useLiveBrand();
  const footerBrand = getFooterBrandDisplay(liveBrand);

  const [currentUser, setCurrentUser] = useState(null);
  const [venue, setVenue] = useState(null);
  const [availableSpaces, setAvailableSpaces] = useState([]);
  const [comingSoonSpaces, setComingSoonSpaces] = useState([]);
  const [promos, setPromos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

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
        if (venueRes.success && venueRes.venue) {
          setVenue(venueRes.venue);
        }
        if (promosRes.success) {
          setPromos((promosRes.promos || []).slice(0, 4));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "Workmora").replace(
    /cin[eé]mora/gi,
    "Workmora"
  );
  const venueTitle = String(venue?.name || `${brandDisplay} Hub SCBD`).replace(
    /cin[eé]mora/gi,
    "Workmora"
  );

  const displayedSpaces = useMemo(() => {
    if (availableSpaces.length > 0) {
      return availableSpaces.map((sp) => ({
        id: sp.id,
        href: `/ruang/${slugifyTitle(sp.title)}`,
        title: sp.title,
        subtitle: sp.amenities || sp.category,
        capacity: sp.capacityLabel || "1 Orang",
        priceLabel: formatRupiah(sp.wholeRoomPrice > 0 && sp.bookingMode === "WHOLE_ROOM" ? sp.wholeRoomPrice : sp.basePrice),
        unitLabel: sp.bookingMode === "WHOLE_ROOM" ? "/sesi /ruangan" : "/sesi /desk",
        image: getSpaceImage(sp),
      }));
    }
    return DEFAULT_SPACE_TYPES.map((item) => ({
      ...item,
      href: "/ruang",
    }));
  }, [availableSpaces]);

  return (
    <div className="min-h-screen bg-[#FDF8F3] text-[#141414]">
      {/* Solid Minimal Header */}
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

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-stone-600">
            <a href="#fasilitas" className="hover:text-[#141414] transition">
              Fasilitas
            </a>
            <a href="#pilihan-tempat" className="hover:text-[#141414] transition">
              Pilihan Tempat
            </a>
            <a href="#sistem-poin" className="hover:text-[#141414] transition">
              Sistem Poin
            </a>
            <a href="#faq" className="hover:text-[#141414] transition">
              FAQ
            </a>
            <Link href={localePath("/lokasi")} className="hover:text-[#141414] transition">
              Lokasi
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            {currentUser ? (
              <Link
                href={localePath("/pesanan")}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#141414] hover:border-stone-400 transition"
              >
                <i className="fi fi-rr-receipt text-xs" aria-hidden="true" />
                <span>{t.myOrders}</span>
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
              Booking Meja
            </Link>
          </div>
        </div>
      </header>

      <main className="pb-28">
        {/* 1. Centered Editorial Hero (Reference Style) */}
        <section className="relative overflow-hidden bg-[#FDF8F3]">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 pt-10 sm:pt-14 pb-8 text-center relative z-10 space-y-4">
            <h1 className="font-['Playfair_Display',Georgia,serif] text-4xl sm:text-6xl font-bold tracking-tight text-[#141414] leading-[1.06]">
              {isId ? (
                <>
                  Booking coworking space
                  <br />
                  dalam 60 detik.
                </>
              ) : (
                <>
                  Book coworking space
                  <br />
                  in 60 seconds.
                </>
              )}
            </h1>

            <p className="mx-auto max-w-md text-xs sm:text-sm text-stone-600 leading-relaxed">
              {isId
                ? `Pilih meja individu, meja grup, atau ruang privat di ${venueTitle}. Kunci meja real-time 10 menit, kumpulkan poin, dan check-in instan.`
                : `Pick an individual desk, group table, or private study room at ${venueTitle} with 10-minute real-time desk lock and rewards points.`}
            </p>

            <div className="flex flex-col items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => router.push(localePath("/ruang"))}
                className="inline-flex items-center gap-2.5 rounded-full bg-[#141414] px-6 py-3 text-xs sm:text-sm font-bold text-white hover:bg-[#292524] transition"
              >
                <span>Pilih Meja atau Ruangan</span>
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

          <div className="relative mx-auto max-w-6xl px-0 sm:px-6">
            <div className="relative h-[270px] sm:h-[390px] md:h-[440px] w-full overflow-hidden sm:rounded-t-2xl border-t border-stone-200/60">
              <img
                src="/spaces/hero-workspace.jpg"
                alt={venueTitle}
                className="h-full w-full object-cover object-center"
              />
              <div className="pointer-events-none absolute inset-x-0 top-0 h-24 sm:h-36 bg-gradient-to-b from-[#FDF8F3] via-[#FDF8F3]/65 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#FDF8F3] to-transparent" />

              <div className="absolute bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 w-[290px] sm:w-[360px] rounded-[20px] bg-[#141414] p-2 shadow-2xl border border-stone-700">
                <div className="rounded-[14px] bg-white px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#D94E32]">
                      Coworking Live Map
                    </p>
                    <p className="text-xs font-extrabold text-[#141414] truncate">
                      Group Desk &amp; Study Room
                    </p>
                    <p className="text-[10px] text-stone-500">
                      Lock 10 menit • Cashback 10% Poin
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
          {/* 2. Fasilitas Coworking Space (Grid 8 Items matching Ref 1) */}
          <section id="fasilitas" className="space-y-6">
            <div className="max-w-xl space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#D94E32]">
                Fasilitas Lengkap
              </p>
              <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-bold text-[#141414]">
                Semua kebutuhan kerja tersedia di 1 lokasi
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {FACILITIES.map((fac) => (
                <div
                  key={fac.title}
                  className="relative rounded-xl bg-white border border-stone-200 p-5 space-y-3"
                >
                  {fac.acBadge && (
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded bg-[#0B1F44] px-2 py-0.5 text-[10px] font-bold text-white">
                      <i className="fi fi-rr-snowflake text-[9px]" aria-hidden="true" />
                      AC
                    </span>
                  )}

                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#FDF8F3] border border-stone-200 text-[#D94E32]">
                    <i className={`fi ${fac.icon} text-lg leading-none`} aria-hidden="true" />
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-sm font-extrabold text-[#141414]">{fac.title}</h3>
                    <p className="text-xs text-stone-600 leading-relaxed">{fac.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Macam-Macam Tempat / Tipe Ruang (2x2 Horizontal Cards matching Ref 2) */}
          <section id="pilihan-tempat" className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#D94E32]">
                  Macam-Macam Tempat
                </p>
                <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-bold text-[#141414]">
                  Pilih ruang sesuai gaya kerjamu
                </h2>
              </div>
              <Link href={localePath("/ruang")} className="text-xs font-bold text-[#141414] hover:underline">
                Lihat semua ruangan &amp; sesi →
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-44 rounded-xl bg-stone-200/70 animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {displayedSpaces.slice(0, 4).map((sp) => (
                  <Link
                    key={sp.id}
                    href={localePath(sp.href)}
                    className="group rounded-xl bg-white border border-stone-200 p-4 flex flex-col sm:flex-row gap-4 hover:border-[#141414] transition"
                  >
                    <div className="w-full sm:w-44 h-44 sm:h-40 rounded-lg overflow-hidden bg-stone-100 shrink-0">
                      <img
                        src={sp.image}
                        alt={sp.title}
                        loading="lazy"
                        className="h-full w-full object-cover group-hover:scale-[1.03] transition duration-300"
                      />
                    </div>

                    <div className="flex-1 flex flex-col justify-between space-y-3 min-w-0">
                      <div className="space-y-1.5">
                        <h3 className="text-base font-extrabold text-[#141414] truncate">{sp.title}</h3>
                        <p className="text-xs text-stone-600 line-clamp-2">{sp.subtitle}</p>
                        <p className="text-xs font-bold text-[#141414] flex items-center gap-1.5 pt-0.5">
                          <i className="fi fi-rr-user text-[11px] text-stone-500" aria-hidden="true" />
                          <span>{sp.capacity}</span>
                        </p>

                        <div className="flex items-center gap-1.5 pt-1 text-stone-500">
                          <span className="h-6 w-6 rounded border border-stone-200 inline-flex items-center justify-center text-[10px]">
                            <i className="fi fi-rr-snowflake" aria-hidden="true" />
                          </span>
                          <span className="h-6 w-6 rounded border border-stone-200 inline-flex items-center justify-center text-[10px]">
                            <i className="fi fi-rr-wifi" aria-hidden="true" />
                          </span>
                          <span className="h-6 w-6 rounded border border-stone-200 inline-flex items-center justify-center text-[10px]">
                            <i className="fi fi-rr-cup-straw-alt" aria-hidden="true" />
                          </span>
                          <span className="h-6 w-6 rounded border border-stone-200 inline-flex items-center justify-center text-[10px]">
                            <i className="fi fi-rr-print" aria-hidden="true" />
                          </span>
                        </div>
                      </div>

                      <div className="flex items-end justify-between gap-2 pt-2 border-t border-stone-100">
                        <div>
                          <p className="text-sm font-extrabold text-[#D94E32]">{sp.priceLabel}</p>
                          <p className="text-[10px] text-stone-500">{sp.unitLabel}</p>
                        </div>
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#D94E32] text-white text-xs font-bold group-hover:bg-[#141414] transition">
                          ↗
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {comingSoonSpaces.length > 0 && (
              <div className="pt-2 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Segera Hadir ({comingSoonSpaces.length})
                </p>
                <div className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-2">
                  {comingSoonSpaces.map((sp) => (
                    <Link
                      key={sp.id}
                      href={localePath(`/ruang/${slugifyTitle(sp.title)}`)}
                      className="snap-start shrink-0 w-[64vw] sm:w-56 rounded-xl bg-white border border-stone-200 overflow-hidden hover:border-[#141414] transition"
                    >
                      <div className="relative aspect-[4/3] bg-stone-100">
                        <img src={getSpaceImage(sp)} alt={sp.title} loading="lazy" className="h-full w-full object-cover" />
                        <span className="absolute top-2 left-2 rounded bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
                          Segera Hadir
                        </span>
                      </div>
                      <div className="p-3 space-y-0.5">
                        <h3 className="text-xs font-bold text-[#141414] truncate">{sp.title}</h3>
                        <p className="text-[11px] text-stone-500">{formatRupiah(sp.basePrice)}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 4. Sistem Poin ("Nugas Makin Hemat dengan Poin!" matching Ref 3) */}
          <section
            id="sistem-poin"
            className="rounded-xl bg-white border border-stone-200 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
          >
            <div className="lg:col-span-5 space-y-2.5">
              <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-bold text-[#141414] leading-snug">
                Nugas Makin Hemat dengan <span className="text-[#D94E32]">Poin!</span>
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                Ada sistem poin otomatis yang siap nemenin produktivitas kamu dari pagi sampai malam.
              </p>
            </div>

            <div className="lg:col-span-7 relative pl-7 border-l border-dashed border-stone-300 space-y-8">
              {/* Step 1 */}
              <div className="relative space-y-2">
                <span className="absolute -left-[37px] top-0 flex h-5 w-5 items-center justify-center rounded bg-[#141414] text-white text-[10px]">
                  <i className="fi fi-rr-moon-stars" aria-hidden="true" />
                </span>
                <span className="inline-block rounded bg-stone-100 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
                  14.00 - 21.00 WIB
                </span>
                <h3 className="text-sm font-extrabold tracking-wide text-[#141414] uppercase">
                  Kumpulkan Poin
                </h3>
                <div className="inline-flex items-center gap-2 rounded-lg border border-dashed border-stone-300 bg-[#FDF8F3] px-3.5 py-2">
                  <span className="text-sm font-extrabold text-[#141414]">10%</span>
                  <span className="text-xs font-semibold text-stone-700">Cashback Point</span>
                </div>
                <p className="text-xs text-stone-600 leading-relaxed max-w-md">
                  Dapatkan cashback poin sebesar 10% dari setiap transaksi yang kamu lakukan. Makin sering
                  nugas, makin banyak tabungan poinmu!
                </p>
              </div>

              {/* Step 2 */}
              <div className="relative space-y-2">
                <span className="absolute -left-[37px] top-0 flex h-5 w-5 items-center justify-center rounded bg-amber-500 text-white text-[10px]">
                  <i className="fi fi-rr-sun" aria-hidden="true" />
                </span>
                <span className="inline-block rounded bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                  10.00 - 14.00 WIB
                </span>
                <h3 className="text-sm font-extrabold tracking-wide text-[#D94E32] uppercase">
                  Tukar Poin
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed max-w-md">
                  Gunakan akumulasi poinmu untuk diskon pembayaran di sesi pagi hingga siang. Hemat pangkal
                  nugas lancar!
                </p>
                <div className="border-l-2 border-[#141414] pl-3 text-[11px] font-semibold text-stone-700">
                  Poin ditambahkan dan dipotong otomatis oleh sistem. Voucher berlaku selama 7 hari.
                </div>
              </div>
            </div>
          </section>

          {/* 5. FAQ Accordion Section */}
          <section id="faq" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#D94E32]">
                FAQ
              </p>
              <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-bold text-[#141414]">
                Pertanyaan yang sering diajukan
              </h2>
              <p className="text-xs text-stone-600 leading-relaxed">
                Masih bingung cara booking meja, aturan poin, atau fasilitas coworking di {venueTitle}? Cek
                jawaban di samping.
              </p>
            </div>

            <div className="lg:col-span-8 divide-y divide-stone-200 rounded-xl bg-white border border-stone-200">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q} className="p-4 sm:p-5">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                      className="flex w-full items-center justify-between gap-4 text-left"
                      aria-expanded={isOpen}
                    >
                      <span className="text-xs sm:text-sm font-bold text-[#141414]">{item.q}</span>
                      <span className="text-base font-bold text-stone-500 shrink-0">
                        {isOpen ? "−" : "+"}
                      </span>
                    </button>
                    {isOpen && (
                      <p className="mt-2.5 text-xs text-stone-600 leading-relaxed pr-6">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 6. Promos (if active) */}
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
              <p>{venueTitle} • {venue?.address || "Jl. Jend. Sudirman Kav. 52-53, SCBD, Jakarta Selatan"}</p>
              <p>{footerBrand.copyright}</p>
            </div>
            <div className="flex flex-wrap gap-4 font-semibold">
              <Link href={localePath("/lokasi")} className="hover:text-[#141414]">
                Lokasi
              </Link>
              <Link href={localePath("/ruang")} className="hover:text-[#141414]">
                Pilihan Ruang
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
