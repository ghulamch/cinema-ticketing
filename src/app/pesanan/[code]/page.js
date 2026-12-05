"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import QRCode from "qrcode";
import { SiteHeader } from "@/components/SiteHeader";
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

function TicketDetailContent() {
  const params = useParams();
  const router = useRouter();
  const { lang, localePath } = useLang();
  const isId = lang === "id";

  const code = decodeURIComponent(String(params?.code || ""));
  const [booking, setBooking] = useState(null);
  const [serviceFeePerTicket, setServiceFeePerTicket] = useState(0);
  const [loading, setLoading] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
    if (!raw) {
      router.replace(localePath("/login"));
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      const q = new URLSearchParams();
      if (parsed.id) q.set("userId", String(parsed.id));
      if (parsed.phoneNumber) q.set("phoneNumber", String(parsed.phoneNumber));

      fetch(`/api/bookings?${q.toString()}`, { cache: "no-store" })
        .then((r) => r.json())
        .then(async (res) => {
          if (res?.success) {
            if (typeof res.serviceFeePerTicket === "number") {
              setServiceFeePerTicket(res.serviceFeePerTicket);
            }
            const found = (res.bookings || []).find(
              (b) => String(b.booking_code).toUpperCase() === code.toUpperCase()
            );
            setBooking(found || null);
            if (found && !isShowExpired(found)) {
              try {
                const url = await QRCode.toDataURL(found.booking_code, {
                  width: 260,
                  margin: 1,
                  color: { dark: "#0F172A", light: "#FFFFFF" },
                });
                setQrDataUrl(url);
              } catch {}
            }
          }
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } catch {
      router.replace("/login");
    }
  }, [code, router]);

  const expired = booking ? isShowExpired(booking) : false;
  const seatsArr = booking?.seats_list
    ? String(booking.seats_list)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const seatsDetail = Array.isArray(booking?.seats_detail) ? booking.seats_detail : [];
  const seatCount = Number(booking?.seat_count || 0) > 0 ? Number(booking.seat_count) : Math.max(1, seatsArr.length);
  const unitPrice = Number(booking?.ticket_price || 0) || Math.round(Number(booking?.total_amount || 0) / seatCount);
  const dbTicketSubtotal = Number(booking?.ticket_subtotal || 0);
  const subtotal = dbTicketSubtotal > 0 ? dbTicketSubtotal : unitPrice * seatCount;
  const totalPaid = Number(booking?.total_amount ?? subtotal);
  const serviceFeeTotal = seatCount * serviceFeePerTicket;
  const discountAmount = Math.max(0, subtotal + serviceFeeTotal - totalPaid);
  const uniqueSeatPrices = new Set(seatsDetail.map((s) => Number(s.price || 0)).filter((p) => p > 0));
  const uniformSeatPrice = uniqueSeatPrices.size === 1 ? [...uniqueSeatPrices][0] : uniqueSeatPrices.size === 0 ? unitPrice : null;

  return (
    <div style={AMBIENT_BG} className="min-h-screen text-slate-900">
      <SiteHeader />

      <main className="mx-auto max-w-4xl px-4 sm:px-6 pt-8 pb-24 space-y-6">
        {/* Breadcrumb */}
        <div className="text-xs text-slate-500 truncate">
          <Link href={localePath("/")} className="hover:underline">
            {isId ? "Beranda" : "Home"}
          </Link>{" "}
          /{" "}
          <Link href={localePath("/pesanan")} className="hover:underline">
            {isId ? "Pesanan Saya" : "My Orders"}
          </Link>{" "}
          / <strong className="text-slate-800">{code}</strong>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push(localePath("/pesanan"))}
            className="w-8 h-8 rounded-full hover:bg-slate-200/70 flex items-center justify-center text-slate-700"
            aria-label={isId ? "Kembali" : "Back"}
          >
            ←
          </button>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            {expired
              ? isId ? "Detail Transaksi" : "Transaction Details"
              : isId ? "Detail & Redeem E-Tiket" : "E-Ticket Details & Redeem"}
          </h1>
        </div>

        {loading ? (
          <div className="h-72 rounded-2xl bg-white/80 border border-slate-200 animate-pulse" />
        ) : !booking ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-3">
            <p className="text-sm font-bold text-slate-800">
              {isId ? "Tiket tidak ditemukan" : "Ticket not found"}
            </p>
            <Link
              href={localePath("/pesanan")}
              className="inline-block rounded-full bg-slate-900 px-5 py-2 text-xs font-bold text-white"
            >
              {isId ? "Kembali ke Pesanan Saya" : "Back to My Orders"}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* Left 2 Columns: Ticket Info & Cost Breakdown */}
            <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-xs">
              {/* Top Movie Header */}
              <div className="p-5 sm:p-6 flex items-start gap-4 border-b border-slate-100">
                <img
                  src={booking.poster_src || "/poster-hunger-games.jpg"}
                  alt={booking.movie_title || "Film"}
                  className="w-24 sm:w-28 aspect-[2/3] rounded-xl object-cover bg-slate-100 shrink-0 border border-slate-200/70"
                />
                <div className="min-w-0 space-y-2">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                      expired
                        ? "bg-slate-100 text-slate-600 border-slate-200"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                    }`}
                  >
                    {expired
                      ? isId ? "Sudah Tayang • Tidak Dapat Diredeem" : "Ended • Cannot Redeem"
                      : isId ? "Tiket Aktif • Siap Dipindai" : "Active • Ready to Scan"}
                  </span>
                  <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
                    {booking.movie_title || "Film Cinépolos"}
                  </h2>
                  <p className="text-xs font-semibold text-slate-700">
                    {booking.cinema_name || BRAND.brandName} • {booking.studio_name || "Studio 1"}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {booking.show_date
                      ? new Date(booking.show_date).toLocaleDateString(isId ? "id-ID" : "en-US", {
                          weekday: "long",
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })
                      : "-"}{" "}
                    • {booking.show_time ? `${String(booking.show_time).slice(0, 5)} WIB` : "-"}
                  </p>
                </div>
              </div>

              {/* Seats & Booking Meta */}
              <div className="p-5 sm:p-6 grid grid-cols-2 sm:grid-cols-3 gap-4 border-b border-slate-100 bg-slate-50/50 text-xs">
                <div>
                  <span className="block text-[11px] text-slate-500 mb-0.5">
                    {isId ? "Kode Booking" : "Booking Code"}
                  </span>
                  <strong className="font-mono text-sm text-slate-900">{booking.booking_code}</strong>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500 mb-0.5">
                    {isId ? "Kursi Dipilih" : "Selected Seats"}
                  </span>
                  <strong className="text-sm text-amber-700">{booking.seats_list || "-"}</strong>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500 mb-0.5">
                    {isId ? "Waktu Transaksi" : "Transaction Time"}
                  </span>
                  <strong className="text-slate-800 tabular-nums">
                    {booking.created_at
                      ? new Date(booking.created_at).toLocaleString(isId ? "id-ID" : "en-US", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "-"}
                  </strong>
                </div>
              </div>

              {/* Rincian Biaya */}
              <div className="p-5 sm:p-6 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  {isId ? "Rincian Biaya" : "Payment Breakdown"}
                </h3>
                <div className="space-y-2 text-xs text-slate-600">
                  <div className="flex justify-between gap-4">
                    <div>
                      <span>
                        {isId ? "Harga Tiket" : "Ticket Price"}{" "}
                        {uniformSeatPrice !== null
                          ? `(${seatCount}× ${formatRupiah(uniformSeatPrice)})`
                          : `(${seatCount} ${isId ? "kursi" : "seats"})`}
                      </span>
                      {uniformSeatPrice === null && seatsDetail.length > 0 && (
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {seatsDetail.map((s) => `${s.code} (${formatRupiah(s.price)})`).join(", ")}
                        </p>
                      )}
                    </div>
                    <span className="font-semibold text-slate-900 tabular-nums shrink-0">{formatRupiah(subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>
                      {isId ? "Biaya Layanan" : "Service Fee"} ({seatCount}× {formatRupiah(serviceFeePerTicket)})
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(serviceFeeTotal)}
                    </span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-[#0E8A78]">
                      <span>{isId ? "Potongan Promo" : "Promo Discount"}</span>
                      <span className="font-semibold tabular-nums">-{formatRupiah(discountAmount)}</span>
                    </div>
                  )}
                  <div className="pt-2.5 border-t border-dashed border-slate-200 flex justify-between items-center text-sm">
                    <span className="font-bold text-slate-900">
                      {isId ? "Total Dibayar" : "Total Paid"}
                    </span>
                    <span className="font-extrabold text-slate-900 tabular-nums">
                      {formatRupiah(totalPaid)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: QR Code Redeem Stub (ONLY if not expired) */}
            <div className="rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 text-center space-y-4 shadow-xs">
              {expired ? (
                <div className="py-6 space-y-3">
                  <div className="mx-auto w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
                    <i className="fi fi-rr-clock text-xl leading-none" aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {isId ? "Penayangan Telah Berakhir" : "Screening Has Ended"}
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {isId
                      ? "Jadwal tayang untuk tiket ini sudah lewat sehingga QR Code redeem tidak lagi tersedia."
                      : "The showtime for this ticket has passed, so the redeem QR code is no longer available."}
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-900">
                      {isId ? "QR Code E-Tiket" : "E-Ticket QR Code"}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {isId
                        ? "Tunjukkan kepada petugas di pintu masuk studio."
                        : "Present this code to the staff at the studio entrance."}
                    </p>
                  </div>

                  <div className="mx-auto w-48 h-48 rounded-2xl border border-slate-200 bg-white p-3 flex items-center justify-center">
                    {qrDataUrl ? (
                      <img src={qrDataUrl} alt={`QR ${booking.booking_code}`} className="w-full h-full object-contain" />
                    ) : (
                      <div className="w-full h-full rounded-xl bg-slate-100 animate-pulse" />
                    )}
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 py-2 px-3">
                    <span className="block text-[10px] text-slate-400 uppercase">
                      {isId ? "Kode Booking" : "Booking Code"}
                    </span>
                    <strong className="font-mono text-sm tracking-wider text-slate-900">
                      {booking.booking_code}
                    </strong>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function TicketDetailPage() {
  return (
    <Suspense fallback={<div style={AMBIENT_BG} className="min-h-screen" />}>
      <TicketDetailContent />
    </Suspense>
  );
}
