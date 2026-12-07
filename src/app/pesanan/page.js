"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

function isBookingExpired(booking) {
  if (!booking?.show_date) return false;
  const d = new Date(booking.show_date);
  if (Number.isNaN(d.getTime())) return false;
  const endOfShowDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
  return endOfShowDay.getTime() < Date.now();
}

function formatDateLabel(dateStr, isId) {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr).slice(0, 10);
  return d.toLocaleDateString(isId ? "id-ID" : "en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function MyOrdersPage() {
  const router = useRouter();
  const { lang, localePath } = useLang();
  const isId = lang === "id";
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "Studyholic").replace(
    /cin[eé]mora|workmora/gi,
    "Studyholic"
  );

  const [currentUser, setCurrentUser] = useState(null);
  const [userPoints, setUserPoints] = useState(0);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState("active"); // "active" | "history"
  const [historyRange, setHistoryRange] = useState("2_MONTHS");
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    setNowMs(Date.now());
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
    if (!raw) {
      router.replace(localePath("/login?next=/pesanan"));
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      setCurrentUser(parsed);
      setUserPoints(Number(parsed?.pointsBalance || 0));
      fetch("/api/auth/profile", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((prof) => {
          if (prof?.success && prof?.profile) {
            setUserPoints(Number(prof.profile.points_balance || 0));
          }
        })
        .catch(() => {});
      const params = new URLSearchParams();
      if (parsed.id) params.set("userId", String(parsed.id));
      if (parsed.phoneNumber) params.set("phoneNumber", String(parsed.phoneNumber));

      fetch(`/api/bookings?${params.toString()}`, { cache: "no-store" })
        .then((r) => {
          if (r.status === 401) {
            localStorage.removeItem("cinepolos_user");
            localStorage.removeItem("mtixx_user");
            router.replace(localePath("/login?next=/pesanan"));
            return null;
          }
          return r.json();
        })
        .then((bookRes) => {
          if (bookRes?.success) setBookings(bookRes.bookings || []);
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } catch {
      router.replace(localePath("/login?next=/pesanan"));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeBookings = useMemo(() => {
    return bookings.filter(
      (b) => (b.status === "PAID" || b.status === "CONFIRMED" || b.status === "PENDING") && !isBookingExpired(b)
    );
  }, [bookings]);

  const historyBookings = useMemo(() => {
    return bookings.filter((b) => {
      const isHist =
        isBookingExpired(b) ||
        ["FAILED", "EXPIRED", "CANCELLED"].includes(String(b.status || "").toUpperCase());
      if (!isHist) return false;
      if (historyRange === "ALL" || !nowMs) return true;
      const days = historyRange === "30_DAYS" ? 30 : 60;
      const cutoff = nowMs - days * 24 * 60 * 60 * 1000;
      return new Date(b.created_at).getTime() >= cutoff;
    });
  }, [bookings, historyRange, nowMs]);

  const listToRender = viewMode === "active" ? activeBookings : historyBookings;

  return (
    <div className="min-h-screen bg-[#FDF8F3] text-[#141414] selection:bg-[#D94E32]/15 selection:text-[#141414]">
      <header className="sticky top-0 z-40 bg-[#FDF8F3] border-b border-stone-200/80">
        <div className="w-full flex items-center justify-between px-4 sm:px-8 lg:px-12 xl:px-16 py-3.5">
          <Link href={localePath("/")} className="flex items-center">
            <img src="/logo_studyholic.svg" alt={brandDisplay} className="h-8 sm:h-9 w-auto" />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-stone-600">
            <Link href={localePath("/ruang")} className="hover:text-[#141414]">
              Booking Meja
            </Link>
            <span className="text-[#141414] font-bold">Pesanan Saya</span>
          </nav>

          <div className="flex items-center gap-2.5">
            {currentUser ? (
              <>
                <Link
                  href={localePath("/profil")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D94E32]/30 bg-[#D94E32]/8 px-3.5 py-1.5 text-xs font-bold text-[#D94E32] hover:bg-[#D94E32]/15 transition"
                  title="Saldo Poin Saya (1 Poin = Rp1)"
                >
                  <span>Poin Saya:</span>
                  <span className="tabular-nums">{formatRupiah(userPoints)}</span>
                </Link>
                <Link
                  href={localePath("/profil")}
                  className="rounded-full border border-stone-300 bg-white px-4 py-1.5 text-xs font-bold text-[#141414] hover:bg-stone-50"
                >
                  {currentUser.fullName?.split(" ")[0] || "Member"}
                </Link>
              </>
            ) : (
              <Link
                href={localePath("/login?next=/pesanan")}
                className="rounded-full bg-[#141414] px-4 py-1.5 text-xs font-bold text-white"
              >
                Masuk
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="w-full max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-5">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#D94E32]">
              {brandDisplay} • Riwayat &amp; QR Check-In
            </p>
            <h1 className="font-['Playfair_Display',Georgia,serif] text-3xl sm:text-4xl font-bold tracking-[-0.02em]">
              {isId ? "Pesanan Saya" : "My Bookings"}
            </h1>
            <p className="text-sm text-stone-600">
              {isId
                ? "Pantau jadwal sewa meja, status pembayaran, serta tampilkan QR booking saat check-in."
                : "Track your desk reservations, payment status, and check-in QR code."}
            </p>
          </div>

          <Link
            href={localePath("/ruang")}
            className="rounded-full bg-[#D94E32] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#c44228] transition"
          >
            + Booking Meja Baru
          </Link>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-full border border-stone-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode("active")}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                viewMode === "active"
                  ? "bg-[#141414] text-white"
                  : "text-stone-600 hover:text-[#141414]"
              }`}
            >
              {isId ? `Aktif (${activeBookings.length})` : `Active (${activeBookings.length})`}
            </button>
            <button
              type="button"
              onClick={() => setViewMode("history")}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                viewMode === "history"
                  ? "bg-[#141414] text-white"
                  : "text-stone-600 hover:text-[#141414]"
              }`}
            >
              {isId ? "Riwayat" : "History"}
            </button>
          </div>

          {viewMode === "history" && (
            <select
              value={historyRange}
              onChange={(e) => setHistoryRange(e.target.value)}
              className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-[#141414]"
            >
              <option value="30_DAYS">{isId ? "30 Hari Terakhir" : "Last 30 Days"}</option>
              <option value="2_MONTHS">{isId ? "2 Bulan Terakhir" : "Last 2 Months"}</option>
              <option value="ALL">{isId ? "Semua Riwayat" : "All History"}</option>
            </select>
          )}
        </div>

        {/* Orders List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div key={n} className="h-32 rounded-2xl bg-white border border-stone-200 animate-pulse" />
            ))}
          </div>
        ) : listToRender.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-white py-14 px-6 text-center space-y-3">
            <h2 className="font-['Playfair_Display',Georgia,serif] text-xl font-bold text-[#141414]">
              {viewMode === "active"
                ? isId ? "Belum ada booking aktif" : "No active bookings yet"
                : isId ? "Belum ada riwayat booking" : "No booking history yet"}
            </h2>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              {isId
                ? "Pilih tanggal, rentang jam, dan kursi favorit Anda di denah lantai Studyholic."
                : "Pick your date, hour range, and favorite seat on the Studyholic floor map."}
            </p>
            <div className="pt-2">
              <Link
                href={localePath("/ruang")}
                className="inline-block rounded-full bg-[#D94E32] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#c44228] transition"
              >
                {isId ? "Booking Meja Sekarang" : "Book a Desk Now"}
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            {listToRender.map((b) => {
              const expired = isBookingExpired(b);
              const isPending = b.status === "PENDING";
              const isFailed = ["FAILED", "EXPIRED", "CANCELLED"].includes(
                String(b.status || "").toUpperCase()
              );
              const detailHref = localePath(
                isPending
                  ? `/pembayaran/${encodeURIComponent(b.booking_code)}`
                  : `/pesanan/${encodeURIComponent(b.booking_code)}`
              );
              const timeRange = b.show_time
                ? b.end_time
                  ? `${String(b.show_time).slice(0, 5)} – ${String(b.end_time).slice(0, 5)} WIB`
                  : `${String(b.show_time).slice(0, 5)} WIB`
                : "-";

              return (
                <Link
                  key={b.id}
                  href={detailHref}
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-white border border-stone-200 p-5 shadow-2xs hover:shadow-md hover:border-[#D94E32]/50 transition"
                >
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold rounded-lg bg-[#FDF8F3] border border-stone-200 px-2.5 py-1 text-[#141414]">
                        {b.booking_code}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                          isFailed
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : isPending
                              ? "bg-amber-50 text-amber-800 border-amber-200"
                              : expired
                                ? "bg-stone-100 text-stone-600 border-stone-200"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                        }`}
                      >
                        {isFailed
                          ? b.status
                          : isPending
                            ? isId ? "Menunggu Pembayaran" : "Awaiting Payment"
                            : expired
                              ? isId ? "Selesai" : "Ended"
                              : isId ? "Lunas • Siap Check-In" : "Paid • Ready"}
                      </span>
                      {Number(b.points_used || 0) > 0 && (
                        <span className="rounded-full bg-[#FDF8F3] border border-[#D94E32]/30 px-2.5 py-0.5 text-[10px] font-bold text-[#D94E32] tabular-nums">
                          Pakai Poin -{formatRupiah(b.points_used)}
                        </span>
                      )}
                      {Number(b.points_earned || 0) > 0 && !isFailed && (
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 tabular-nums">
                          +{formatRupiah(b.points_earned)} Poin
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-extrabold text-[#141414]">
                      {b.room_name || b.studio_name || "Lantai 1"} • Kursi{" "}
                      <span className="text-[#D94E32]">{b.seats_list || b.desks_list || "-"}</span>
                    </h3>

                    <p className="text-xs text-stone-600 tabular-nums">
                      {formatDateLabel(b.show_date, isId)} • {timeRange}
                      {b.duration_hours ? ` (${b.duration_hours} jam)` : ""}
                    </p>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-stone-100">
                    <div className="text-base font-extrabold text-[#141414] tabular-nums">
                      {formatRupiah(b.total_amount)}
                    </div>
                    <span className="rounded-full bg-[#FDF8F3] border border-stone-200 group-hover:border-[#D94E32] group-hover:text-[#D94E32] px-3.5 py-1 text-[11px] font-bold text-stone-700 transition">
                      {isPending
                        ? isId ? "Bayar Sekarang →" : "Pay Now →"
                        : isId ? "Lihat QR & Invoice →" : "View QR & Invoice →"}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
