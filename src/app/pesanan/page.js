"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { slugifyTitle } from "@/lib/slug";

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

export default function MyOrdersPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [suggestedMovies, setSuggestedMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState("active"); // "active" | "history"
  const [historyRange, setHistoryRange] = useState("2_MONTHS"); // "30_DAYS" | "2_MONTHS" | "ALL"
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    setNowMs(Date.now());
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
    if (!raw) {
      router.replace("/login");
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      setCurrentUser(parsed);
      const params = new URLSearchParams();
      if (parsed.id) params.set("userId", String(parsed.id));
      if (parsed.phoneNumber) params.set("phoneNumber", String(parsed.phoneNumber));

      Promise.all([
        fetch(`/api/bookings?${params.toString()}`, { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/movies", { cache: "no-store" }).then((r) => r.json()),
      ])
        .then(([bookRes, movieRes]) => {
          if (bookRes?.success) setBookings(bookRes.bookings || []);
          if (movieRes?.success && movieRes.data?.nowPlaying) {
            setSuggestedMovies(movieRes.data.nowPlaying.slice(0, 4));
          }
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } catch {
      router.replace("/login");
    }
  }, [router]);

  const activeBookings = useMemo(() => {
    return bookings.filter((b) => b.status === "PAID" || b.status === "CONFIRMED");
  }, [bookings]);

  const historyBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (b.status === "PAID" || b.status === "CONFIRMED") return false;
      if (historyRange === "ALL" || !nowMs) return true;
      const created = new Date(b.created_at).getTime();
      const diffDays = (nowMs - created) / (1000 * 60 * 60 * 24);
      return historyRange === "30_DAYS" ? diffDays <= 30 : diffDays <= 60;
    });
  }, [bookings, historyRange, nowMs]);

  const handleOpenRedeemTicket = async (booking) => {
    setSelectedTicket(booking);
    setQrDataUrl("");
    try {
      const url = await QRCode.toDataURL(booking.booking_code, {
        width: 240,
        margin: 1,
        color: { dark: "#18181B", light: "#FFFFFF" },
      });
      setQrDataUrl(url);
    } catch {
      setQrDataUrl("");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-white via-[#F5FCFB] to-[#DCF3F5] text-slate-800 flex flex-col pb-24 sm:pb-12">
      {/* Top Navbar */}
      <header className="w-full px-4 sm:px-6 py-3.5 bg-white/80 backdrop-blur-xs border-b border-slate-200/60 sticky top-0 z-30">
        <div className="mx-auto max-w-5xl flex items-center justify-between">
          <Link href="/" className="text-xl font-bold tracking-tight text-slate-900">
            Ciné<span style={{ color: "#D97706" }}>polos</span>
          </Link>

          <div className="flex items-center gap-4 text-xs font-semibold text-slate-700">
            <span className="text-slate-900 font-bold">Pesanan Saya</span>
            <Link href="/" className="hover:text-slate-900">
              Beranda
            </Link>
            {currentUser && (
              <span className="hidden sm:inline-flex items-center justify-center w-7 h-7 rounded-full bg-slate-800 text-white text-[11px] font-bold">
                {(currentUser.fullName || "CP")
                  .split(" ")
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join("")
                  .toUpperCase()}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-4xl px-4 py-7 space-y-6">
        {/* Breadcrumb */}
        <div className="text-[11px] text-slate-500">
          <Link href="/" className="hover:underline">
            Beranda
          </Link>{" "}
          /{" "}
          {viewMode === "history" ? (
            <>
              <button type="button" onClick={() => setViewMode("active")} className="hover:underline">
                Pesanan Saya
              </button>{" "}
              / <strong className="text-slate-800">Riwayat pesanan</strong>
            </>
          ) : (
            <strong className="text-slate-800">Pesanan Saya</strong>
          )}
        </div>

        {viewMode === "active" ? (
          <>
            {/* Active Orders Header */}
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-xl font-bold text-slate-900">Pesanan Saya</h1>
              <button
                type="button"
                onClick={() => setViewMode("history")}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-900 bg-white hover:bg-slate-50 px-4 py-1.5 text-xs font-bold text-slate-900 transition"
              >
                <i className="fi fi-rr-time-past text-xs leading-none" aria-hidden="true" />
                <span>Riwayat pesanan</span>
              </button>
            </div>

            {/* Active Orders List or Empty State */}
            {loading ? (
              <div className="rounded-2xl bg-slate-200/50 border border-slate-200/70 py-14 text-center text-xs text-slate-500">
                Memuat pesanan aktif...
              </div>
            ) : activeBookings.length === 0 ? (
              <div className="rounded-2xl bg-[#E6EFF0]/80 border border-slate-200/70 py-12 px-6 text-center space-y-3">
                <div className="mx-auto w-10 h-10 flex items-center justify-center text-[#0E8A78]">
                  <i className="fi fi-rr-clapperboard-play text-2xl leading-none" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-sm font-bold text-slate-900">Hari ini kita nonton, yuk!</h2>
                  <p className="text-xs text-slate-500">
                    Nikmatin waktu luang kamu dengan nonton film!
                  </p>
                </div>
                <div className="pt-1">
                  <Link
                    href="/#lagi-tayang"
                    className="inline-block rounded-full border border-slate-900 bg-white hover:bg-slate-50 px-5 py-2 text-xs font-bold text-slate-900 transition"
                  >
                    Lihat yang lagi tayang
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {activeBookings.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-2xl bg-white border border-slate-200/90 p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {b.movie_title || "Tiket Cinépolos"}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                          Aktif
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                        <span>
                          Kode: <strong className="text-slate-900">{b.booking_code}</strong>
                        </span>
                        {b.cinema_name && <span>{b.cinema_name}</span>}
                        {b.studio_name && <span>{b.studio_name}</span>}
                        {b.show_time && <span>{String(b.show_time).slice(0, 5)} WIB</span>}
                      </div>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3">
                        {b.seats_list && (
                          <span>
                            Kursi: <strong className="text-amber-700">{b.seats_list}</strong>
                          </span>
                        )}
                        <span className="font-bold text-slate-900">{formatRupiah(b.total_amount)}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenRedeemTicket(b)}
                      className="rounded-full bg-[#165A48] hover:bg-[#11493A] text-white px-5 py-2.5 text-xs font-bold shrink-0 transition active:scale-95"
                    >
                      Redeem / QR Tiket
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Movie Suggestion */}
            {suggestedMovies.length > 0 && (
              <div className="pt-2 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Movie Suggestion</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  {suggestedMovies.map((m) => (
                    <Link
                      key={m.id}
                      href={`/film/${encodeURIComponent(m.slug || slugifyTitle(m.title))}`}
                      className="group block space-y-1.5"
                    >
                      <div className="aspect-[2/3] w-full rounded-xl overflow-hidden border border-slate-200/80 bg-slate-100">
                        <img
                          src={m.posterSrc || "/poster-hunger-games.jpg"}
                          alt={m.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      </div>
                      <p className="text-[11px] font-bold text-slate-800 uppercase truncate">
                        {m.title}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            {/* History Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setViewMode("active")}
                className="inline-flex items-center gap-2 text-lg font-bold text-slate-900 hover:text-slate-700"
              >
                <span>←</span>
                <span>Riwayat pesanan</span>
              </button>

              <select
                value={historyRange}
                onChange={(e) => setHistoryRange(e.target.value)}
                className="rounded-full border border-slate-900 bg-white px-4 py-1.5 text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
              >
                <option value="30_DAYS">Tampilkan: 30 hari terakhir</option>
                <option value="2_MONTHS">Tampilkan: 2 bulan lebih</option>
                <option value="ALL">Tampilkan: Semua riwayat</option>
              </select>
            </div>

            {historyBookings.length === 0 ? (
              <div className="py-20 text-center space-y-2">
                <div className="mx-auto w-10 h-10 flex items-center justify-center text-[#0E8A78]">
                  <i className="fi fi-rr-time-past text-2xl leading-none" aria-hidden="true" />
                </div>
                <p className="text-sm font-bold text-slate-900">Gak ada pesanan di periode ini</p>
                <p className="text-xs text-slate-500">
                  Coba filter lain untuk lihat riwayat pesananmu.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {historyBookings.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-2xl bg-white/90 border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {b.movie_title || "Tiket Cinépolos"}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[10px] font-bold">
                          {b.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {b.booking_code} • {b.cinema_name || "Cinépolos"} •{" "}
                        {new Date(b.created_at).toLocaleDateString("id-ID")}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-slate-900">
                      {formatRupiah(b.total_amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {/* Redeem E-Ticket Modal with Scannable QR Code */}
      {selectedTicket && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#165A48] text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-emerald-200 font-semibold block">
                  E-Ticket Resmi Cinépolos
                </span>
                <span className="text-sm font-bold">{selectedTicket.booking_code}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-xs"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 text-center">
              <div className="text-left bg-[#FAF9F5] border border-slate-200 rounded-xl p-3.5 text-xs space-y-1.5">
                <div className="font-bold text-slate-900 text-sm">
                  {selectedTicket.movie_title || "Tiket Cinépolos"}
                </div>
                <div className="text-slate-600">
                  {selectedTicket.cinema_name || "Cinépolos"} • {selectedTicket.studio_name || "Studio"}
                </div>
                <div className="text-slate-600">
                  Jam:{" "}
                  <strong>
                    {selectedTicket.show_time ? `${String(selectedTicket.show_time).slice(0, 5)} WIB` : "-"}
                  </strong>
                </div>
                <div className="text-slate-600">
                  Kursi: <strong className="text-amber-700">{selectedTicket.seats_list || "-"}</strong>
                </div>
              </div>

              <div className="py-2 border-t border-dashed border-slate-300 flex flex-col items-center">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR Code ${selectedTicket.booking_code}`}
                    className="w-48 h-48 rounded-xl border border-slate-200 p-2 bg-white"
                  />
                ) : (
                  <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-400">
                    Membuat QR Code...
                  </div>
                )}
                <p className="mt-2 text-[11px] text-slate-500">
                  Tunjukkan QR Code ini kepada petugas gate untuk di-scan.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="w-full rounded-full bg-[#18181B] hover:bg-[#27272A] py-2.5 text-xs font-bold text-white"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
