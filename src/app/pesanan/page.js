"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { slugifyTitle } from "@/lib/slug";
import { SiteHeader } from "@/components/SiteHeader";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { useLang } from "@/lib/i18n";
import { BRAND, AMBIENT_BG } from "@/lib/brand";

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

function isShowExpired(booking) {
  if (!booking?.show_date) return false;
  const d = new Date(booking.show_date);
  if (Number.isNaN(d.getTime())) return false;
  const endOfShowDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
  return endOfShowDay.getTime() < Date.now();
}

function formatShowDate(dateStr, isId) {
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

  const [bookings, setBookings] = useState([]);
  const [suggestedMovies, setSuggestedMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState("active"); // "active" | "history"
  const [historyRange, setHistoryRange] = useState("2_MONTHS"); // "30_DAYS" | "2_MONTHS" | "ALL"
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    setNowMs(Date.now());
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
    if (!raw) {
      router.replace(localePath("/login"));
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      const params = new URLSearchParams();
      if (parsed.id) params.set("userId", String(parsed.id));
      if (parsed.phoneNumber) params.set("phoneNumber", String(parsed.phoneNumber));

      Promise.all([
        fetch(`/api/bookings?${params.toString()}`, { cache: "no-store" }).then((r) => {
          if (r.status === 401) {
            localStorage.removeItem("cinepolos_user");
            localStorage.removeItem("mtixx_user");
            router.replace(localePath("/login"));
            return null;
          }
          return r.json();
        }),
        fetch("/api/spaces", { cache: "no-store" }).then((r) => r.json()),
      ])
        .then(([bookRes, spaceRes]) => {
          if (bookRes?.success) setBookings(bookRes.bookings || []);
          if (spaceRes?.success && spaceRes.data?.availableSpaces) {
            setSuggestedMovies(spaceRes.data.availableSpaces.slice(0, 4));
          }
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } catch {
      router.replace(localePath("/login"));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeBookings = useMemo(() => {
    return bookings.filter(
      (b) => (b.status === "PAID" || b.status === "CONFIRMED" || b.status === "PENDING") && !isShowExpired(b)
    );
  }, [bookings]);

  const historyBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (historyRange === "ALL" || !nowMs) return true;
      const created = new Date(b.created_at).getTime();
      const diffDays = (nowMs - created) / (1000 * 60 * 60 * 24);
      return historyRange === "30_DAYS" ? diffDays <= 30 : diffDays <= 60;
    });
  }, [bookings, historyRange, nowMs]);

  const listToRender = viewMode === "active" ? activeBookings : historyBookings;

  return (
    <div style={AMBIENT_BG} className="min-h-screen text-slate-900">
      <SiteHeader />

      <main className="mx-auto max-w-5xl px-4 sm:px-6 pt-8 pb-24 space-y-6">
        {/* Breadcrumb */}
        <div className="text-xs text-slate-500">
          <Link href={localePath("/")} className="hover:underline">
            {isId ? "Beranda" : "Home"}
          </Link>{" "}
          /{" "}
          {viewMode === "active" ? (
            <strong className="text-slate-800">{isId ? "Pesanan Saya" : "My Orders"}</strong>
          ) : (
            <>
              <button type="button" onClick={() => setViewMode("active")} className="hover:underline">
                {isId ? "Pesanan Saya" : "My Orders"}
              </button>{" "}
              / <strong className="text-slate-800">{isId ? "Riwayat pesanan" : "Order history"}</strong>
            </>
          )}
        </div>

        {/* Title & Toggle */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {viewMode === "history" && (
              <button
                type="button"
                onClick={() => setViewMode("active")}
                className="w-8 h-8 rounded-full hover:bg-slate-200/70 flex items-center justify-center text-slate-700"
                aria-label={isId ? "Kembali" : "Back"}
              >
                ←
              </button>
            )}
            <h1 className="text-2xl font-bold text-slate-900">
              {viewMode === "active"
                ? isId ? "Pesanan Saya" : "My Orders"
                : isId ? "Riwayat pesanan" : "Order history"}
            </h1>
          </div>

          {viewMode === "active" && (
            <button
              type="button"
              onClick={() => setViewMode("history")}
              className="flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50 transition shadow-2xs"
            >
              <i className="fi fi-rr-time-past text-sm leading-none text-slate-600" aria-hidden="true" />
              <span>{isId ? "Riwayat pesanan" : "Order history"}</span>
            </button>
          )}
        </div>

        {/* History Range Filter */}
        {viewMode === "history" && (
          <div className="flex items-center gap-2">
            {[
              { id: "30_DAYS", label: isId ? "30 hari terakhir" : "Last 30 days" },
              { id: "2_MONTHS", label: isId ? "2 bulan terakhir" : "Last 2 months" },
              { id: "ALL", label: isId ? "Semua" : "All" },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setHistoryRange(pill.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  historyRange === pill.id
                    ? "bg-slate-900 text-white"
                    : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        )}

        {/* Orders List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div key={n} className="h-32 rounded-2xl bg-white/80 border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : listToRender.length === 0 ? (
          <div className="rounded-2xl bg-[#E6EFF0]/70 border border-slate-200/70 py-14 px-6 text-center space-y-3">
            <div className="mx-auto w-11 h-11 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[var(--brand-primary)]">
              <i className="fi fi-rr-clapperboard-play text-xl leading-none" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-slate-900">
              {viewMode === "active"
                ? isId ? "Yuk booking ruang kerja hari ini!" : "Let's book a workspace today!"
                : isId ? "Belum ada riwayat reservasi" : "No booking history yet"}
            </h2>
            <p className="text-xs text-slate-600">
              {isId
                ? "Pilih hot desk, focus pod, atau ruang meeting untuk produktivitas maksimal!"
                : "Pick a hot desk, focus pod, or meeting room for peak productivity!"}
            </p>
            <div className="pt-2">
              <Link
                href={localePath("/ruang")}
                className="inline-block rounded-full border border-slate-800 bg-white px-5 py-2 text-xs font-bold text-slate-900 hover:bg-slate-50 transition"
              >
                {isId ? "Lihat ruang tersedia" : "Browse available spaces"}
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            {listToRender.map((b) => {
              const expired = isShowExpired(b);
              const isPending = b.status === "PENDING";
              const isFailed = ["FAILED", "EXPIRED", "CANCELLED"].includes(String(b.status || "").toUpperCase());
              const detailHref = localePath(
                isPending
                  ? `/pembayaran/${encodeURIComponent(b.booking_code)}`
                  : `/pesanan/${encodeURIComponent(b.booking_code)}`
              );
              return (
                <Link
                  key={b.id}
                  href={detailHref}
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-white border border-slate-200/90 p-4 shadow-2xs hover:shadow-md hover:border-slate-300 transition"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    {/* Left Movie Poster */}
                    <img
                      src={b.poster_src || "/poster-hotdesk.jpg"}
                      alt={b.space_title || b.movie_title || "Ruang Kerja"}
                      className="w-20 sm:w-22 aspect-[2/3] rounded-xl object-cover bg-slate-100 shrink-0 border border-slate-200/70"
                    />

                    {/* Ticket Info */}
                    <div className="min-w-0 space-y-1.5 py-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                          {b.space_title || b.movie_title || `Ruang ${BRAND.brandName}`}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                            isFailed
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : isPending
                              ? "bg-amber-50 text-amber-800 border-amber-200"
                              : expired
                              ? "bg-slate-100 text-slate-600 border-slate-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          {isFailed
                            ? b.status
                            : isPending
                            ? isId ? "Menunggu Pembayaran" : "Awaiting Payment"
                            : expired
                            ? isId ? "Selesai" : "Ended"
                            : isId ? "Reservasi Aktif" : "Active"}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 truncate">
                        {b.venue_name || b.cinema_name || BRAND.brandName} • {b.room_name || b.studio_name || "Zona Kerja"}
                      </p>

                      <p className="text-xs text-slate-500 tabular-nums">
                        {formatShowDate(b.show_date, isId)} •{" "}
                        {b.show_time ? `${String(b.show_time).slice(0, 5)} WIB` : "09:00 WIB"}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs">
                        <span className="text-slate-500">
                          {isId ? "Kode:" : "Code:"}{" "}
                          <strong className="font-mono text-slate-800">{b.booking_code}</strong>
                        </span>
                        <span className="text-slate-500">
                          {b.booking_scope === "WHOLE_ROOM"
                            ? isId ? "Tipe:" : "Scope:"
                            : isId ? "Meja:" : "Desks:"}{" "}
                          <strong className="text-amber-700">
                            {b.booking_scope === "WHOLE_ROOM" ? "Seluruh Ruangan" : b.desks_list || b.seats_list || "-"}
                          </strong>
                        </span>
                        <span className="font-extrabold text-slate-900 tabular-nums">
                          {formatRupiah(b.total_amount)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Action Pill */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                        expired
                          ? "border border-slate-300 bg-white text-slate-800 group-hover:bg-slate-50"
                          : "bg-[var(--brand-primary-dark)] text-white group-hover:bg-[var(--brand-primary-darker)]"
                      }`}
                    >
                      <span>
                        {isPending
                          ? isId ? "Bayar Sekarang" : "Pay Now"
                          : expired
                          ? isId ? "Lihat Detail" : "View Details"
                          : isId ? "Redeem & Detail" : "Redeem & Details"}
                      </span>
                      <span>→</span>
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Workspace Suggestion */}
        {suggestedMovies.length > 0 && (
          <section className="pt-4 space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              {isId ? "Rekomendasi Ruang Kerja" : "Workspace Suggestion"}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {suggestedMovies.map((m) => (
                <Link
                  key={m.id}
                  href={localePath(`/ruang/${slugifyTitle(m.title)}`)}
                  className="group space-y-2"
                >
                  <div className="aspect-[2/3] w-full overflow-hidden rounded-xl bg-slate-200 shadow-xs">
                    <img
                      src={m.posterSrc || "/poster-hotdesk.jpg"}
                      alt={m.title}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <p className="text-xs font-bold text-slate-900 uppercase truncate">{m.title}</p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
      <MobileBottomNav active="pesanan" />
    </div>
  );
}
