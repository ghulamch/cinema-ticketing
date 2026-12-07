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
  return "Rp " + Number(num || 0).toLocaleString("id-ID");
}

function getSpaceImage(space, idx = 0) {
  const src = space?.posterSrc || space?.poster_src || "";
  if (src && (src.startsWith("http") || src.startsWith("/spaces/") || src.startsWith("/posters/"))) {
    return src;
  }
  const text = `${space?.title || ""} ${space?.category || ""}`.toLowerCase();
  if (text.includes("pod") || text.includes("quiet") || text.includes("focus") || text.includes("individual")) {
    return "/spaces/quiet-pod.jpg";
  }
  if (text.includes("meeting") || text.includes("collab") || text.includes("study") || text.includes("office")) {
    return "/spaces/hero-workspace.jpg";
  }
  const pool = ["/spaces/hot-desk.jpg", "/spaces/quiet-pod.jpg", "/spaces/hero-workspace.jpg"];
  return pool[idx % pool.length];
}

function formatAmenities(raw) {
  if (!raw) return "";
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x).trim()).filter(Boolean).join(" · ");
  }
  const str = String(raw).trim();
  if (str.startsWith("[")) {
    try {
      const arr = JSON.parse(str);
      if (Array.isArray(arr)) return arr.map((x) => String(x).trim()).filter(Boolean).join(" · ");
    } catch {
      // Fallback to string cleanup
    }
  }
  return str
    .replace(/<\/(li|p|div|span|br)\s*>/gi, " · ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s*·\s*/g, " · ")
    .replace(/^(·\s*)+|(\s*·)+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" fill="none" className="h-7 w-7 text-[#141414]" aria-hidden="true">
      <rect x="2" y="2" width="24" height="24" rx="6" stroke="currentColor" strokeWidth="2" />
      <path d="M7.5 9.5L11 18.5L14 11.5L17 18.5L20.5 9.5" stroke="#D94E32" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FacilityIcon({ name, className = "h-5 w-5" }) {
  const props = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.75",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    className,
    "aria-hidden": true,
  };

  switch (name) {
    case "clock":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case "wifi":
      return (
        <svg {...props}>
          <path d="M5 12.55a11 11 0 0 1 14.08 0" />
          <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
          <circle cx="12" cy="19.5" r="0.75" fill="currentColor" />
        </svg>
      );
    case "print":
      return (
        <svg {...props}>
          <path d="M6 9V4h12v5" />
          <rect x="4" y="9" width="16" height="8" rx="2" />
          <path d="M7 14h10v6H7z" />
        </svg>
      );
    case "drink":
      return (
        <svg {...props}>
          <path d="M6 8h11v8a4 4 0 0 1-4 4h-3a4 4 0 0 1-4-4V8z" />
          <path d="M17 10h2a2 2 0 0 1 0 4h-2" />
          <path d="M9 3v2M13 3v2" />
        </svg>
      );
    case "power":
      return (
        <svg {...props}>
          <path d="M12 2v5M8 7v3a4 4 0 0 0 8 0V7" />
          <path d="M6 7h12" />
          <path d="M12 14v8" />
        </svg>
      );
    case "nosmoking":
      return (
        <svg {...props}>
          <path d="M4 4l16 16" />
          <path d="M3 15h9m4 0h3v3H3v-3" />
          <path d="M19 11c0-1.2 1-1.8 1-3" />
        </svg>
      );
    case "musholla":
      return (
        <svg {...props}>
          <path d="M12 3c-2.5 2.5-4 4.8-4 7h8c0-2.2-1.5-4.5-4-7z" />
          <path d="M5 10h14v10H5z" />
          <path d="M10 20v-4a2 2 0 0 1 4 0v4" />
        </svg>
      );
    case "ac":
      return (
        <svg {...props}>
          <path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
  }
}

const FACILITIES = [
  {
    icon: "clock",
    title: "08:00 - 22:00 WIB",
    desc: "Jam operasional panjang untuk mendukung ritme kerja dan belajar sepanjang hari.",
    acBadge: false,
  },
  {
    icon: "wifi",
    title: "High Speed WiFi",
    desc: "Koneksi fiber 1Gbps yang stabil untuk meeting online dan transfer file besar.",
    acBadge: false,
  },
  {
    icon: "print",
    title: "Free Printing",
    desc: "Layanan cetak dokumen gratis langsung di meja resepsionis coworking.",
    acBadge: false,
  },
  {
    icon: "drink",
    title: "Free Flow",
    desc: "Air minum dan seduhan gratis yang dapat diisi ulang kapan saja.",
    acBadge: false,
  },
  {
    icon: "power",
    title: "Power Outlet",
    desc: "Stopkontak listrik dan port pengisian daya tersedia di setiap meja kerja.",
    acBadge: false,
  },
  {
    icon: "nosmoking",
    title: "No-Smoking Indoor",
    desc: "Seluruh area dalam ruang bebas asap rokok dengan sirkulasi udara bersih.",
    acBadge: false,
  },
  {
    icon: "musholla",
    title: "Musholla",
    desc: "Ruang ibadah bersih, tenang, dan mudah diakses di dalam area gedung.",
    acBadge: false,
  },
  {
    icon: "ac",
    title: "Fresh AC",
    desc: "Pendingin ruangan merata di setiap zona agar tetap sejuk dan fokus.",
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
    a: "Keduanya bisa. Untuk area terbuka seperti Individual Desk atau Group Desk Anda bebas memilih meja tertentu di denah. Untuk Study Room dan Collaborate Room tersedia opsi sewa seluruh ruangan secara privat.",
  },
  {
    q: "Bagaimana cara kerja sistem poin?",
    a: "Setiap transaksi pada jam 14.00 - 21.00 WIB otomatis mendapatkan 10% Cashback Point. Akumulasi poin dapat ditukarkan sebagai potongan pembayaran pada sesi pagi hingga siang (10.00 - 14.00 WIB) dan berlaku selama 7 hari.",
  },
  {
    q: "Berapa lama meja yang saya pilih akan dikunci?",
    a: "Begitu Anda memilih meja atau ruangan, sistem mengunci slot tersebut selama 10 menit agar tidak diambil pengguna lain sambil Anda menyelesaikan pembayaran.",
  },
  {
    q: "Metode pembayaran apa saja yang tersedia?",
    a: "Pembayaran didukung secara instan melalui QRIS dan Virtual Account bank via PayBridge. Setelah lunas, kode QR Check-In langsung tersedia di halaman Pesanan Saya.",
  },
  {
    q: "Apakah Free Flow dan Free Printing sudah termasuk tarif sewa?",
    a: "Ya, seluruh tamu dengan reservasi aktif berhak menggunakan High Speed WiFi 1Gbps, Free Flow air minum, akses Musholla, serta layanan Free Printing di lokasi.",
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
          // Ignore malformed local storage user payload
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
      return availableSpaces.map((sp, idx) => ({
        id: sp.id,
        href: `/ruang/${slugifyTitle(sp.title)}`,
        title: sp.title,
        subtitle: formatAmenities(sp.amenities) || sp.category,
        capacity: sp.capacityLabel || "1 Orang",
        priceLabel: formatRupiah(
          sp.wholeRoomPrice > 0 && sp.bookingMode === "WHOLE_ROOM" ? sp.wholeRoomPrice : sp.basePrice
        ),
        unitLabel: sp.bookingMode === "WHOLE_ROOM" ? "/sesi /ruangan" : "/sesi /desk",
        image: getSpaceImage(sp, idx),
      }));
    }
    return DEFAULT_SPACE_TYPES.map((item) => ({
      ...item,
      href: "/ruang",
    }));
  }, [availableSpaces]);

  return (
    <div className="min-h-screen bg-[#FDF8F3] text-[#141414] selection:bg-[#D94E32]/15 selection:text-[#141414]">
      <header className="sticky top-0 z-40 bg-[#FDF8F3] border-b border-stone-200/80">
        <div className="w-full flex items-center justify-between px-4 sm:px-8 lg:px-12 xl:px-16 py-3.5">
          <Link
            href={localePath("/")}
            className="flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-[#D94E32] rounded-md"
          >
            <BrandMark />
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-[#141414]">
              {brandDisplay}
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-semibold text-stone-600">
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
                className="hidden sm:inline-flex items-center rounded-lg border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#141414] hover:border-stone-500 transition"
              >
                {t.myOrders}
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
              className="rounded-full bg-[#D94E32] px-4 sm:px-5 py-2 text-xs font-bold text-white hover:bg-[#c44228] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D94E32]"
            >
              Booking Meja
            </Link>
          </div>
        </div>
      </header>

      <main className="pb-28">
        <section className="relative overflow-hidden bg-[#FDF8F3]">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 pt-12 sm:pt-16 pb-8 text-center relative z-10 space-y-4">
            <h1 className="font-['Playfair_Display',Georgia,serif] text-4xl sm:text-6xl font-bold tracking-[-0.03em] text-[#141414] leading-[1.06]">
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
                className="inline-flex items-center gap-2.5 rounded-full bg-[#141414] px-6 py-3 text-xs sm:text-sm font-bold text-white hover:bg-[#292524] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141414]"
              >
                <span>Pilih Meja atau Ruangan</span>
                <span aria-hidden="true">→</span>
              </button>

              <Link
                href={localePath("/lokasi")}
                className="text-[11px] font-medium text-stone-600 hover:text-[#141414] transition tabular-nums"
              >
                {venueTitle} • {venue?.open_hours || "08:00 - 22:00 WIB"}
              </Link>
            </div>
          </div>

          <div className="relative w-full">
            <div className="relative h-[300px] sm:h-[440px] lg:h-[520px] w-full overflow-hidden">
              <img
                src="/spaces/hero-workspace.jpg"
                alt={venueTitle}
                className="h-full w-full object-cover object-center"
              />
              <div className="pointer-events-none absolute inset-x-0 top-0 h-24 sm:h-36 bg-gradient-to-b from-[#FDF8F3] via-[#FDF8F3]/65 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#FDF8F3] to-transparent" />
            </div>
          </div>
        </section>

        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 pt-16 space-y-24">
          <section id="fasilitas" className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-4 space-y-3 lg:sticky lg:top-24">
              <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-[#141414] leading-tight">
                Fasilitas Coworking Space
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed max-w-sm">
                Seluruh kebutuhan kerja harian sudah termasuk di dalam tarif sewa tanpa biaya tersembunyi.
              </p>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-x-10 divide-y divide-stone-200 border-t border-b border-stone-200">
              {FACILITIES.map((fac) => (
                <div key={fac.title} className="py-5 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <span className="mt-0.5 text-[#D94E32] shrink-0">
                      <FacilityIcon name={fac.icon} className="h-5 w-5" />
                    </span>
                    <div className="space-y-1">
                      <h3 className="text-sm font-extrabold text-[#141414] tabular-nums">{fac.title}</h3>
                      <p className="text-xs text-stone-600 leading-relaxed">{fac.desc}</p>
                    </div>
                  </div>
                  {fac.acBadge && (
                    <span className="rounded bg-[#0B1F44] px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
                      AC
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section id="pilihan-tempat" className="space-y-7">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-[#141414]">
                Macam-Macam Tempat
              </h2>
              <Link href={localePath("/ruang")} className="text-xs font-bold text-[#141414] hover:underline">
                Lihat semua ruangan &amp; sesi →
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-72 rounded-xl bg-stone-200/70 animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {displayedSpaces.slice(0, 4).map((sp) => (
                  <Link
                    key={sp.id}
                    href={localePath(sp.href)}
                    className="group flex flex-col justify-between space-y-3 focus-visible:outline-2 focus-visible:outline-[#D94E32] rounded-xl"
                  >
                    <div className="space-y-3">
                      <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-stone-200">
                        <img
                          src={sp.image}
                          alt={sp.title}
                          loading="lazy"
                          className="h-full w-full object-cover group-hover:scale-[1.03] transition duration-300"
                        />
                        <span className="absolute top-3 left-3 rounded-md bg-[#141414]/85 px-2.5 py-1 text-[11px] font-semibold text-white tabular-nums">
                          {sp.capacity}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <h3 className="text-base font-extrabold text-[#141414] group-hover:text-[#D94E32] transition truncate">
                          {sp.title}
                        </h3>
                        <p className="text-xs text-stone-600 leading-relaxed line-clamp-2">
                          {sp.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between pt-2 border-t border-stone-200/80 tabular-nums">
                      <div>
                        <span className="text-sm font-extrabold text-[#141414]">{sp.priceLabel}</span>
                        <span className="ml-1 text-[11px] text-stone-500">{sp.unitLabel}</span>
                      </div>
                      <span className="text-xs font-bold text-[#D94E32] group-hover:translate-x-0.5 transition">
                        Booking →
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section
            id="sistem-poin"
            className="rounded-xl bg-[#F6EDE3] p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
          >
            <div className="lg:col-span-5 space-y-3">
              <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-[#141414] leading-snug">
                Nugas Makin Hemat dengan <span className="text-[#D94E32]">Poin!</span>
              </h2>
              <p className="text-xs sm:text-sm text-stone-700 leading-relaxed max-w-sm">
                Ada sistem poin otomatis yang siap nemenin produktivitas kamu dari pagi sampai malam.
              </p>
            </div>

            <div className="lg:col-span-7 relative pl-7 border-l border-dashed border-stone-400/80 space-y-8">
              <div className="relative space-y-2">
                <span className="absolute -left-[35px] top-0.5 h-3.5 w-3.5 rounded-full bg-[#141414]" />
                <span className="inline-block rounded bg-white/80 px-2.5 py-0.5 text-[11px] font-bold text-stone-800 tabular-nums">
                  14.00 - 21.00 WIB
                </span>
                <h3 className="text-sm font-extrabold tracking-wide text-[#141414]">
                  Kumpulkan Poin
                </h3>
                <p className="text-sm font-extrabold text-[#141414] tabular-nums">
                  10% Cashback Point
                </p>
                <p className="text-xs text-stone-700 leading-relaxed max-w-md">
                  Dapatkan cashback poin sebesar 10% dari setiap transaksi yang kamu lakukan. Makin sering
                  nugas, makin banyak tabungan poinmu.
                </p>
              </div>

              <div className="relative space-y-2">
                <span className="absolute -left-[35px] top-0.5 h-3.5 w-3.5 rounded-full bg-[#D94E32]" />
                <span className="inline-block rounded bg-white/80 px-2.5 py-0.5 text-[11px] font-bold text-[#D94E32] tabular-nums">
                  10.00 - 14.00 WIB
                </span>
                <h3 className="text-sm font-extrabold tracking-wide text-[#D94E32]">
                  Tukar Poin
                </h3>
                <p className="text-xs text-stone-700 leading-relaxed max-w-md">
                  Gunakan akumulasi poinmu untuk diskon pembayaran di sesi pagi hingga siang.
                </p>
                <p className="text-[11px] font-semibold text-stone-800">
                  Poin ditambahkan dan dipotong otomatis oleh sistem. Voucher berlaku selama 7 hari.
                </p>
              </div>
            </div>
          </section>

          <section id="faq" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4 space-y-2.5">
              <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-[#141414] leading-tight">
                Pertanyaan yang sering diajukan
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                Informasi seputar booking meja, aturan poin, dan fasilitas coworking di {venueTitle}.
              </p>
            </div>

            <div className="lg:col-span-8 divide-y divide-stone-200 border-t border-b border-stone-200">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q} className="py-4 sm:py-5">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                      className="flex w-full items-center justify-between gap-4 text-left focus-visible:outline-2 focus-visible:outline-[#D94E32] rounded"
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

          {promos.length > 0 && (
            <section className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#141414]">
                  Promo &amp; Paket Hemat
                </h2>
                <Link href={localePath("/promo")} className="text-xs font-bold text-[#D94E32] hover:underline">
                  {t.viewAll} →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {promos.map((pr) => (
                  <Link
                    key={pr.id}
                    href={localePath(`/promo/${pr.slug || pr.id}`)}
                    className="rounded-lg bg-white border border-stone-200 p-4 hover:border-[#141414] transition space-y-2"
                  >
                    <span className="inline-block rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      {pr.discount_label || pr.category}
                    </span>
                    <h3 className="text-xs font-bold text-[#141414] line-clamp-1">{pr.title}</h3>
                    <p className="text-[11px] text-stone-600 line-clamp-2">{pr.subtitle}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <footer className="border-t border-stone-200 pt-8 pb-4 text-xs text-stone-600 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <p className="font-extrabold text-[#141414]">{brandDisplay}</p>
              <p>
                {venueTitle} • {venue?.address || "Jl. Jend. Sudirman Kav. 52-53, SCBD, Jakarta Selatan"}
              </p>
              <p>{footerBrand.copyright}</p>
            </div>
            <div className="flex flex-wrap gap-5 font-semibold">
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
