"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DeskChairVisual, isFacilityCategory } from "@/components/DeskChairVisual";
import { computePromoDiscount, isPromoExpired } from "@/lib/promo-utils";

const formatRupiah = (n) => "Rp " + (Number(n) || 0).toLocaleString("id-ID");

const NON_BOOKABLE = new Set([
  "TOILET",
  "STAIRS",
  "ELEVATOR",
  "ENTRANCE",
  "PANTRY",
  "MUSHOLLA",
  "PRINTER",
]);

function getTodayJakartaStr() {
  const now = new Date();
  const jakarta = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  const y = jakarta.getFullYear();
  const m = String(jakarta.getMonth() + 1).padStart(2, "0");
  const d = String(jakarta.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getCurrentJakartaHour() {
  const now = new Date();
  const jakarta = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  return jakarta.getHours();
}

export default function AdminPosTab({ selectedDate, onBookingComplete }) {
  const todayStr = getTodayJakartaStr();
  const currentHour = getCurrentJakartaHour();

  const defaultStartHour = useMemo(() => {
    const nextH = Math.max(8, Math.min(21, currentHour + 1));
    return `${String(nextH).padStart(2, "0")}:00`;
  }, [currentHour]);

  const [posDate, setPosDate] = useState(selectedDate || todayStr);
  const [startHour, setStartHour] = useState(defaultStartHour);
  const [durationHours, setDurationHours] = useState(1);

  const [floors, setFloors] = useState([]);
  const [activeFloorId, setActiveFloorId] = useState(null);
  const [loadingMap, setLoadingMap] = useState(false);
  const [selectedDesks, setSelectedDesks] = useState([]);

  const [paymentMethods, setPaymentMethods] = useState([]);
  const [selectedPayment, setSelectedPayment] = useState("Tunai");
  const [cashReceived, setCashReceived] = useState("");

  const [promos, setPromos] = useState([]);
  const [appliedPromoId, setAppliedPromoId] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);

  const startHourNum = Number(String(startHour).split(":")[0]) || 9;
  const maxDuration = Math.max(1, 22 - startHourNum);
  const effectiveDuration = Math.min(durationHours, maxDuration);
  const endHourNum = Math.min(22, startHourNum + effectiveDuration);
  const endHour = `${String(endHourNum).padStart(2, "0")}:00`;

  const availableHours = useMemo(() => {
    const list = [];
    for (let h = 8; h <= 21; h++) {
      const disabled = posDate === todayStr && h <= currentHour;
      list.push({
        value: `${String(h).padStart(2, "0")}:00`,
        label: `${String(h).padStart(2, "0")}:00 WIB`,
        disabled,
      });
    }
    return list;
  }, [posDate, todayStr, currentHour]);

  useEffect(() => {
    if (posDate === todayStr && startHourNum <= currentHour) {
      const nextH = Math.max(8, Math.min(21, currentHour + 1));
      setStartHour(`${String(nextH).padStart(2, "0")}:00`);
    }
  }, [posDate, todayStr, startHourNum, currentHour]);

  useEffect(() => {
    fetch("/api/payment-methods", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const list = d.paymentMethods || d.methods;
        if (d.success && Array.isArray(list)) {
          setPaymentMethods(list.filter((m) => m.is_active !== false));
        }
      })
      .catch(() => {});

    fetch("/api/promos", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.promos)) {
          setPromos(d.promos.filter((p) => p.is_active !== false));
        }
      })
      .catch(() => {});
  }, []);

  const loadAvailability = useCallback(async () => {
    if (!posDate || !startHour || !endHour || startHour >= endHour) return;
    setLoadingMap(true);
    setErrorMsg("");
    try {
      const params = new URLSearchParams({
        date: posDate,
        startHour,
        endHour,
      });
      const res = await fetch(`/api/availability?${params.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success && Array.isArray(data.floors)) {
        setFloors(data.floors);
        setActiveFloorId((prev) => {
          if (prev && data.floors.some((f) => Number(f.id) === Number(prev))) return prev;
          return data.floors[0]?.id ?? null;
        });
        setSelectedDesks((prev) => {
          const allDesks = data.floors.flatMap((f) => f.desks || []);
          const byId = new Map(allDesks.map((d) => [Number(d.id), d]));
          return prev.filter((s) => {
            const fresh = byId.get(Number(s.id));
            return fresh && !fresh.isBooked;
          });
        });
      } else {
        setErrorMsg(data.error || "Gagal memuat denah lantai.");
      }
    } catch {
      setErrorMsg("Gagal menghubungi server untuk ketersediaan meja.");
    } finally {
      setLoadingMap(false);
    }
  }, [posDate, startHour, endHour]);

  useEffect(() => {
    loadAvailability();
  }, [loadAvailability]);

  const activeFloor = useMemo(
    () => floors.find((f) => Number(f.id) === Number(activeFloorId)) || floors[0] || null,
    [floors, activeFloorId]
  );

  const floorDesks = useMemo(() => activeFloor?.desks || [], [activeFloor]);
  const gridCols = Number(activeFloor?.grid_cols) || 10;
  const gridRows = Number(activeFloor?.grid_rows) || 8;

  const occupiedMap = useMemo(() => {
    const map = new Map();
    for (const d of floorDesks) {
      const w = Number(d.width_cells) || 1;
      const h = Number(d.height_cells) || 1;
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          map.set(`${Number(d.pos_x) + dx},${Number(d.pos_y) + dy}`, d);
        }
      }
    }
    return map;
  }, [floorDesks]);

  const toggleDesk = (desk, floor) => {
    const cat = String(desk.space_category || "").toUpperCase();
    if (NON_BOOKABLE.has(cat) || desk.isBooked) return;
    setErrorMsg("");
    setReceipt(null);
    setSelectedDesks((prev) => {
      const exists = prev.some((s) => Number(s.id) === Number(desk.id));
      if (exists) return prev.filter((s) => Number(s.id) !== Number(desk.id));
      if (prev.length >= 8) {
        setErrorMsg("Maksimal 8 meja/kursi per transaksi.");
        return prev;
      }
      return [...prev, { ...desk, floorName: floor?.name || "Lantai 1" }];
    });
  };

  const selectedDeskPrices = useMemo(
    () => selectedDesks.map((d) => Number(d.hourly_price || 5000) * effectiveDuration),
    [selectedDesks, effectiveDuration]
  );

  const subtotal = useMemo(
    () => selectedDeskPrices.reduce((sum, p) => sum + p, 0),
    [selectedDeskPrices]
  );

  const activePromos = useMemo(() => promos.filter((p) => !isPromoExpired(p)), [promos]);
  const appliedPromo = useMemo(
    () => activePromos.find((p) => String(p.id) === String(appliedPromoId)) || null,
    [activePromos, appliedPromoId]
  );

  const promoDiscount = useMemo(() => {
    if (!appliedPromo || selectedDesks.length === 0) return 0;
    return computePromoDiscount({
      promo: appliedPromo,
      ticketSubtotal: subtotal,
      seatUnitPrices: selectedDeskPrices,
    });
  }, [appliedPromo, selectedDesks.length, subtotal, selectedDeskPrices]);

  const selectedPmObj =
    selectedPayment === "Tunai"
      ? null
      : paymentMethods.find((m) => m.name === selectedPayment) || null;
  const channelFee = selectedPayment === "Tunai" ? 0 : Number(selectedPmObj?.fee || 0);
  const totalPayable = Math.max(0, subtotal - promoDiscount + channelFee);
  const cashNum = Number(String(cashReceived).replace(/\D/g, "")) || 0;
  const changeAmount = selectedPayment === "Tunai" ? Math.max(0, cashNum - totalPayable) : 0;

  const handleRefreshReceiptStatus = async () => {
    if (!receipt?.bookingCode || isCheckingStatus) return;
    setIsCheckingStatus(true);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(receipt.bookingCode)}/status`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok && data.success && data.status) {
        setReceipt((prev) => (prev ? { ...prev, status: data.status || prev.status } : prev));
        loadAvailability();
      }
    } catch (err) {
      console.error("Failed checking POS status:", err);
    } finally {
      setIsCheckingStatus(false);
    }
  };

  const handleCheckout = async () => {
    if (!activeFloor || selectedDesks.length === 0 || isSubmitting) return;
    if (posDate === todayStr && startHourNum <= currentHour) {
      setErrorMsg("Jam mulai sudah lewat. Silakan pilih jam berikutnya.");
      return;
    }
    if (selectedPayment === "Tunai" && cashReceived !== "" && cashNum < totalPayable) {
      setErrorMsg("Uang tunai yang diterima kurang dari total tagihan.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg("");
    try {
      const primaryFloorId = selectedDesks[0]?.room_id || activeFloor.id;
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingDate: posDate,
          startHour,
          endHour,
          floorId: Number(primaryFloorId),
          deskIds: selectedDesks.map((d) => Number(d.id)),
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
        loadAvailability();
      } else {
        const floorNames = Array.from(
          new Set(selectedDesks.map((d) => d.floorName).filter(Boolean))
        ).join(", ");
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
          floorName: floorNames || activeFloor.name,
          bookingDate: posDate,
          timeRange: `${startHour} – ${endHour} WIB (${effectiveDuration} jam)`,
          desks: selectedDesks.map((d) => `${d.desk_number || `${d.row_label}${d.seat_number}`} (${d.floorName})`),
          paymentMethod: selectedPayment,
          totalAmount: Number(data.booking?.total_amount ?? totalPayable),
          cashReceived: selectedPayment === "Tunai" && cashNum > 0 ? cashNum : null,
          changeAmount: selectedPayment === "Tunai" && cashNum >= totalPayable ? cashNum - totalPayable : 0,
        });
        setSelectedDesks([]);
        setAppliedPromoId("");
        setCashReceived("");
        if (onBookingComplete) onBookingComplete();
        loadAvailability();
      }
    } catch {
      setErrorMsg("Koneksi terputus saat memproses transaksi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Filter Waktu Coworking */}
      <div className="rounded-2xl bg-white p-5 border border-[var(--brand-primary-border)] shadow-[0_2px_12px_-4px_var(--brand-primary-shadow)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Kasir POS Reservasi Ruang (Walk-In)</h2>
            <p className="text-[11px] text-slate-500">
              Pilih tanggal, jam sewa, dan lantai, lalu pilih meja yang tersedia dan selesaikan pembayaran.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={posDate}
              min={todayStr}
              onChange={(e) => setPosDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
            />
            <select
              value={startHour}
              onChange={(e) => setStartHour(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
            >
              {availableHours.map((h) => (
                <option key={h.value} value={h.value} disabled={h.disabled}>
                  {h.label}{h.disabled ? " (Lewat)" : ""}
                </option>
              ))}
            </select>
            <select
              value={effectiveDuration}
              onChange={(e) => setDurationHours(Number(e.target.value))}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
            >
              {Array.from({ length: Math.min(6, maxDuration) }, (_, idx) => idx + 1).map((dur) => (
                <option key={dur} value={dur}>
                  {dur} Jam (s/d {String(Math.min(22, startHourNum + dur)).padStart(2, "0")}:00)
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={loadAvailability}
              disabled={loadingMap}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition cursor-pointer"
            >
              {loadingMap ? "Memuat..." : "Segarkan Denah"}
            </button>
          </div>
        </div>

        {/* Floor Tabs */}
        {floors.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {floors.map((f) => {
              const isSelected = Number(f.id) === Number(activeFloor?.id);
              const bookableDesks = (f.desks || []).filter(
                (d) => !NON_BOOKABLE.has(String(d.space_category || "").toUpperCase())
              );
              const availableCount = bookableDesks.filter((d) => !d.isBooked).length;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveFloorId(f.id)}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition cursor-pointer flex items-center gap-2 ${
                    isSelected
                      ? "bg-[#D94E32] text-white border-[#D94E32] shadow-xs"
                      : "bg-white text-slate-700 border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <span>{f.name}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                      isSelected ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {availableCount}/{bookableDesks.length} tersedia
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Split Grid: Floor Map (Left) + Cashier Checkout (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Denah Meja */}
        <div className="lg:col-span-7 rounded-2xl bg-white p-5 border border-[var(--brand-primary-border)] shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Denah {activeFloor?.name || "Lantai"} • {startHour}–{endHour} WIB
              </h3>
              <p className="text-[11px] text-slate-500">
                Klik meja tersedia untuk memilih (bisa memilih meja lintas lantai).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                Individual Desk
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-600" />
                Group Desk
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D94E32]" />
                Dipilih
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-stone-300" />
                Terisi
              </span>
            </div>
          </div>

          {loadingMap ? (
            <div className="py-16 text-center text-xs text-slate-400">
              Memuat ketersediaan meja...
            </div>
          ) : !activeFloor || (activeFloor.desks || []).length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400">
              Belum ada meja pada lantai ini.
            </div>
          ) : (
            <div className="overflow-x-auto pb-2">
              <div
                className="grid gap-2 rounded-2xl border border-stone-200 bg-[#FDF8F3]/70 p-4 min-w-[640px]"
                style={{
                  gridTemplateColumns: `repeat(${gridCols}, minmax(60px, 1fr))`,
                  gridTemplateRows: `repeat(${gridRows}, 72px)`,
                }}
              >
                {Array.from({ length: gridRows }).map((_, y) =>
                  Array.from({ length: gridCols }).map((__, x) => {
                    const occ = occupiedMap.get(`${x},${y}`);
                    if (occ && (Number(occ.pos_x) !== x || Number(occ.pos_y) !== y)) {
                      return null;
                    }
                    if (!occ) {
                      return (
                        <div
                          key={`${x}-${y}`}
                          style={{
                            gridColumn: `${x + 1} / span 1`,
                            gridRow: `${y + 1} / span 1`,
                          }}
                        />
                      );
                    }

                    if (isFacilityCategory(occ.space_category)) {
                      return (
                        <div
                          key={occ.id}
                          style={{
                            gridColumn: `${x + 1} / span ${Number(occ.width_cells) || 1}`,
                            gridRow: `${y + 1} / span ${Number(occ.height_cells) || 1}`,
                          }}
                          className="p-1 flex flex-col items-center justify-center text-center text-stone-600 select-none"
                          title={occ.desk_number}
                        >
                          <DeskChairVisual category={occ.space_category} />
                          <span className="text-[10px] font-bold leading-tight mt-0.5">
                            {occ.desk_number}
                          </span>
                        </div>
                      );
                    }

                    const isSelected = selectedDesks.some((s) => Number(s.id) === Number(occ.id));
                    const isGroup = String(occ.space_category || "").toUpperCase() === "GROUP_DESK";
                    return (
                      <button
                        key={occ.id}
                        type="button"
                        disabled={occ.isBooked}
                        onClick={() => toggleDesk(occ, activeFloor)}
                        title={`${occ.desk_number} • ${isGroup ? "Group Desk" : "Individual Desk"} • ${formatRupiah(occ.hourly_price)}/jam`}
                        style={{
                          gridColumn: `${x + 1} / span ${Number(occ.width_cells) || 1}`,
                          gridRow: `${y + 1} / span ${Number(occ.height_cells) || 1}`,
                        }}
                        className={`w-full h-full p-0.5 flex flex-col items-center justify-center text-center transition ${
                          occ.isBooked
                            ? "opacity-55 cursor-not-allowed"
                            : isSelected
                              ? "scale-[1.03] cursor-pointer"
                              : "hover:scale-[1.03] cursor-pointer"
                        }`}
                      >
                        <DeskChairVisual
                          category={occ.space_category}
                          label={occ.desk_number}
                          selected={isSelected}
                          booked={occ.isBooked}
                          rotation={occ.rotation || 0}
                        />
                        <span
                          className={`text-[9px] font-semibold mt-0.5 ${
                            occ.isBooked
                              ? "text-stone-400"
                              : isSelected
                                ? "text-[#D94E32] font-bold"
                                : "text-stone-600"
                          }`}
                        >
                          {occ.isBooked ? "Terisi" : `${formatRupiah(occ.hourly_price)}/j`}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Ringkasan & Pembayaran */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl bg-white p-5 border border-[var(--brand-primary-border)] shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Ringkasan Kasir</h3>
              {selectedDesks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedDesks([])}
                  className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                >
                  Kosongkan ({selectedDesks.length})
                </button>
              )}
            </div>

            {selectedDesks.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                Pilih minimal 1 meja pada denah di sebelah kiri.
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {selectedDesks.map((d) => {
                  const unitTotal = Number(d.hourly_price || 5000) * effectiveDuration;
                  return (
                    <div
                      key={d.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-[#FDF8F3] border border-stone-200 text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-900">
                          {d.desk_number || `${d.row_label}${d.seat_number}`}
                        </span>
                        <span className="text-[11px] text-slate-500 ml-1.5">
                          ({d.floorName}) • {effectiveDuration} jam
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold tabular-nums text-slate-900">
                          {formatRupiah(unitTotal)}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleDesk(d, { name: d.floorName })}
                          className="text-slate-400 hover:text-rose-600 text-xs font-bold cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Promo */}
            {activePromos.length > 0 && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Promo (Opsional)
                </label>
                <select
                  value={appliedPromoId}
                  onChange={(e) => setAppliedPromoId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white text-slate-800"
                >
                  <option value="">Tanpa Promo</option>
                  {activePromos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Metode Pembayaran */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                Metode Pembayaran
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedPayment("Tunai")}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                    selectedPayment === "Tunai"
                      ? "bg-[#D94E32] text-white border-[#D94E32]"
                      : "bg-white text-slate-700 border-slate-200 hover:border-slate-300"
                  }`}
                >
                  Tunai (Cash)
                </button>
                {paymentMethods.map((pm) => (
                  <button
                    key={pm.id || pm.name}
                    type="button"
                    onClick={() => setSelectedPayment(pm.name)}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold truncate transition cursor-pointer ${
                      selectedPayment === pm.name
                        ? "bg-[#D94E32] text-white border-[#D94E32]"
                        : "bg-white text-slate-700 border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    {pm.name}
                  </button>
                ))}
              </div>
            </div>

            {selectedPayment === "Tunai" && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Uang Diterima
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder={String(totalPayable || 0)}
                    value={cashReceived}
                    onChange={(e) => setCashReceived(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs tabular-nums bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Kembalian
                  </label>
                  <div className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold tabular-nums text-emerald-700">
                    {formatRupiah(changeAmount)}
                  </div>
                </div>
              </div>
            )}

            {/* Total Breakdown */}
            <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal ({selectedDesks.length} meja × {effectiveDuration} jam)</span>
                <span className="tabular-nums font-semibold">{formatRupiah(subtotal)}</span>
              </div>
              {promoDiscount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Diskon Promo</span>
                  <span className="tabular-nums font-semibold">-{formatRupiah(promoDiscount)}</span>
                </div>
              )}
              {channelFee > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>Biaya Layanan Pembayaran</span>
                  <span className="tabular-nums font-semibold">{formatRupiah(channelFee)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-black text-slate-900 pt-1">
                <span>Total Bayar</span>
                <span className="tabular-nums text-[#D94E32]">{formatRupiah(totalPayable)}</span>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={handleCheckout}
              disabled={selectedDesks.length === 0 || isSubmitting}
              className="w-full py-3 rounded-xl bg-[#D94E32] hover:bg-[#c44228] text-white font-bold text-xs shadow-xs transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSubmitting ? "Memproses..." : "Proses Pembayaran & Buat Reservasi"}
            </button>
          </div>

          {/* Struk / Receipt */}
          {receipt && (
            <div className="rounded-2xl bg-white p-5 border border-emerald-200 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    KODE RESERVASI
                  </span>
                  <span className="text-lg font-black tabular-nums text-slate-900">
                    {receipt.bookingCode}
                  </span>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                    receipt.status === "PAID"
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-amber-50 text-amber-800 border border-amber-200"
                  }`}
                >
                  {receipt.status === "PAID" ? "LUNAS" : receipt.status}
                </span>
              </div>

              <div className="text-xs space-y-1 text-slate-600 border-t border-slate-100 pt-2.5">
                <div className="flex justify-between">
                  <span>Lantai</span>
                  <span className="font-semibold text-slate-900">{receipt.floorName}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tanggal & Jam</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {receipt.bookingDate} • {receipt.timeRange}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Meja / Kursi</span>
                  <span className="font-semibold text-slate-900 text-right">{receipt.desks.join(", ")}</span>
                </div>
                <div className="flex justify-between">
                  <span>Metode</span>
                  <span className="font-semibold text-slate-900">{receipt.paymentMethod}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-900 pt-1">
                  <span>Total</span>
                  <span className="tabular-nums text-[#D94E32]">{formatRupiah(receipt.totalAmount)}</span>
                </div>
                {receipt.changeAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Kembalian</span>
                    <span className="tabular-nums">{formatRupiah(receipt.changeAmount)}</span>
                  </div>
                )}
              </div>

              {(receipt.qrDataUri || receipt.qrCodeUrl) && receipt.status !== "PAID" && (
                <div className="pt-2 text-center space-y-2">
                  <img
                    src={receipt.qrDataUri || receipt.qrCodeUrl}
                    alt="QR Pembayaran"
                    className="w-40 h-40 mx-auto rounded-xl border border-slate-200 p-1 bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleRefreshReceiptStatus}
                    disabled={isCheckingStatus}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 transition cursor-pointer"
                  >
                    {isCheckingStatus ? "Memeriksa..." : "Cek Status Pembayaran"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
