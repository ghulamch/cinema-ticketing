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

function FacilityIcon({ name, className = "h-6 w-6" }) {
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
    case "smoking":
      return (
        <svg {...props}>
          <path d="M2 15h15v3H2z" />
          <path d="M20 15v3" />
          <path d="M18 11c0-1.5 1.5-2 1.5-3.5S18 5.5 18 4" />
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
    desc: "Koneksi fiber berkecepatan tinggi 1Gbps yang stabil untuk meeting online.",
    acBadge: false,
  },
  {
    icon: "print",
    title: "Free Printing",
    desc: "Layanan cetak dokumen gratis langsung di area resepsionis coworking.",
    acBadge: false,
  },
  {
    icon: "drink",
    title: "Free Flow",
    desc: "Air minum dan seduhan gratis yang dapat diisi ulang kapan saja.",
    acBadge: false,
  },
  {
    icon: "smoking",
    title: "Smoking Indoor",
    desc: "Area khusus ber-AC untuk Anda yang bekerja sambil merokok dengan nyaman.",
    acBadge: true,
  },
  {
    icon: "nosmoking",
    title: "No-Smoking Indoor",
    desc: "Zona fokus ber-AC bebas asap rokok dengan sirkulasi udara bersih.",
    acBadge: true,
  },
  {
    icon: "musholla",
    title: "Musholla",
    desc: "Ruang ibadah bersih, tenang, dan mudah diakses di dalam gedung.",
    acBadge: false,
  },
  {
    icon: "ac",
    title: "Fresh AC",
    desc: "Pendingin ruangan merata di setiap sudut agar tetap sejuk dan fokus.",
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
          // Ignore invalid JSON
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
        priceLabel: formatRupiah(
          sp.wholeRoomPrice > 0 && sp.bookingMode === "WHOLE_ROOM" ? sp.wholeRoomPrice : sp.basePrice
        ),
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
    <div className="min-h-screen bg-[#FDF8F3] text-[#141414] selection:bg-[#D94E32]/15 selection:text-[#141414]">
      <header className="sticky top-0 z-40 bg-[#FDF8F3] border-b border-stone-200/80">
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
        <section className="relative overflow-hidden bg-[#FDF8F3]">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 pt-12 sm:pt-16 pb-8 text-center relative z-10 space-y-4">
            <h1 className="font-['Playfair_Display',Georgia,serif] text-4xl sm:text-6xl font-bold tracking-[-0.02em] text-[#141414] leading-[1.06]">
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
                className="text-[11px] font-medium text-stone-500 hover:text-[#141414] transition tabular-nums"
              >
                {venueTitle} • {venue?.open_hours || "08:00 - 22:00 WIB"}
              </Link>
            </div>
          </div>

          <div className="relative mx-auto max-w-6xl px-0 sm:px-6">
            <div className="relative h-[260px] sm:h-[380px] md:h-[430px] w-full overflow-hidden sm:rounded-t-2xl">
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

        <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-14 space-y-20">
          <section id="fasilitas" className="space-y-8">
            <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-bold text-[#141414]">
              Fasilitas Coworking Space
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-stone-200 bg-white">
              {FACILITIES.map((fac) => (
                <div
                  key={fac.title}
                  className="relative border-r border-b border-stone-200 p-6 space-y-3"
                >
                  {fac.acBadge && (
                    <span className="absolute top-4 right-4 inline-flex items-center gap-1 rounded bg-[#0B1F44] px-2 py-0.5 text-[10px] font-bold text-white">
                      AC
                    </span>
                  )}

                  <div className="text-[#D94E32]">
                    <FacilityIcon name={fac.icon} className="h-7 w-7" />
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-sm font-extrabold text-[#141414] tabular-nums">{fac.title}</h3>
                    <p className="text-xs text-stone-600 leading-relaxed">{fac.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section id="pilihan-tempat" className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-bold text-[#141414]">
                Macam-Macam Tempat
              </h2>
              <Link href={localePath("/ruang")} className="text-xs font-bold text-[#141414] hover:underline">
                Lihat semua ruangan &amp; sesi →
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-44 rounded-lg bg-stone-200/70 animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {displayedSpaces.slice(0, 4).map((sp) => (
                  <Link
                    key={sp.id}
                    href={localePath(sp.href)}
                    className="group rounded-lg bg-white border border-stone-200 p-4 flex flex-col sm:flex-row gap-4 hover:border-[#141414] transition"
                  >
                    <div className="w-full sm:w-44 h-44 sm:h-40 rounded-md overflow-hidden bg-stone-100 shrink-0">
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
                        <p className="text-xs font-bold text-[#141414] pt-0.5 tabular-nums">
                          {sp.capacity}
                        </p>

                        <div className="flex items-center gap-2 pt-1 text-stone-500">
                          <FacilityIcon name="ac" className="h-4 w-4" />
                          <FacilityIcon name="wifi" className="h-4 w-4" />
                          <FacilityIcon name="drink" className="h-4 w-4" />
                          <FacilityIcon name="print" className="h-4 w-4" />
                        </div>
                      </div>

                      <div className="flex items-end justify-between gap-2 pt-2 border-t border-stone-100">
                        <div className="tabular-nums">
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
                <p className="text-xs font-bold text-stone-600">
                  Segera Hadir ({comingSoonSpaces.length})
                </p>
                <div className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-2">
                  {comingSoonSpaces.map((sp) => (
                    <Link
                      key={sp.id}
                      href={localePath(`/ruang/${slugifyTitle(sp.title)}`)}
                      className="snap-start shrink-0 w-[64vw] sm:w-56 rounded-lg bg-white border border-stone-200 overflow-hidden hover:border-[#141414] transition"
                    >
                      <div className="relative aspect-[4/3] bg-stone-100">
                        <img src={getSpaceImage(sp)} alt={sp.title} loading="lazy" className="h-full w-full object-cover" />
                        <span className="absolute top-2 left-2 rounded bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
                          Segera Hadir
                        </span>
                      </div>
                      <div className="p-3 space-y-0.5">
                        <h3 className="text-xs font-bold text-[#141414] truncate">{sp.title}</h3>
                        <p className="text-[11px] text-stone-500 tabular-nums">{formatRupiah(sp.basePrice)}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section
            id="sistem-poin"
            className="border-t border-b border-stone-200 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
          >
            <div className="lg:col-span-5 space-y-2.5">
              <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-bold text-[#141414] leading-snug">
                Nugas Makin Hemat dengan <span className="text-[#D94E32]">Poin!</span>
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed max-w-sm">
                Ada sistem poin otomatis yang siap nemenin produktivitas kamu dari pagi sampai malam.
              </p>
            </div>

            <div className="lg:col-span-7 relative pl-7 border-l border-dashed border-stone-300 space-y-8">
              <div className="relative space-y-2">
                <span className="absolute -left-[35px] top-0.5 h-3.5 w-3.5 rounded-full bg-[#141414]" />
                <span className="inline-block rounded bg-stone-200/70 px-2.5 py-0.5 text-[11px] font-bold text-stone-800 tabular-nums">
                  14.00 - 21.00 WIB
                </span>
                <h3 className="text-sm font-extrabold tracking-wide text-[#141414]">
                  Kumpulkan Poin
                </h3>
                <p className="text-sm font-extrabold text-[#141414] tabular-nums">
                  10% Cashback Point
                </p>
                <p className="text-xs text-stone-600 leading-relaxed max-w-md">
                  Dapatkan cashback poin sebesar 10% dari setiap transaksi yang kamu lakukan. Makin sering
                  nugas, makin banyak tabungan poinmu.
                </p>
              </div>

              <div className="relative space-y-2">
                <span className="absolute -left-[35px] top-0.5 h-3.5 w-3.5 rounded-full bg-[#D94E32]" />
                <span className="inline-block rounded bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 tabular-nums">
                  10.00 - 14.00 WIB
                </span>
                <h3 className="text-sm font-extrabold tracking-wide text-[#D94E32]">
                  Tukar Poin
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed max-w-md">
                  Gunakan akumulasi poinmu untuk diskon pembayaran di sesi pagi hingga siang.
                </p>
                <p className="text-[11px] font-semibold text-stone-700">
                  Poin ditambahkan dan dipotong otomatis oleh sistem. Voucher berlaku selama 7 hari.
                </p>
              </div>
            </div>
          </section>

          <section id="faq" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4 space-y-2">
              <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-bold text-[#141414]">
                Pertanyaan yang sering diajukan
              </h2>
              <p className="text-xs text-stone-600 leading-relaxed">
                Informasi seputar booking meja, aturan poin, dan fasilitas coworking di {venueTitle}.
              </p>
            </div>

            <div className="lg:col-span-8 divide-y divide-stone-200 rounded-lg bg-white border border-stone-200">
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
                    className="rounded-lg bg-white border border-stone-200 p-4 hover:border-[#141414] transition space-y-2"
                  >
                    <span className="inline-block rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      {pr.discount_label || pr.category}
                    </span>
                    <h3 className="text-xs font-bold text-[#141414] line-clamp-1">{pr.title}</h3>
                    <p className="text-[11px] text-stone-500 line-clamp-2">{pr.subtitle}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <footer className="border-t border-stone-200 pt-8 pb-4 text-xs text-stone-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <p className="font-extrabold text-[#141414]">{brandDisplay}</p>
              <p>
                {venueTitle} • {venue?.address || "Jl. Jend. Sudirman Kav. 52-53, SCBD, Jakarta Selatan"}
              </p>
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
