"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CinemaSeatVisual } from "@/components/CinemaSeat";
import { computePromoDiscount, isPromoExpired } from "@/lib/promo-utils";

const formatRupiah = (n) => "Rp " + (Number(n) || 0).toLocaleString("id-ID");

export default function AdminPosTab({
  schedules = [],
  movies = [],
  selectedDate,
  onBookingComplete,
}) {
  const [posDate, setPosDate] = useState(
    selectedDate || new Date().toISOString().slice(0, 10)
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [activeScheduleId, setActiveScheduleId] = useState(null);

  const [seatMapData, setSeatMapData] = useState(null);
  const [loadingSeats, setLoadingSeats] = useState(false);
  const [selectedSeats, setSelectedSeats] = useState([]);

  const [paymentMethods, setPaymentMethods] = useState([]);
  const [selectedPayment, setSelectedPayment] = useState("Tunai");
  const [cashReceived, setCashReceived] = useState("");

  const [promos, setPromos] = useState([]);
  const [appliedPromoId, setAppliedPromoId] = useState("");
  const [serviceFeePerTicket, setServiceFeePerTicket] = useState(4000);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    if (selectedDate) setPosDate(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    fetch("/api/payment-methods", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const list = d.paymentMethods || d.methods;
        if (d.success && Array.isArray(list)) {
          setPaymentMethods(list.filter((m) => m.is_active !== false));
        }
      })
      .catch(() => { });

    fetch("/api/promos", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.promos)) {
          setPromos(d.promos.filter((p) => p.is_active !== false));
        }
      })
      .catch(() => { });

    fetch("/api/pricing", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.settings?.serviceFeePerTicket !== undefined) {
          setServiceFeePerTicket(Number(d.settings.serviceFeePerTicket) || 0);
        }
      })
      .catch(() => { });
  }, []);

  const movieById = useMemo(() => {
    const map = new Map();
    movies.forEach((m) => map.set(Number(m.id), m));
    return map;
  }, [movies]);

  const filteredSchedules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return schedules.filter((s) => {
      if (s.status !== "OPEN") return false;
      const dateStr = s.slot_date || s.show_date;
      const dateMatch = !posDate || String(dateStr).slice(0, 10) === posDate;
      const titleStr = s.space_title || s.movie_title || "";
      const roomStr = s.room_name || s.studio_name || "";
      const textMatch =
        !q ||
        String(titleStr).toLowerCase().includes(q) ||
        String(roomStr).toLowerCase().includes(q);
      return dateMatch && textMatch;
    });
  }, [schedules, posDate, searchQuery]);

  const loadScheduleSeats = useCallback(async (schedId) => {
    if (!schedId) return;
    setActiveScheduleId(schedId);
    setSelectedSeats([]);
    setErrorMsg("");
    setReceipt(null);
    setLoadingSeats(true);
    try {
      const res = await fetch(`/api/slots/${schedId}/desks`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        const desks = data.desks || [];
        setSeatMapData({
          ...data,
          schedule: data.slot,
          seats: desks,
          bookedSeatIds: desks.filter((d) => d.status === "BOOKED").map((d) => d.id),
          lockedByOthersIds: desks.filter((d) => d.status === "LOCKED_BY_OTHER").map((d) => d.id),
        });
      } else {
        setErrorMsg(data.error || "Gagal memuat denah meja.");
      }
    } catch {
      setErrorMsg("Gagal menghubungi server untuk denah meja.");
    } finally {
      setLoadingSeats(false);
    }
  }, []);

  const activeSchedule = seatMapData?.schedule || null;

  const getSeatUnitPrice = useCallback(
    (seat) => {
      const base = Number(activeSchedule?.base_price || 35000);
      const tier = String(seat?.desk_tier || seat?.seat_tier || "STANDARD").toUpperCase();
      if (tier === "VIP") {
        return Math.max(0, base + Number(activeSchedule?.vip_surcharge ?? 15000));
      }
      if (tier === "SWEETBOX" || tier === "COUPLE") {
        return Math.max(
          0,
          base + Math.round(Number(activeSchedule?.sweetbox_surcharge ?? 20000) / 2)
        );
      }
      return Math.max(0, base);
    },
    [activeSchedule]
  );

  const seatGrid = useMemo(() => {
    const rows = seatMapData?.seats || [];
    const bookedIds = new Set((seatMapData?.bookedSeatIds || []).map(Number));
    const lockedIds = new Set((seatMapData?.lockedByOthersIds || []).map(Number));

    const byRow = new Map();
    let maxCol = 0;
    for (const s of rows) {
      const rl = s.row_label;
      const col = Number(s.seat_number);
      if (col > maxCol) maxCol = col;
      if (!byRow.has(rl)) byRow.set(rl, new Map());
      byRow.get(rl).set(col, {
        ...s,
        isBooked: bookedIds.has(Number(s.id)),
        isLocked: lockedIds.has(Number(s.id)),
      });
    }
    const sortedRows = Array.from(byRow.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    return { sortedRows, maxCol };
  }, [seatMapData]);

  const toggleSeatPair = (seatsToToggle) => {
    if (seatsToToggle.some((s) => s.isBooked || s.isLocked)) return;
    const ids = seatsToToggle.map((s) => Number(s.id));
    const allSelected = ids.every((id) => selectedSeats.some((sel) => Number(sel.id) === id));
    setErrorMsg("");
    if (allSelected) {
      setSelectedSeats((prev) => prev.filter((sel) => !ids.includes(Number(sel.id))));
    } else {
      setSelectedSeats((prev) => {
        const next = [...prev];
        for (const s of seatsToToggle) {
          if (!next.some((sel) => Number(sel.id) === Number(s.id))) {
            next.push(s);
          }
        }
        return next.slice(0, 8);
      });
    }
  };

  const subtotal = useMemo(
    () => selectedSeats.reduce((sum, s) => sum + getSeatUnitPrice(s), 0),
    [selectedSeats, getSeatUnitPrice]
  );

  const serviceFeeTotal = selectedSeats.length * serviceFeePerTicket;

  const getPromoEligibility = useCallback(
    (p) => {
      if (!p || p.is_active === false) return { eligible: false, reason: "Tidak aktif" };
      if (isPromoExpired(p.valid_until)) return { eligible: false, reason: "Kedaluwarsa" };
      if (selectedSeats.length === 0) return { eligible: false, reason: "Pilih kursi dahulu" };
      if (selectedSeats.length < Number(p.min_tickets || 0)) {
        return { eligible: false, reason: `Min. ${p.min_tickets} tiket` };
      }
      if (subtotal < Number(p.min_spend || 0)) {
        return { eligible: false, reason: `Min. ${formatRupiah(p.min_spend)}` };
      }

      const spaceId = activeSchedule?.space_id || activeSchedule?.movie_id;
      let targetSpaces = [];
      try {
        targetSpaces = Array.isArray(p.target_space_ids || p.target_movie_ids)
          ? (p.target_space_ids || p.target_movie_ids).map(Number)
          : JSON.parse(p.target_space_ids || p.target_movie_ids || "[]").map(Number);
      } catch {
        targetSpaces = [];
      }
      if (p.target_space_id || p.target_movie_id) targetSpaces.push(Number(p.target_space_id || p.target_movie_id));
      if (spaceId && targetSpaces.length > 0 && !targetSpaces.includes(Number(spaceId))) {
        return { eligible: false, reason: "Bukan untuk ruang ini" };
      }

      let targetPms = [];
      try {
        targetPms = Array.isArray(p.target_payment_methods)
          ? p.target_payment_methods.map((x) => String(x).toLowerCase())
          : JSON.parse(p.target_payment_methods || "[]").map((x) => String(x).toLowerCase());
      } catch {
        targetPms = [];
      }
      if (targetPms.length > 0 && !targetPms.includes(selectedPayment.toLowerCase())) {
        return { eligible: false, reason: `Khusus ${targetPms.join(", ").toUpperCase()}` };
      }
      return { eligible: true, reason: "" };
    },
    [activeSchedule?.movie_id, selectedSeats.length, subtotal, selectedPayment]
  );

  const promoOptions = useMemo(() => {
    return promos
      .filter((p) => p.is_active !== false)
      .map((p) => ({ promo: p, ...getPromoEligibility(p) }));
  }, [promos, getPromoEligibility]);

  const eligiblePromos = useMemo(
    () => promoOptions.filter((item) => item.eligible).map((item) => item.promo),
    [promoOptions]
  );

  const appliedPromo = useMemo(
    () => eligiblePromos.find((p) => String(p.id) === String(appliedPromoId)) || null,
    [eligiblePromos, appliedPromoId]
  );

  const promoDiscount = useMemo(() => {
    if (!appliedPromo || selectedSeats.length === 0) return 0;
    return computePromoDiscount({
      promo: appliedPromo,
      ticketSubtotal: subtotal,
      seatUnitPrices: selectedSeats.map((s) => getSeatUnitPrice(s)),
    });
  }, [appliedPromo, selectedSeats, subtotal, getSeatUnitPrice]);

  const selectedPmObj =
    selectedPayment === "Tunai"
      ? null
      : paymentMethods.find((m) => m.name === selectedPayment) || null;
  const channelFee = selectedPayment === "Tunai" ? 0 : Number(selectedPmObj?.fee || 0);
  const totalPayable = Math.max(0, subtotal - promoDiscount + serviceFeeTotal + channelFee);
  const cashNum = Number(String(cashReceived).replace(/\D/g, "")) || 0;
  const changeAmount = selectedPayment === "Tunai" ? Math.max(0, cashNum - totalPayable) : 0;
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);

  const handleRefreshReceiptStatus = async () => {
    if (!receipt?.bookingCode || isCheckingStatus) return;
    setIsCheckingStatus(true);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(receipt.bookingCode)}/status`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok && data.success && data.status) {
        setReceipt((prev) =>
          prev
            ? {
                ...prev,
                status: data.status || prev.status,
              }
            : prev
        );
        if (activeScheduleId) {
          loadScheduleSeats(activeScheduleId);
        }
      }
    } catch (err) {
      console.error("Failed checking POS status:", err);
    } finally {
      setIsCheckingStatus(false);
    }
  };

  const handleCheckout = async () => {
    if (!activeSchedule || selectedSeats.length === 0 || isSubmitting) return;
    if (selectedPayment === "Tunai" && cashReceived !== "" && cashNum < totalPayable) {
      setErrorMsg("Uang tunai yang diterima kurang dari total tagihan.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spaceTitle: activeSchedule.space_title || activeSchedule.movie_title,
          slotId: activeSchedule.id,
          deskIds: selectedSeats.map((s) => Number(s.id)),
          seats: selectedSeats.map((s) => s.desk_number || `${s.row_label}${s.seat_number}`),
          paymentMethodId: selectedPmObj?.id || null,
          paymentMethodCode: selectedPmObj?.code || null,
          paymentMethod: selectedPayment,
          promoId: appliedPromo?.id || null,
          promoTitle: appliedPromo?.title || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Gagal memproses transaksi POS.");
        loadScheduleSeats(activeSchedule.id);
      } else {
        setReceipt({
          bookingCode: data.booking?.booking_code,
          status: data.booking?.status || "PAID",
          checkoutUrl: data.payment?.checkout_url || data.booking?.checkout_url || null,
          qrDataUri: data.payment?.qr_data_uri || data.booking?.qr_data_uri || null,
          qrCodeUrl: data.payment?.qr_code_url || data.booking?.qr_code_url || null,
          qrString: data.payment?.qr_string || data.booking?.qr_string || null,
          vaNumber: data.payment?.va_number || data.booking?.va_number || null,
          bankCode: data.payment?.bank_code || data.booking?.bank_code || null,
          paymentType: data.payment?.payment_type || data.booking?.payment_type || null,
          reference: data.payment?.reference || data.booking?.gateway_reference || null,
          movieTitle: activeSchedule.movie_title,
          cinemaName: activeSchedule.cinema_name,
          studioName: activeSchedule.studio_name,
          showDate: activeSchedule.show_date,
          showTime: String(activeSchedule.start_time || "").slice(0, 5),
          seats: selectedSeats.map((s) => `${s.row_label}${s.seat_number}`),
          paymentMethod: selectedPayment,
          totalAmount: Number(data.booking?.total_amount ?? totalPayable),
          cashReceived: selectedPayment === "Tunai" && cashNum > 0 ? cashNum : null,
          changeAmount: selectedPayment === "Tunai" && cashNum >= totalPayable ? cashNum - totalPayable : 0,
        });
        setSelectedSeats([]);
        setAppliedPromoId("");
        setCashReceived("");
        if (onBookingComplete) onBookingComplete();
        // Refresh desk map in background
        loadScheduleSeats(activeSchedule.id);
      }
    } catch {
      setErrorMsg("Koneksi terputus saat memproses transaksi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Filter Jadwal */}
      <div className="rounded-2xl bg-white p-5 border border-[var(--brand-primary-border)] shadow-[0_2px_12px_-4px_var(--brand-primary-shadow)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Kasir POS Penjualan Tiket (Walk-In)</h2>
            <p className="text-[11px] text-slate-500">
              Pilih jadwal tayang cabang, pilih kursi penonton (termasuk Sweetbox 2 kursi), lalu selesaikan pembayaran.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={posDate}
              onChange={(e) => setPosDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul film / studio..."
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-700 w-48"
            />
          </div>
        </div>

        {/* Schedule Picker Grid */}
        {filteredSchedules.length === 0 ? (
          <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
            Tidak ada jadwal tayang OPEN untuk tanggal {posDate}.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredSchedules.map((sch) => {
              const isSelected = Number(activeScheduleId) === Number(sch.id);
              const movieInfo = movieById.get(Number(sch.movie_id));
              const posterSrc = movieInfo?.poster_src || "/poster-hunger-games.jpg";
              return (
                <button
                  key={sch.id}
                  type="button"
                  onClick={() => loadScheduleSeats(sch.id)}
                  className={`group text-left rounded-2xl border p-3 transition flex items-center gap-3 ${isSelected
                    ? "border-[var(--brand-primary-dark)] bg-emerald-50/80 ring-2 ring-[var(--brand-primary-dark)]/25 shadow-sm"
                    : "border-slate-200 bg-white hover:border-[var(--brand-primary-dark)]/60 hover:bg-slate-50/80 hover:shadow-xs"
                    }`}
                >
                  <div className="w-12 h-16 rounded-xl overflow-hidden bg-slate-100 border border-slate-200/80 shrink-0 shadow-2xs">
                    <img
                      src={posterSrc}
                      alt={sch.movie_title || "Poster"}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-extrabold text-slate-900 line-clamp-1">
                        {sch.movie_title}
                      </p>
                      <span className="px-2 py-0.5 rounded-lg bg-[var(--brand-primary-dark)] text-white text-[11px] font-bold shrink-0 tabular-nums shadow-2xs">
                        {String(sch.start_time || "").slice(0, 5)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      {sch.studio_name}
                    </p>
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold">
                        {sch.studio_type || "REGULAR"}
                      </span>
                      {sch.age_rating && (
                        <span className="px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200/70 font-bold">
                          {sch.age_rating}
                        </span>
                      )}
                      {sch.end_time && (
                        <span className="text-slate-400 tabular-nums ml-auto">
                          s/d {String(sch.end_time).slice(0, 5)}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Receipt Banner if completed or pending PayBridge */}
      {receipt && (
        <div
          className={`rounded-2xl border p-5 space-y-3 ${
            receipt.status === "PENDING"
              ? "bg-amber-50 border-amber-300"
              : receipt.status === "FAILED" || receipt.status === "EXPIRED" || receipt.status === "CANCELLED"
              ? "bg-rose-50 border-rose-300"
              : "bg-emerald-50 border-emerald-300"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span
                className={`inline-block px-2.5 py-0.5 rounded-full text-white text-[10px] font-bold uppercase ${
                  receipt.status === "PENDING"
                    ? "bg-amber-600"
                    : receipt.status === "FAILED" || receipt.status === "EXPIRED" || receipt.status === "CANCELLED"
                    ? "bg-rose-600"
                    : "bg-emerald-600"
                }`}
              >
                {receipt.status === "PENDING"
                  ? "Menunggu Pembayaran PayBridge"
                  : receipt.status === "FAILED" || receipt.status === "EXPIRED" || receipt.status === "CANCELLED"
                  ? `Pembayaran ${receipt.status}`
                  : "Transaksi Berhasil"}
              </span>
              <h3 className="text-base font-extrabold text-slate-900 mt-1">
                Kode Booking: {receipt.bookingCode}
              </h3>
              <p className="text-xs text-slate-600">
                {receipt.movieTitle} • {receipt.studioName} ({receipt.showTime} WIB)
              </p>
              <p className="text-xs font-semibold text-slate-800 mt-0.5">
                Kursi: {receipt.seats.join(", ")} ({receipt.seats.length} tiket) • Metode: {receipt.paymentMethod} • Total: {formatRupiah(receipt.totalAmount)}
              </p>
              {receipt.reference && (
                <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                  Ref PayBridge: {receipt.reference}
                </p>
              )}
              {receipt.cashReceived !== null && (
                <p className="text-xs text-emerald-800 font-semibold">
                  Tunai Diterima: {formatRupiah(receipt.cashReceived)} • Kembalian: {formatRupiah(receipt.changeAmount)}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {receipt.status === "PENDING" && receipt.checkoutUrl && (
                <a
                  href={receipt.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition"
                >
                  Bayar / QR PayBridge ↗
                </a>
              )}
              {receipt.status === "PENDING" && (
                <button
                  type="button"
                  onClick={handleRefreshReceiptStatus}
                  disabled={isCheckingStatus}
                  className="px-4 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-bold hover:bg-amber-100 transition disabled:opacity-50"
                >
                  {isCheckingStatus ? "Mengecek..." : "Cek Status"}
                </button>
              )}
              {receipt.status === "PAID" && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-bold hover:bg-emerald-100 transition"
                >
                  Cetak Struk
                </button>
              )}
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="px-4 py-2 rounded-xl bg-[var(--brand-primary-dark)] text-white text-xs font-bold hover:bg-[var(--brand-primary-darker)] transition"
              >
                Tutup
              </button>
            </div>
          </div>
          {receipt.status === "PENDING" && receipt.vaNumber && (
            <div className="pt-3 border-t border-amber-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase text-amber-800">
                  Virtual Account {receipt.bankCode || receipt.paymentMethod}
                </span>
                <p className="font-mono text-lg font-black tracking-wider text-slate-900 select-all">
                  {receipt.vaNumber}
                </p>
              </div>
              <p className="text-xs text-amber-900">
                Minta pelanggan transfer ke nomor VA di atas sesuai nominal tagihan, lalu klik <strong>Cek Status</strong>.
              </p>
            </div>
          )}
          {receipt.status === "PENDING" && (receipt.qrDataUri || receipt.qrCodeUrl) && (
            <div className="pt-3 border-t border-amber-200 flex items-center gap-4">
              <div className="p-2 rounded-xl bg-white border border-amber-200 shrink-0">
                <img
                  src={receipt.qrDataUri || receipt.qrCodeUrl}
                  alt="QR Pembayaran PayBridge"
                  className="w-24 h-24 object-contain"
                />
              </div>
              <p className="text-xs text-amber-900">
                Minta pelanggan memindai kode QR di samping atau buka link PayBridge, lalu klik <strong>Cek Status</strong> untuk memperbarui status tiket.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Seat Picker & Payment Panel */}
      {activeScheduleId && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left: Seat Map */}
          <div className="lg:col-span-2 rounded-2xl bg-white p-5 border border-[var(--brand-primary-border)] shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Pilih Kursi — {activeSchedule?.movie_title || "..."}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {activeSchedule?.cinema_name} • {activeSchedule?.studio_name} • Harga Dasar {formatRupiah(activeSchedule?.base_price)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <CinemaSeatVisual variant="STANDARD" size="xs" /> Standard
                </span>
                <span className="inline-flex items-center gap-1">
                  <CinemaSeatVisual variant="VIP" size="xs" /> VIP
                </span>
                <span className="inline-flex items-center gap-1">
                  <CinemaSeatVisual variant="SWEETBOX" size="xs" /> Sweetbox (2 kursi)
                </span>
                <span className="inline-flex items-center gap-1">
                  <CinemaSeatVisual variant="OCCUPIED" size="xs" /> Terisi
                </span>
              </div>
            </div>

            {loadingSeats ? (
              <div className="py-12 text-center text-xs text-slate-500">Memuat denah kursi...</div>
            ) : (
              <div className="overflow-x-auto pb-2">
                <div className="min-w-[480px] flex flex-col items-center space-y-2 py-2">
                  <div className="w-3/4 mx-auto h-1.5 rounded-full bg-gradient-to-r from-slate-200 via-[var(--brand-primary-dark)] to-slate-200 mb-2" />
                  <p className="text-center text-[10px] font-bold tracking-[0.25em] text-slate-400 mb-3">
                    LAYAR BIOSKOP
                  </p>

                  {seatGrid.sortedRows.map(([rowLabel, colMap]) => {
                    const cells = [];
                    for (let col = 1; col <= seatGrid.maxCol; col++) {
                      const seat = colMap.get(col);
                      if (!seat) {
                        cells.push(<span key={`gap-${col}`} className="w-9 h-9 inline-block" />);
                        continue;
                      }
                      const nextSeat = colMap.get(col + 1);
                      const isSweetboxPair =
                        seat.seat_tier === "SWEETBOX" &&
                        nextSeat &&
                        nextSeat.seat_tier === "SWEETBOX";

                      if (isSweetboxPair) {
                        const isBlocked = seat.isBooked || seat.isLocked || nextSeat.isBooked || nextSeat.isLocked;
                        const isSelected =
                          selectedSeats.some((s) => Number(s.id) === Number(seat.id)) &&
                          selectedSeats.some((s) => Number(s.id) === Number(nextSeat.id));
                        const variant =
                          seat.isBooked || nextSeat.isBooked
                            ? "OCCUPIED"
                            : seat.isLocked || nextSeat.isLocked
                              ? "LOCKED"
                              : isSelected
                                ? "SELECTED"
                                : "SWEETBOX";

                        cells.push(
                          <button
                            key={`sb-${col}`}
                            type="button"
                            disabled={isBlocked}
                            onClick={() => toggleSeatPair([seat, nextSeat])}
                            className={isBlocked ? "cursor-not-allowed opacity-85" : "active:scale-95 transition"}
                            title={`${rowLabel}${col}-${col + 1} • SWEETBOX (${formatRupiah(
                              getSeatUnitPrice(seat) + getSeatUnitPrice(nextSeat)
                            )})`}
                          >
                            <CinemaSeatVisual
                              variant={variant}
                              tier="SWEETBOX"
                              label={`${rowLabel}${col}-${col + 1}`}
                              size="md"
                              span={2}
                            />
                          </button>
                        );
                        col++;
                      } else {
                        const isBlocked = seat.isBooked || seat.isLocked;
                        const isSelected = selectedSeats.some((s) => Number(s.id) === Number(seat.id));
                        const variant = seat.isBooked
                          ? "OCCUPIED"
                          : seat.isLocked
                            ? "LOCKED"
                            : isSelected
                              ? "SELECTED"
                              : seat.seat_tier || "STANDARD";

                        cells.push(
                          <button
                            key={`s-${col}`}
                            type="button"
                            disabled={isBlocked}
                            onClick={() => toggleSeatPair([seat])}
                            className={isBlocked ? "cursor-not-allowed opacity-85" : "active:scale-90 transition"}
                            title={`${rowLabel}${col} • ${seat.seat_tier} (${formatRupiah(getSeatUnitPrice(seat))})`}
                          >
                            <CinemaSeatVisual
                              variant={variant}
                              tier={seat.seat_tier}
                              label={`${rowLabel}${col}`}
                              size="md"
                            />
                          </button>
                        );
                      }
                    }

                    return (
                      <div key={rowLabel} className="flex items-center gap-2">
                        <span className="w-5 text-center text-[11px] font-bold text-slate-400">{rowLabel}</span>
                        <div className="flex items-center gap-1.5">{cells}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Cashier Checkout Summary */}
          <div className="rounded-2xl bg-white p-5 border border-[var(--brand-primary-border)] shadow-xs space-y-4 h-fit">
            <h3 className="text-sm font-bold text-slate-900">Ringkasan Transaksi POS</h3>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Kursi Dipilih ({selectedSeats.length})</span>
                <span className="font-bold text-slate-900 text-right">
                  {selectedSeats.length > 0
                    ? selectedSeats.map((s) => `${s.row_label}${s.seat_number}`).join(", ")
                    : "-"}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Subtotal Tiket</span>
                <span className="font-semibold text-slate-900 tabular-nums">{formatRupiah(subtotal)}</span>
              </div>
              {serviceFeeTotal > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Biaya Layanan ({selectedSeats.length}×)</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{formatRupiah(serviceFeeTotal)}</span>
                </div>
              )}
              {channelFee > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Biaya Metode</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{formatRupiah(channelFee)}</span>
                </div>
              )}
              {promoDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Diskon Promo</span>
                  <span className="tabular-nums">-{formatRupiah(promoDiscount)}</span>
                </div>
              )}
            </div>

            {/* Promo Selector */}
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-bold text-slate-700">Promo (Opsional)</label>
                <span className="text-[10px] font-semibold text-emerald-700">
                  {eligiblePromos.length} bisa dipakai
                </span>
              </div>
              <select
                value={appliedPromo ? String(appliedPromo.id) : ""}
                onChange={(e) => setAppliedPromoId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="">-- Tanpa Promo --</option>
                {promoOptions.map(({ promo: p, eligible, reason }) => (
                  <option key={p.id} value={p.id} disabled={!eligible}>
                    {p.title} ({p.discount_label || "Promo"})
                    {!eligible ? ` — ${reason}` : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Metode Pembayaran */}
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-700">Metode Pembayaran</label>
              <div className="grid grid-cols-2 gap-1.5">
                {[{ name: "Tunai", fee: 0 }, ...paymentMethods].map((pm) => (
                  <button
                    key={pm.id || pm.name}
                    type="button"
                    onClick={() => setSelectedPayment(pm.name)}
                    className={`px-2.5 py-2 rounded-xl border text-left text-[11px] font-bold transition truncate ${selectedPayment === pm.name
                      ? "border-[var(--brand-primary-dark)] bg-emerald-50 text-[var(--brand-primary-dark)]"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                  >
                    {pm.name}
                    {Number(pm.fee || 0) > 0
                      ? ` (+Rp${Number(pm.fee).toLocaleString("id-ID")})`
                      : ""}
                  </button>
                ))}
              </div>
            </div>

            {/* Cash Input for Kembalian */}
            {selectedPayment === "Tunai" && selectedSeats.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <label className="block text-[11px] font-bold text-slate-700">Uang Tunai Diterima (Rp)</label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  placeholder={String(totalPayable)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold tabular-nums"
                />
                {cashNum >= totalPayable && cashNum > 0 && (
                  <div className="flex justify-between text-xs font-bold text-emerald-700">
                    <span>Kembalian</span>
                    <span className="tabular-nums">{formatRupiah(changeAmount)}</span>
                  </div>
                )}
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 flex justify-between items-center text-sm font-extrabold text-slate-900">
              <span>Total Tagihan</span>
              <span className="tabular-nums">{formatRupiah(totalPayable)}</span>
            </div>

            {errorMsg && (
              <p className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {errorMsg}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={selectedSeats.length === 0 || isSubmitting}
                onClick={() => setSelectedSeats([])}
                className="py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Reset Kursi
              </button>
              <button
                type="button"
                disabled={selectedSeats.length === 0 || isSubmitting}
                onClick={handleCheckout}
                className="py-2.5 rounded-xl bg-[var(--brand-primary-dark)] hover:bg-[var(--brand-primary-darker)] text-white text-xs font-bold disabled:opacity-40 transition"
              >
                {isSubmitting ? "Memproses..." : "Bayar & Terbitkan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
