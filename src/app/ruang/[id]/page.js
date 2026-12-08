"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CinemaSeatVisual } from "@/components/CinemaSeat";
import { SiteHeader } from "@/components/SiteHeader";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { AMBIENT_BG } from "@/lib/brand";
import { useLang } from "@/lib/i18n";
import { computePromoDiscount, isPromoExpired } from "@/lib/promo-utils";
import { extractYoutubeId } from "@/lib/youtube";
import { sanitizeSynopsisHtml } from "@/lib/sanitize-html";

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

function getLocalDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function hasSlotStarted(slotDate, startTime) {
  if (!slotDate || !startTime) return false;
  const datePart = String(slotDate).slice(0, 10);
  const timePart = String(startTime).slice(0, 5);
  const dt = new Date(`${datePart}T${timePart}:00+07:00`);
  if (isNaN(dt.getTime())) return false;
  return Date.now() >= dt.getTime();
}

const MODE_LABELS = {
  PER_DESK: "Booking Per Meja",
  WHOLE_ROOM: "Sewa Seluruh Ruangan",
  HYBRID: "Per Meja / Seluruh Ruangan",
};

export default function SpaceDetailPage() {
  return (
    <Suspense
      fallback={
        <div style={AMBIENT_BG} className="min-h-screen flex items-center justify-center text-slate-600 text-xs">
          Memuat detail ruang kerja & sesi waktu...
        </div>
      }
    >
      <SpaceDetailContent />
    </Suspense>
  );
}

