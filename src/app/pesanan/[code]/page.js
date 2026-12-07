"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useLang } from "@/lib/i18n";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";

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
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "Studyholic").replace(
    /cin[eé]mora|workmora/gi,
    "Studyholic"
  );

  const code = decodeURIComponent(String(params?.code || ""));
  const [booking, setBooking] = useState(null);
  const [serviceFeePerTicket, setServiceFeePerTicket] = useState(0);
  const [loading, setLoading] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [payQrDataUrl, setPayQrDataUrl] = useState("");
  const [checkingStatus, setCheckingStatus] = useState(false);

  const loadBooking = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
      if (!raw) {
        router.replace(localePath("/login"));
        return;
      }
      const parsed = JSON.parse(raw);
      const q = new URLSearchParams();
      if (parsed.id) q.set("userId", String(parsed.id));
      if (parsed.phoneNumber) q.set("phoneNumber", String(parsed.phoneNumber));

      const res = await fetch(`/api/bookings?${q.toString()}`, { cache: "no-store" }).then((r) => r.json());
      if (res?.success) {
        if (typeof res.serviceFeePerTicket === "number") {
          setServiceFeePerTicket(res.serviceFeePerTicket);
        }
        const found = (res.bookings || []).find(
          (b) => String(b.booking_code).toUpperCase() === code.toUpperCase()
        );
        setBooking(found || null);
        if (found && (found.status === "PAID" || found.status === "CONFIRMED") && !isShowExpired(found)) {
          try {
            const url = await QRCode.toDataURL(found.booking_code, {
              width: 260,
              margin: 1,
              color: { dark: "#0F172A", light: "#FFFFFF" },
            });
            setQrDataUrl(url);
          } catch {}
        } else if (found?.qr_string && !found?.qr_data_uri) {
          try {
            const payUrl = await QRCode.toDataURL(found.qr_string, {
              width: 260,
              margin: 1,
              color: { dark: "#0F172A", light: "#FFFFFF" },
            });
            setPayQrDataUrl(payUrl);
          } catch {}
        }
      }
    } catch {
      router.replace(localePath("/login"));
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    loadBooking(true);
  }, [code]);

  const handleCheckPaymentStatus = async (silent = false) => {
    if (!booking?.booking_code || checkingStatus) return;
    if (!silent) setCheckingStatus(true);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(booking.booking_code)}/status`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (data.success && data.status && data.status !== booking.status) {
        await loadBooking(false);
      }
    } catch {
      // ignore transient poll error
    } finally {
      if (!silent) setCheckingStatus(false);
    }
  };

  useEffect(() => {
    if (!booking || booking.status !== "PENDING") return;
    const timer = setInterval(() => {
      handleCheckPaymentStatus(true);
    }, 5000);
    return () => clearInterval(timer);
  }, [booking?.booking_code, booking?.status]);

  const expired = booking ? isShowExpired(booking) : false;
  const isPendingPayment = booking?.status === "PENDING";
  const isFailedOrExpired = ["FAILED", "EXPIRED", "CANCELLED"].includes(String(booking?.status || "").toUpperCase());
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
  const channelFeeTotal = Number(booking?.channel_fee || 0);
  const discountAmount = Math.max(0, subtotal + serviceFeeTotal + channelFeeTotal - totalPaid);
  const uniqueSeatPrices = new Set(seatsDetail.map((s) => Number(s.price || 0)).filter((p) => p > 0));
  const uniformSeatPrice = uniqueSeatPrices.size === 1 ? [...uniqueSeatPrices][0] : uniqueSeatPrices.size === 0 ? unitPrice : null;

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
            <Link href={localePath("/pesanan")} className="text-[#141414] font-bold">
              Pesanan Saya
            </Link>
          </nav>

          <Link
            href={localePath("/pesanan")}
            className="rounded-full border border-stone-300 bg-white px-4 py-1.5 text-xs font-bold text-[#141414] hover:bg-stone-50"
          >
            ← Semua Pesanan
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 sm:px-6 pt-8 pb-24 space-y-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push(localePath("/pesanan"))}
            className="w-8 h-8 rounded-full border border-stone-200 bg-white hover:bg-stone-50 flex items-center justify-center text-[#141414] cursor-pointer"
            aria-label={isId ? "Kembali" : "Back"}
          >
            ←
          </button>
          <h1 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-bold text-[#141414]">
            {expired
              ? isId ? "Detail Transaksi" : "Transaction Details"
              : isId ? "Detail & QR Booking" : "Booking Details & QR"}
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
                  src={booking.poster_src || "/spaces/hot-desk.jpg"}
                  alt={booking.space_title || booking.movie_title || BRAND.brandName}
                  className="w-24 sm:w-28 aspect-[2/3] rounded-xl object-cover bg-slate-100 shrink-0 border border-slate-200/70"
                />
                <div className="min-w-0 space-y-2">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                      isFailedOrExpired
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : isPendingPayment
                        ? "bg-amber-50 text-amber-800 border-amber-200"
                        : expired
                        ? "bg-slate-100 text-slate-600 border-slate-200"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                    }`}
                  >
                    {isFailedOrExpired
                      ? isId ? `Pembayaran ${booking.status}` : `Payment ${booking.status}`
                      : isPendingPayment
                      ? isId ? "Menunggu Pembayaran" : "Awaiting Payment"
                      : expired
                      ? isId ? "Sesi Berakhir" : "Ended"
                      : isId ? "Booking Aktif • Siap Check-In" : "Active • Ready to Check-In"}
                  </span>
                  <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
                    {booking.space_title || booking.movie_title || `${BRAND.brandName} Space`}
                  </h2>
                  <p className="text-xs font-semibold text-slate-700">
                    {booking.venue_name || booking.cinema_name || BRAND.brandName} • {booking.room_name || booking.studio_name || "Lantai 1"}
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
                    • {booking.show_time
                      ? booking.end_time
                        ? `${String(booking.show_time).slice(0, 5)} – ${String(booking.end_time).slice(0, 5)} WIB`
                        : `${String(booking.show_time).slice(0, 5)} WIB`
                      : "-"}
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
                  {channelFeeTotal > 0 && (
                    <div className="flex justify-between">
                      <span>
                        {isId ? "Biaya Pembayaran" : "Payment Fee"} ({booking.payment_method || "Gateway"})
                      </span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(channelFeeTotal)}
                      </span>
                    </div>
                  )}
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-[var(--brand-primary)]">
                      <span>{isId ? "Potongan Promo" : "Promo Discount"}</span>
                      <span className="font-semibold tabular-nums">-{formatRupiah(discountAmount)}</span>
                    </div>
                  )}
                  <div className="pt-2.5 border-t border-dashed border-slate-200 flex justify-between items-center text-sm">
                    <span className="font-bold text-slate-900">
                      {isPendingPayment
                        ? isId ? "Total Tagihan" : "Total Due"
                        : isId ? "Total Dibayar" : "Total Paid"}
                    </span>
                    <span className="font-extrabold text-slate-900 tabular-nums">
                      {formatRupiah(totalPaid)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Payment Gateway Checkout OR E-Ticket QR Stub */}
            <div className="rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 text-center space-y-4 shadow-xs">
              {isFailedOrExpired ? (
                <div className="py-6 space-y-3">
                  <div className="mx-auto w-12 h-12 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 font-bold text-lg">
                    ✕
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {isId ? "Pembayaran Tidak Berhasil" : "Payment Unsuccessful"}
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {isId
                      ? `Status transaksi ini adalah ${booking.status}. Silakan buat pesanan baru.`
                      : `This transaction is ${booking.status}. Please place a new booking.`}
                  </p>
                </div>
              ) : isPendingPayment ? (
                <>
                  <div className="space-y-1">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                      {booking.payment_method || "QRIS"}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900">
                      {isId ? "Selesaikan Pembayaran" : "Complete Payment"}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {booking.va_number
                        ? isId
                          ? "Transfer ke nomor Virtual Account berikut untuk menyelesaikan pembayaran."
                          : "Transfer to the following Virtual Account number to complete payment."
                        : isId
                        ? "Pindai kode QR untuk menyelesaikan pembayaran."
                        : "Scan the QR code to complete payment."}
                    </p>
                  </div>

                  {booking.va_number && (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2">
                      <span className="inline-block rounded-full bg-white border border-emerald-200 px-2.5 py-0.5 text-[10px] font-extrabold text-[var(--brand-primary-dark)]">
                        {booking.bank_code || booking.payment_method || "VIRTUAL ACCOUNT"}
                      </span>
                      <div>
                        <span className="block text-[10px] text-slate-500">
                          {isId ? "Nomor Virtual Account" : "Virtual Account Number"}
                        </span>
                        <strong className="block font-mono text-base tracking-wider text-slate-900 select-all">
                          {booking.va_number}
                        </strong>
                      </div>
                    </div>
                  )}

                  {(booking.qr_data_uri || booking.qr_code_url || payQrDataUrl) && (
                    <div className="space-y-2.5">
                      <div className="mx-auto w-48 h-48 rounded-2xl border border-slate-200 bg-white p-3 flex items-center justify-center">
                        <img
                          src={booking.qr_data_uri || booking.qr_code_url || payQrDataUrl}
                          alt={`QR Pembayaran ${booking.booking_code}`}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <a
                        href={booking.qr_data_uri || booking.qr_code_url || payQrDataUrl}
                        download={`QR-${booking.booking_code}.svg`}
                        className="inline-block rounded-full border border-slate-300 bg-white hover:bg-slate-50 px-4 py-1.5 text-[11px] font-bold text-slate-700 transition"
                      >
                        {isId ? "Unduh QR" : "Download QR"}
                      </a>
                    </div>
                  )}

                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      disabled={checkingStatus}
                      onClick={() => handleCheckPaymentStatus(false)}
                      className="w-full rounded-full bg-[var(--brand-primary-dark)] hover:bg-[var(--brand-primary-darker)] py-2.5 text-xs font-bold text-white disabled:opacity-50 transition"
                    >
                      {checkingStatus
                        ? isId ? "Memeriksa Status..." : "Checking Status..."
                        : isId ? "↻ Cek Status Pembayaran" : "↻ Check Payment Status"}
                    </button>
                  </div>
                </>
              ) : expired ? (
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
    <Suspense fallback={<div className="min-h-screen bg-[#FDF8F3]" />}>
      <TicketDetailContent />
    </Suspense>
  );
}