function SpaceDetailContent() {
  const params = useParams();
  const router = useRouter();
  const spaceIdParam = params?.id;
  const { lang, localePath } = useLang();
  const isId = lang === "id";

  const [currentUser, setCurrentUser] = useState(null);
  const [space, setSpace] = useState(null);
  const [venue, setVenue] = useState(null);
  const [timeSlots, setTimeSlots] = useState([]);
  const [serviceFeePerBooking, setServiceFeePerBooking] = useState(4000);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState("jadwal");
  const [selectedDate, setSelectedDate] = useState(() => getLocalDateStr());
  const [trailerOpen, setTrailerOpen] = useState(false);

  // Hybrid booking modal state
  const [activeSlot, setActiveSlot] = useState(null);
  const [bookingStep, setBookingStep] = useState(null); // "SCOPE" | "DESK_MAP" | "CHECKOUT"
  const [bookingScope, setBookingScope] = useState("PER_DESK"); // "PER_DESK" | "WHOLE_ROOM"
  const [deskCountTarget, setDeskCountTarget] = useState(1);

  const [desks, setDesks] = useState([]);
  const [desksLoading, setDesksLoading] = useState(false);
  const [wholeRoomAvailable, setWholeRoomAvailable] = useState(false);
  const [selectedDeskIds, setSelectedDeskIds] = useState([]);
  const [lockExpiresAt, setLockExpiresAt] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const [promos, setPromos] = useState([]);
  const [selectedPromoId, setSelectedPromoId] = useState("");
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [selectedPmId, setSelectedPmId] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");

  const sessionIdRef = useRef(
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );

  useEffect(() => {
    if (typeof window !== "undefined") {
      const nextTarget = `/ruang/${spaceIdParam || ""}`;
      const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
      if (!raw) {
        router.replace(localePath(`/login?next=${encodeURIComponent(nextTarget)}`));
        return;
      }
      try {
        setCurrentUser(JSON.parse(raw));
      } catch {
        localStorage.removeItem("cinepolos_user");
        localStorage.removeItem("mtixx_user");
        router.replace(localePath(`/login?next=${encodeURIComponent(nextTarget)}`));
        return;
      }
      fetch("/api/auth/profile", { cache: "no-store" })
        .then((res) => {
          if (res.status === 401) {
            localStorage.removeItem("cinepolos_user");
            localStorage.removeItem("mtixx_user");
            router.replace(localePath(`/login?next=${encodeURIComponent(nextTarget)}`));
          }
        })
        .catch(() => {});
    }

    Promise.all([
      fetch(`/api/spaces/${encodeURIComponent(String(spaceIdParam || ""))}`, { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/promos", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/payment-methods", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([spaceRes, promoRes, pmRes]) => {
        if (spaceRes.success) {
          setSpace(spaceRes.space || null);
          setVenue(spaceRes.venue || null);
          setTimeSlots(spaceRes.timeSlots || []);
          setServiceFeePerBooking(Number(spaceRes.serviceFeePerTicket ?? 4000));
        }
        if (promoRes.success) setPromos(promoRes.promos || []);
        if (pmRes.success) {
          const activePms = (pmRes.methods || []).filter((m) => m.is_active !== false);
          setPaymentMethods(activePms);
          if (activePms.length > 0) setSelectedPmId(activePms[0].id);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [spaceIdParam]);

  const dateOptions = useMemo(() => {
    const out = [];
    const base = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const iso = getLocalDateStr(d);
      const dayLabel =
        i === 0
          ? isId
            ? "Hari Ini"
            : "Today"
          : d.toLocaleDateString(isId ? "id-ID" : "en-US", { weekday: "short" });
      const dateLabel = d.toLocaleDateString(isId ? "id-ID" : "en-US", { day: "numeric", month: "short" });
      out.push({ iso, dayLabel, dateLabel });
    }
    return out;
  }, [isId]);

  const groupedSlotsByRoom = useMemo(() => {
    const filtered = timeSlots.filter((sl) => String(sl.slot_date).slice(0, 10) === selectedDate);
    const map = new Map();
    for (const sl of filtered) {
      const key = sl.room_id;
      if (!map.has(key)) {
        map.set(key, {
          roomId: sl.room_id,
          roomName: sl.room_name,
          roomType: sl.room_type,
          totalCapacity: sl.total_capacity,
          slots: [],
        });
      }
      map.get(key).slots.push(sl);
    }
    return Array.from(map.values());
  }, [timeSlots, selectedDate]);

  const releaseAllLocks = useCallback(async (slotId) => {
    if (!slotId) return;
    await fetch(`/api/slots/${slotId}/desks/lock`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId: sessionIdRef.current,
        action: "UNLOCK_ALL",
      }),
    }).catch(() => {});
  }, []);

  const closeBookingModal = useCallback(() => {
    if (activeSlot) {
      releaseAllLocks(activeSlot.id);
    }
    setActiveSlot(null);
    setBookingStep(null);
    setSelectedDeskIds([]);
    setLockExpiresAt(null);
    setSecondsLeft(0);
    setModalError("");
  }, [activeSlot, releaseAllLocks]);

  // 10-minute lock countdown
  useEffect(() => {
    if (!lockExpiresAt) {
      setSecondsLeft(0);
      return;
    }
    const tick = () => {
      const diff = Math.max(0, Math.floor((new Date(lockExpiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
      if (diff <= 0) {
        closeBookingModal();
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [lockExpiresAt, closeBookingModal]);

  const loadSlotDesks = async (slotId) => {
    setDesksLoading(true);
    setModalError("");
    try {
      const res = await fetch(
        `/api/slots/${slotId}/desks?sessionId=${encodeURIComponent(sessionIdRef.current)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Gagal memuat denah meja.");
      setDesks(data.desks || []);
      setWholeRoomAvailable(Boolean(data.wholeRoomAvailable));
      const myLocked = (data.desks || []).filter((d) => d.status === "LOCKED_BY_ME").map((d) => d.id);
      if (myLocked.length > 0) setSelectedDeskIds(myLocked);
    } catch (err) {
      setModalError(err.message);
    } finally {
      setDesksLoading(false);
    }
  };

  const handleOpenSlot = async (slot) => {
    if (!currentUser) {
      router.push(localePath(`/login?next=${encodeURIComponent(`/ruang/${spaceIdParam || ""}`)}`));
      return;
    }
    setActiveSlot(slot);
    setSelectedDeskIds([]);
    setModalError("");
    setLockExpiresAt(null);

    const mode = space?.booking_mode || "PER_DESK";
    if (mode === "WHOLE_ROOM") {
      setBookingScope("WHOLE_ROOM");
      await lockWholeRoomAndContinue(slot);
    } else if (mode === "HYBRID") {
      setBookingScope("PER_DESK");
      setBookingStep("SCOPE");
      await loadSlotDesks(slot.id);
    } else {
      setBookingScope("PER_DESK");
      setBookingStep("DESK_MAP");
      await loadSlotDesks(slot.id);
    }
  };

  const lockWholeRoomAndContinue = async (slot) => {
    setDesksLoading(true);
    setModalError("");
    try {
      const res = await fetch(`/api/slots/${slot.id}/desks/lock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wholeRoom: true,
          sessionId: sessionIdRef.current,
          action: "LOCK",
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Ruangan tidak tersedia untuk sewa penuh.");
      setBookingScope("WHOLE_ROOM");
      setLockExpiresAt(data.expiresAt || new Date(Date.now() + 10 * 60 * 1000).toISOString());
      setBookingStep("CHECKOUT");
    } catch (err) {
      setModalError(err.message);
      setBookingStep("SCOPE");
    } finally {
      setDesksLoading(false);
    }
  };

  const handleToggleDesk = async (desk) => {
    if (!activeSlot) return;
    if (desk.status === "BOOKED" || desk.status === "LOCKED_BY_OTHER") return;

    const isSelected = selectedDeskIds.includes(desk.id);
    setModalError("");

    if (isSelected) {
      await fetch(`/api/slots/${activeSlot.id}/desks/lock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deskIds: [desk.id],
          sessionId: sessionIdRef.current,
          action: "UNLOCK",
        }),
      }).catch(() => {});
      setSelectedDeskIds((prev) => prev.filter((id) => id !== desk.id));
      return;
    }

    if (selectedDeskIds.length >= deskCountTarget) {
      setModalError(`Anda memilih kuota ${deskCountTarget} meja. Ubah jumlah meja atau hapus pilihan lain.`);
      return;
    }

    const res = await fetch(`/api/slots/${activeSlot.id}/desks/lock`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deskIds: [desk.id],
        sessionId: sessionIdRef.current,
        action: "LOCK",
      }),
    });
    const data = await res.json();
    if (!data.success) {
      setModalError(data.error || "Meja baru saja dikunci pengguna lain.");
      await loadSlotDesks(activeSlot.id);
      return;
    }
    setLockExpiresAt(data.expiresAt || new Date(Date.now() + 10 * 60 * 1000).toISOString());
    setSelectedDeskIds((prev) => [...prev, desk.id]);
  };

  const selectedDesksList = useMemo(
    () => desks.filter((d) => selectedDeskIds.includes(d.id)),
    [desks, selectedDeskIds]
  );

  const selectedPm = useMemo(
    () => paymentMethods.find((m) => m.id === selectedPmId) || null,
    [paymentMethods, selectedPmId]
  );

  const selectedPromo = useMemo(
    () => promos.find((p) => String(p.id) === String(selectedPromoId)) || null,
    [promos, selectedPromoId]
  );

  const pricingSummary = useMemo(() => {
    if (!activeSlot) return { subtotal: 0, serviceFee: 0, promoDiscount: 0, channelFee: 0, total: 0 };

    let subtotal = 0;
    let unitPrices = [];
    if (bookingScope === "WHOLE_ROOM") {
      subtotal =
        Number(space?.whole_room_price || 0) > 0
          ? Number(space.whole_room_price)
          : desks.reduce((s, d) => s + Number(d.effective_price || activeSlot.price || 0), 0);
      unitPrices = [subtotal];
    } else {
      unitPrices = selectedDesksList.map((d) => Number(d.effective_price || activeSlot.price || 0));
      subtotal = unitPrices.reduce((s, p) => s + p, 0);
    }

    const serviceFee = (bookingScope === "WHOLE_ROOM" ? 1 : selectedDesksList.length) * serviceFeePerBooking;
    const channelFee = Math.max(0, Number(selectedPm?.fee || 0));

    let promoDiscount = 0;
    if (selectedPromo && !isPromoExpired(selectedPromo.valid_until)) {
      const meetsCount =
        (bookingScope === "WHOLE_ROOM" ? Math.max(1, desks.length) : selectedDesksList.length) >=
        Number(selectedPromo.min_tickets || 0);
      const meetsSpend = subtotal >= Number(selectedPromo.min_spend || 0);
      if (meetsCount && meetsSpend) {
        promoDiscount = computePromoDiscount({
          promo: selectedPromo,
          ticketSubtotal: subtotal,
          seatUnitPrices: unitPrices,
        });
      }
    }

    const total = Math.max(0, subtotal - promoDiscount + serviceFee + channelFee);
    return { subtotal, serviceFee, promoDiscount, channelFee, total };
  }, [activeSlot, bookingScope, space, desks, selectedDesksList, serviceFeePerBooking, selectedPm, selectedPromo]);

  const handleConfirmBooking = async () => {
    if (!activeSlot || !space) return;
    setSubmitting(true);
    setModalError("");
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spaceTitle: space.title,
          slotId: activeSlot.id,
          wholeRoom: bookingScope === "WHOLE_ROOM",
          deskIds: bookingScope === "WHOLE_ROOM" ? [] : selectedDeskIds,
          expectedCount: bookingScope === "WHOLE_ROOM" ? undefined : selectedDeskIds.length,
          sessionId: sessionIdRef.current,
          paymentMethodId: selectedPm?.id || null,
          paymentMethodCode: selectedPm?.code || "QRIS",
          paymentMethod: selectedPm?.name || "QRIS",
          promoId: selectedPromo?.id || null,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error || "Gagal memproses reservasi.");
      }
      const code = data.booking?.booking_code;
      if (data.booking?.status === "PENDING") {
        router.push(localePath(`/pembayaran/${code}`));
      } else {
        router.push(localePath(`/pesanan/${code}`));
      }
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const rowsGrouped = useMemo(() => {
    const map = new Map();
    for (const d of desks) {
      const row = d.row_label || "A";
      if (!map.has(row)) map.set(row, []);
      map.get(row).push(d);
    }
    return Array.from(map.entries());
  }, [desks]);

  const youtubeId = extractYoutubeId(space?.trailer_id);
  const amenitiesList = String(space?.amenities || "")
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean);

  return (
    <div style={AMBIENT_BG} className="min-h-screen text-slate-900">
      <SiteHeader selectedCity={venue?.name || "TitikFokus Hub SCBD"} />

      <main className="mx-auto max-w-4xl px-4 sm:px-6 pt-6 pb-28 space-y-6">
        <div className="text-xs text-slate-500">
          <Link href={localePath("/")} className="hover:underline">
            {isId ? "Beranda" : "Home"}
          </Link>{" "}
          /{" "}
          <Link href={localePath("/ruang")} className="hover:underline">
            {isId ? "Ruang Kerja" : "Workspaces"}
          </Link>{" "}
          / <strong className="text-slate-800">{space?.title || "..."}</strong>
        </div>

        {loading ? (
          <div className="h-60 rounded-3xl bg-slate-200 animate-pulse" />
        ) : !space ? (
          <div className="rounded-3xl bg-white p-8 text-center text-sm text-slate-500 border border-slate-200">
            {isId ? "Ruang kerja tidak ditemukan." : "Workspace not found."}
          </div>
        ) : (
          <>
            {/* Hero Space Card */}
            <section className="rounded-3xl bg-white border border-slate-200/80 p-5 sm:p-7 shadow-sm flex flex-col sm:flex-row gap-6">
              <img
                src={space.poster_src && !space.poster_src.includes("poster-hotdesk") ? space.poster_src : "/spaces/hot-desk.jpg"}
                alt={space.title}
                className="h-56 sm:h-64 w-full sm:w-52 rounded-2xl object-cover shrink-0 bg-slate-100"
              />
              <div className="flex-1 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[var(--brand-primary)]/10 px-3 py-1 text-[11px] font-bold text-[var(--brand-primary)]">
                    {space.category}
                  </span>
                  <span className="rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-bold text-amber-800">
                    {MODE_LABELS[space.booking_mode] || "Booking Per Meja"}
                  </span>
                </div>

                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                  {space.title}
                </h1>

                <div className="flex flex-wrap gap-3 text-xs text-slate-600 font-medium">
                  <span>Kapasitas: {space.capacity_label || "1 Orang"}</span>
                  <span>•</span>
                  <span>Durasi Sesi: {space.duration_minutes} Menit</span>
                  <span>•</span>
                  <span>Lokasi: {venue?.name || "TitikFokus Hub SCBD"}</span>
                </div>

                <div className="flex flex-wrap items-baseline gap-4 pt-1">
                  <div>
                    <p className="text-[11px] text-slate-500">Mulai dari (Per Meja / Sesi)</p>
                    <p className="text-xl font-extrabold text-[var(--brand-primary)]">
                      {formatRupiah(space.base_price)}
                    </p>
                  </div>
                  {Number(space.whole_room_price || 0) > 0 && (
                    <div className="pl-4 border-l border-slate-200">
                      <p className="text-[11px] text-slate-500">Paket Seluruh Ruangan</p>
                      <p className="text-lg font-extrabold text-[var(--brand-accent)]">
                        {formatRupiah(space.whole_room_price)}
                      </p>
                    </div>
                  )}
                </div>

                {youtubeId && (
                  <button
                    type="button"
                    onClick={() => setTrailerOpen(true)}
                    className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 transition"
                  >
                    <i className="fi fi-rr-play text-xs" aria-hidden="true" />
                    <span>{isId ? "Lihat Tur Virtual" : "Watch Virtual Tour"}</span>
                  </button>
                )}
              </div>
            </section>

            {/* Tabs */}
            <div className="flex border-b border-slate-200 gap-6">
              <button
                type="button"
                onClick={() => setActiveTab("jadwal")}
                className={`pb-3 text-sm font-bold border-b-2 transition ${
                  activeTab === "jadwal"
                    ? "border-[var(--brand-primary)] text-[var(--brand-primary)]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {isId ? "Sesi Waktu & Booking" : "Time Slots & Booking"}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("detail")}
                className={`pb-3 text-sm font-bold border-b-2 transition ${
                  activeTab === "detail"
                    ? "border-[var(--brand-primary)] text-[var(--brand-primary)]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {isId ? "Deskripsi & Fasilitas" : "Description & Amenities"}
              </button>
            </div>

            {activeTab === "jadwal" ? (
              <section className="space-y-5">
                {/* Date strip */}
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {dateOptions.map((d) => (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => setSelectedDate(d.iso)}
                      className={`shrink-0 rounded-2xl border px-4 py-2.5 text-left transition min-w-[92px] ${
                        selectedDate === d.iso
                          ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white shadow-sm"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <p className="text-[10px] font-semibold opacity-80">{d.dayLabel}</p>
                      <p className="text-xs font-extrabold">{d.dateLabel}</p>
                    </button>
                  ))}
                </div>

                {groupedSlotsByRoom.length === 0 ? (
                  <div className="rounded-3xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
                    {isId
                      ? "Belum ada sesi tersedia pada tanggal ini. Silakan pilih tanggal lain."
                      : "No time slots available for this date."}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {groupedSlotsByRoom.map((grp) => (
                      <div
                        key={grp.roomId}
                        className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-2xs space-y-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-base font-extrabold text-slate-900">{grp.roomName}</h3>
                            <p className="text-xs text-slate-500">
                              {grp.roomType} • Kapasitas {grp.totalCapacity} meja
                            </p>
                          </div>
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-700">
                            {venue?.name || "TitikFokus Hub SCBD"}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                          {grp.slots.map((sl) => {
                            const started = hasSlotStarted(sl.slot_date, sl.start_time);
                            const soldOut = Number(sl.available_desks || 0) <= 0;
                            const disabled = sl.status !== "OPEN" || started || soldOut;
                            return (
                              <button
                                key={sl.id}
                                type="button"
                                disabled={disabled}
                                onClick={() => handleOpenSlot(sl)}
                                className={`rounded-2xl border p-3 text-left transition ${
                                  disabled
                                    ? "border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed"
                                    : "border-slate-200 bg-white hover:border-[var(--brand-primary)] hover:shadow-xs"
                                }`}
                              >
                                <p className="text-sm font-extrabold text-slate-900">
                                  {String(sl.start_time).slice(0, 5)} - {String(sl.end_time).slice(0, 5)}
                                </p>
                                <p className="text-[11px] font-bold text-[var(--brand-primary)] mt-0.5">
                                  {formatRupiah(sl.price)}
                                </p>
                                <p className="text-[10px] text-slate-500 mt-1">
                                  {soldOut ? "Penuh" : `${sl.available_desks} meja tersedia`}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ) : (
              <section className="rounded-3xl bg-white border border-slate-200/80 p-6 shadow-2xs space-y-4">
                <div className="space-y-2">
                  <h3 className="text-sm font-extrabold text-slate-900">Tentang Ruang Ini</h3>
                  <div
                    className="text-sm text-slate-600 leading-relaxed prose prose-sm max-w-none"
                    dangerouslySetInnerHTML={{
                      __html: sanitizeSynopsisHtml(space.description || "Ruang kerja nyaman dan tenang."),
                    }}
                  />
                </div>
                {amenitiesList.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <h3 className="text-sm font-extrabold text-slate-900">Fasilitas Termasuk</h3>
                    <div className="flex flex-wrap gap-2">
                      {amenitiesList.map((item) => (
                        <span
                          key={item}
                          className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </main>

      {/* Virtual Tour Modal */}
      {trailerOpen && youtubeId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-slate-950 overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 text-white">
              <span className="text-xs font-bold">{space?.title} — Virtual Tour</span>
              <button
                type="button"
                onClick={() => setTrailerOpen(false)}
                className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold hover:bg-white/20"
              >
                Tutup
              </button>
            </div>
            <div className="aspect-video w-full">
              <iframe
                src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1`}
                className="h-full w-full"
                allow="autoplay; encrypted-media"
                allowFullScreen
                title="Virtual Tour"
              />
            </div>
          </div>
        </div>
      )}

      {/* Hybrid Booking Modal */}
      {activeSlot && bookingStep && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4">
          <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">{space?.title}</h2>
                <p className="text-[11px] text-slate-500">
                  {activeSlot.room_name} • {String(activeSlot.slot_date).slice(0, 10)} •{" "}
                  {String(activeSlot.start_time).slice(0, 5)} - {String(activeSlot.end_time).slice(0, 5)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {secondsLeft > 0 && (
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold text-amber-900">
                    {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
                  </span>
                )}
                <button
                  type="button"
                  onClick={closeBookingModal}
                  className="rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Tutup
                </button>
              </div>
            </div>

            <div className="p-5 space-y-5">
              {modalError && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-semibold text-rose-700">
                  {modalError}
                </div>
              )}

              {bookingStep === "SCOPE" && (
                <div className="space-y-4">
                  <p className="text-sm font-extrabold text-slate-900">Pilih Mode Pemesanan</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setBookingScope("PER_DESK");
                        setBookingStep("DESK_MAP");
                      }}
                      className="rounded-2xl border-2 border-slate-200 p-4 text-left hover:border-[var(--brand-primary)] transition space-y-1"
                    >
                      <p className="text-sm font-extrabold text-slate-900">Pilih Meja Tertentu</p>
                      <p className="text-xs text-slate-500">
                        Cocok untuk 1-8 orang. Bayar sesuai jumlah meja yang dipilih.
                      </p>
                      <p className="text-xs font-bold text-[var(--brand-primary)] pt-1">
                        {formatRupiah(activeSlot.price)} / meja
                      </p>
                    </button>

                    <button
                      type="button"
                      disabled={!wholeRoomAvailable}
                      onClick={() => lockWholeRoomAndContinue(activeSlot)}
                      className={`rounded-2xl border-2 p-4 text-left transition space-y-1 ${
                        wholeRoomAvailable
                          ? "border-slate-200 hover:border-[var(--brand-accent)]"
                          : "border-slate-100 bg-slate-50 opacity-50 cursor-not-allowed"
                      }`}
                    >
                      <p className="text-sm font-extrabold text-slate-900">Sewa Seluruh Ruangan</p>
                      <p className="text-xs text-slate-500">
                        {wholeRoomAvailable
                          ? "Booking privat seluruh meja dalam ruangan ini."
                          : "Sebagian meja sudah terpesan."}
                      </p>
                      <p className="text-xs font-bold text-[var(--brand-accent)] pt-1">
                        {formatRupiah(
                          Number(space?.whole_room_price || 0) > 0
                            ? space.whole_room_price
                            : activeSlot.price * Math.max(1, desks.length)
                        )}{" "}
                        / sesi
                      </p>
                    </button>
                  </div>
                </div>
              )}

              {bookingStep === "DESK_MAP" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-slate-700">Jumlah Meja Dibutuhkan</p>
                      <div className="flex gap-1.5 mt-1.5">
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setDeskCountTarget(n)}
                            className={`h-8 w-8 rounded-lg text-xs font-bold transition ${
                              deskCountTarget === n
                                ? "bg-[var(--brand-primary)] text-white"
                                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="text-[11px] text-slate-500">Meja Terpilih</p>
                      <p className="text-xs font-extrabold text-slate-900">
                        {selectedDesksList.length > 0
                          ? selectedDesksList.map((d) => d.desk_number).join(", ")
                          : "-"}
                      </p>
                    </div>
                  </div>

                  {desksLoading ? (
                    <div className="h-44 rounded-2xl bg-slate-100 animate-pulse" />
                  ) : (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3 overflow-x-auto">
                      <div className="mx-auto w-3/4 rounded-full bg-slate-300/70 py-1 text-center text-[10px] font-bold tracking-widest text-slate-600 uppercase">
                        Area Depan / Whiteboard
                      </div>

                      <div className="space-y-2 min-w-max mx-auto">
                        {rowsGrouped.map(([rowLabel, rowDesks]) => (
                          <div key={rowLabel} className="flex items-center justify-center gap-2">
                            <span className="w-5 text-[11px] font-bold text-slate-400">{rowLabel}</span>
                            <div className="flex gap-1.5">
                              {rowDesks.map((d) => {
                                const isSel = selectedDeskIds.includes(d.id);
                                const visualStatus =
                                  d.status === "BOOKED"
                                    ? "OCCUPIED"
                                    : d.status === "LOCKED_BY_OTHER"
                                      ? "LOCKED"
                                      : isSel
                                        ? "SELECTED"
                                        : d.desk_tier === "VIP"
                                          ? "VIP"
                                          : "AVAILABLE";
                                return (
                                  <button
                                    key={d.id}
                                    type="button"
                                    disabled={d.status === "BOOKED" || d.status === "LOCKED_BY_OTHER"}
                                    onClick={() => handleToggleDesk(d)}
                                    title={`${d.desk_number} (${formatRupiah(d.effective_price)})`}
                                    className="disabled:cursor-not-allowed"
                                  >
                                    <CinemaSeatVisual
                                      status={visualStatus}
                                      label={d.desk_number || `${d.row_label}${d.seat_number}`}
                                      size="sm"
                                    />
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                    <div>
                      <p className="text-[11px] text-slate-500">Estimasi Subtotal</p>
                      <p className="text-base font-extrabold text-[var(--brand-primary)]">
                        {formatRupiah(pricingSummary.subtotal)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={selectedDeskIds.length === 0 || selectedDeskIds.length !== deskCountTarget}
                      onClick={() => setBookingStep("CHECKOUT")}
                      className="rounded-full bg-[var(--brand-primary)] px-6 py-2.5 text-xs font-bold text-white disabled:opacity-40 transition"
                    >
                      Lanjut ke Pembayaran ({selectedDeskIds.length}/{deskCountTarget})
                    </button>
                  </div>
                </div>
              )}

              {bookingStep === "CHECKOUT" && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Mode Reservasi</span>
                      <span className="font-bold text-slate-900">
                        {bookingScope === "WHOLE_ROOM"
                          ? "Sewa Seluruh Ruangan"
                          : `${selectedDesksList.length} Meja (${selectedDesksList.map((d) => d.desk_number).join(", ")})`}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Subtotal Ruang</span>
                      <span className="font-semibold">{formatRupiah(pricingSummary.subtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Biaya Layanan</span>
                      <span className="font-semibold">{formatRupiah(pricingSummary.serviceFee)}</span>
                    </div>
                    {pricingSummary.promoDiscount > 0 && (
                      <div className="flex justify-between text-emerald-700 font-bold">
                        <span>Diskon Promo</span>
                        <span>-{formatRupiah(pricingSummary.promoDiscount)}</span>
                      </div>
                    )}
                    {pricingSummary.channelFee > 0 && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Biaya Channel</span>
                        <span className="font-semibold">{formatRupiah(pricingSummary.channelFee)}</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-extrabold text-[var(--brand-primary)]">
                      <span>Total Bayar</span>
                      <span>{formatRupiah(pricingSummary.total)}</span>
                    </div>
                  </div>

                  {promos.length > 0 && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700">Pilih Promo (Opsional)</label>
                      <select
                        value={selectedPromoId}
                        onChange={(e) => setSelectedPromoId(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                      >
                        <option value="">Tanpa Promo</option>
                        {promos.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title} ({p.discount_label || "Diskon"})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700">Metode Pembayaran</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {paymentMethods.map((pm) => (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setSelectedPmId(pm.id)}
                          className={`rounded-xl border p-3 text-left text-xs transition ${
                            selectedPmId === pm.id
                              ? "border-[var(--brand-primary)] bg-[var(--brand-primary)]/5 font-bold"
                              : "border-slate-200 bg-white"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span>{pm.name}</span>
                            {Number(pm.fee || 0) > 0 && (
                              <span className="text-[10px] text-slate-500">+{formatRupiah(pm.fee)}</span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        setBookingStep(bookingScope === "WHOLE_ROOM" && space?.booking_mode === "HYBRID" ? "SCOPE" : "DESK_MAP")
                      }
                      className="rounded-full border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-700"
                    >
                      Kembali
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleConfirmBooking}
                      className="flex-1 rounded-full bg-[var(--brand-primary)] px-6 py-2.5 text-xs font-bold text-white shadow-sm disabled:opacity-50"
                    >
                      {submitting ? "Memproses..." : `Bayar ${formatRupiah(pricingSummary.total)}`}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <MobileBottomNav active="home" />
    </div>
  );
}
