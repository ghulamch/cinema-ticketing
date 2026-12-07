"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CinemaSeatVisual } from "@/components/CinemaSeat";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { useLang } from "@/lib/i18n";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";
import { slugifyTitle } from "@/lib/slug";

function formatRupiah(num) {
  return "Rp " + Number(num || 0).toLocaleString("id-ID");
}

function getLocalDateStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDateHeading(isoDate) {
  if (!isoDate) return "";
  const [y, m, d] = String(isoDate).slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

const HOUR_OPTIONS = Array.from({ length: 15 }, (_, idx) => {
  const h = 8 + idx;
  return `${String(h).padStart(2, "0")}:00`;
});

const MODE_LABELS = {
  PER_DESK: "Per Meja",
  WHOLE_ROOM: "Seluruh Ruangan",
  HYBRID: "Per Meja / Seluruh Ruang",
};

export default function UserBookingDashboardPage() {
  const router = useRouter();
  const { localePath, t } = useLang();
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "Studyholic").replace(
    /cin[eé]mora|workmora/gi,
    "Studyholic"
  );

  const [currentUser, setCurrentUser] = useState(null);
  const [venue, setVenue] = useState(null);
  const [spaces, setSpaces] = useState([]);
  const [allSlots, setAllSlots] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [serviceFeePerBooking, setServiceFeePerBooking] = useState(4000);
  const [loading, setLoading] = useState(true);

  // Dashboard Filter State: Date Range & Hour Range
  const [selectedSpaceId, setSelectedSpaceId] = useState("ALL");
  const [minDate, setMinDate] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [fromHour, setFromHour] = useState("08:00");
  const [toHour, setToHour] = useState("22:00");
  const [searchQuery, setSearchQuery] = useState("");

  // Booking Drawer State
  const [activeSlot, setActiveSlot] = useState(null);
  const [bookingStep, setBookingStep] = useState(null); // "SCOPE" | "DESK_MAP" | "CHECKOUT"
  const [bookingScope, setBookingScope] = useState("PER_DESK");
  const [deskCountTarget, setDeskCountTarget] = useState(1);
  const [desks, setDesks] = useState([]);
  const [desksLoading, setDesksLoading] = useState(false);
  const [wholeRoomAvailable, setWholeRoomAvailable] = useState(false);
  const [selectedDeskIds, setSelectedDeskIds] = useState([]);
  const [lockExpiresAt, setLockExpiresAt] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [selectedPmId, setSelectedPmId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");

  const sessionIdRef = useRef("");

  useEffect(() => {
    if (!sessionIdRef.current) {
      sessionIdRef.current =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    }
    const todayStr = getLocalDateStr(0);
    setMinDate(todayStr);
    setStartDate(todayStr);
    setEndDate(getLocalDateStr(6));

    if (typeof window !== "undefined") {
      const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
      if (!raw) {
        router.replace(localePath("/login?next=/ruang"));
        return;
      }
      try {
        setCurrentUser(JSON.parse(raw));
      } catch {
        localStorage.removeItem("cinepolos_user");
        localStorage.removeItem("mtixx_user");
        router.replace(localePath("/login?next=/ruang"));
        return;
      }
      fetch("/api/auth/profile", { cache: "no-store" })
        .then((res) => {
          if (res.status === 401) {
            localStorage.removeItem("cinepolos_user");
            localStorage.removeItem("mtixx_user");
            router.replace(localePath("/login?next=/ruang"));
          }
        })
        .catch(() => {});
    }

    async function loadDashboard() {
      setLoading(true);
      try {
        const [spacesRes, pmRes] = await Promise.all([
          fetch("/api/spaces?limit=24", { cache: "no-store" }).then((r) => r.json()),
          fetch("/api/payment-methods", { cache: "no-store" }).then((r) => r.json()),
        ]);

        if (pmRes.success) {
          const activePms = (pmRes.methods || []).filter((m) => m.is_active !== false);
          setPaymentMethods(activePms);
          if (activePms.length > 0) setSelectedPmId(activePms[0].id);
        }

        if (spacesRes.success && spacesRes.data) {
          setVenue(spacesRes.data.venue || null);
          const avail = spacesRes.data.availableSpaces || [];
          setSpaces(avail);

          const detailResponses = await Promise.all(
            avail.map((sp) =>
              fetch(`/api/spaces/${sp.id}`, { cache: "no-store" })
                .then((r) => r.json())
                .catch(() => null)
            )
          );

          const combinedSlots = [];
          for (const dRes of detailResponses) {
            if (dRes?.success && dRes.space) {
              if (typeof dRes.serviceFeePerTicket === "number") {
                setServiceFeePerBooking(Number(dRes.serviceFeePerTicket));
              }
              for (const sl of dRes.timeSlots || []) {
                combinedSlots.push({
                  ...sl,
                  space_title: dRes.space.title,
                  space_category: dRes.space.category,
                  booking_mode: dRes.space.booking_mode || "PER_DESK",
                  whole_room_price: Number(dRes.space.whole_room_price || 0),
                  capacity_label: dRes.space.capacity_label || "1 Orang",
                  poster_src: dRes.space.poster_src,
                });
              }
            }
          }
          setAllSlots(combinedSlots);
        }
      } catch {
        // Handled by empty UI state
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  const filteredSlots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allSlots
      .filter((sl) => {
        if (sl.status !== "OPEN") return false;
        if (selectedSpaceId !== "ALL" && String(sl.space_id) !== String(selectedSpaceId)) {
          return false;
        }
        const dateStr = String(sl.slot_date || "").slice(0, 10);
        if (startDate && dateStr < startDate) return false;
        if (endDate && dateStr > endDate) return false;

        const startHHMM = String(sl.start_time || "").slice(0, 5);
        if (fromHour && startHHMM < fromHour) return false;
        if (toHour && startHHMM > toHour) return false;

        if (
          q &&
          !String(sl.space_title || "").toLowerCase().includes(q) &&
          !String(sl.room_name || "").toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const da = `${String(a.slot_date).slice(0, 10)} ${String(a.start_time)}`;
        const db = `${String(b.slot_date).slice(0, 10)} ${String(b.start_time)}`;
        return da.localeCompare(db);
      });
  }, [allSlots, selectedSpaceId, startDate, endDate, fromHour, toHour, searchQuery]);

  const slotsByDate = useMemo(() => {
    const map = new Map();
    for (const sl of filteredSlots) {
      const key = String(sl.slot_date || "").slice(0, 10);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(sl);
    }
    return Array.from(map.entries());
  }, [filteredSlots]);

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
    if (activeSlot) releaseAllLocks(activeSlot.id);
    setActiveSlot(null);
    setBookingStep(null);
    setSelectedDeskIds([]);
    setLockExpiresAt(null);
    setSecondsLeft(0);
    setModalError("");
  }, [activeSlot, releaseAllLocks]);

  useEffect(() => {
    if (!lockExpiresAt) {
      setSecondsLeft(0);
      return;
    }
    const tick = () => {
      const diff = Math.max(0, Math.floor((new Date(lockExpiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
      if (diff <= 0) closeBookingModal();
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

  const handleOpenSlot = async (slot) => {
    if (!currentUser) {
      router.push(localePath("/login?next=/ruang"));
      return;
    }
    setActiveSlot(slot);
    setSelectedDeskIds([]);
    setModalError("");
    setLockExpiresAt(null);

    const mode = slot.booking_mode || "PER_DESK";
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

  const pricingSummary = useMemo(() => {
    if (!activeSlot) return { subtotal: 0, serviceFee: 0, channelFee: 0, total: 0 };
    const subtotal =
      bookingScope === "WHOLE_ROOM"
        ? Number(activeSlot.whole_room_price || 0) > 0
          ? Number(activeSlot.whole_room_price)
          : desks.reduce((s, d) => s + Number(d.effective_price || activeSlot.price || 0), 0)
        : selectedDesksList.reduce((s, d) => s + Number(d.effective_price || activeSlot.price || 0), 0);

    const serviceFee =
      (bookingScope === "WHOLE_ROOM" ? 1 : selectedDesksList.length) * serviceFeePerBooking;
    const channelFee = Math.max(0, Number(selectedPm?.fee || 0));
    const total = Math.max(0, subtotal + serviceFee + channelFee);
    return { subtotal, serviceFee, channelFee, total };
  }, [activeSlot, bookingScope, desks, selectedDesksList, serviceFeePerBooking, selectedPm]);

  const handleConfirmBooking = async () => {
    if (!activeSlot) return;
    setSubmitting(true);
    setModalError("");
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spaceTitle: activeSlot.space_title,
          slotId: activeSlot.id,
          wholeRoom: bookingScope === "WHOLE_ROOM",
          deskIds: bookingScope === "WHOLE_ROOM" ? [] : selectedDeskIds,
          expectedCount: bookingScope === "WHOLE_ROOM" ? undefined : selectedDeskIds.length,
          sessionId: sessionIdRef.current,
          paymentMethodId: selectedPm?.id || null,
          paymentMethodCode: selectedPm?.code || "QRIS",
          paymentMethod: selectedPm?.name || "QRIS",
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Gagal memproses reservasi.");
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

  const venueTitle = String(venue?.name || `${brandDisplay} Hub SCBD`).replace(
    /cin[eé]mora|workmora/gi,
    "Studyholic"
  );

  return (
    <div className="min-h-screen bg-[#FDF8F3] text-[#141414] selection:bg-[#D94E32]/15 selection:text-[#141414]">
      <header className="sticky top-0 z-40 bg-[#FDF8F3] border-b border-stone-200/80">
        <div className="w-full flex items-center justify-between px-4 sm:px-8 lg:px-12 xl:px-16 py-3.5">
          <Link href={localePath("/")} className="flex items-center">
            <img src="/logo_studyholic.svg" alt={brandDisplay} className="h-8 sm:h-9 w-auto" />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-stone-600">
            <Link href={localePath("/")} className="hover:text-[#141414]">
              Beranda
            </Link>
            <span className="text-[#141414] font-bold">Dashboard Booking</span>
            <Link href={localePath("/lokasi")} className="hover:text-[#141414]">
              Lokasi
            </Link>
            <Link href={localePath("/pesanan")} className="hover:text-[#141414]">
              {t.myOrders}
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            {currentUser ? (
              <Link
                href={localePath("/profil")}
                className="rounded-lg border border-stone-300 bg-white px-3.5 py-1.5 text-sm font-semibold text-[#141414] hover:border-stone-500 transition"
              >
                {currentUser.fullName?.split(" ")[0] || "Member"}
              </Link>
            ) : (
              <Link
                href={localePath("/login?next=/ruang")}
                className="rounded-full bg-[#D94E32] px-4 py-2 text-sm font-bold text-white hover:bg-[#c44228] transition"
              >
                Masuk
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 pt-8 pb-28 space-y-8">
        {/* Dashboard Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-stone-200 pb-6">
          <div className="space-y-1.5">
            <h1 className="font-['Playfair_Display',Georgia,serif] text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-[#141414]">
              Dashboard Booking Meja &amp; Ruang
            </h1>
            <p className="text-sm text-stone-600">
              {venueTitle} • Pilih rentang tanggal, jam sesi, lalu pilih meja atau seluruh ruangan.
            </p>
          </div>
          {currentUser && (
            <Link
              href={localePath("/pesanan")}
              className="inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-bold text-[#141414] hover:border-[#141414] transition self-start sm:self-auto"
            >
              <span>Lihat Tiket / QR Check-In</span>
              <span>→</span>
            </Link>
          )}
        </div>

        {/* Date Range & Hour Selector Panel */}
        <section className="rounded-xl bg-white border border-stone-200 p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-500">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={startDate}
                min={minDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setStartDate(val);
                  if (endDate && val > endDate) setEndDate(val);
                }}
                className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/60 px-3.5 py-2.5 text-sm font-semibold text-[#141414] focus:border-[#141414] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-500">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={endDate}
                min={startDate || minDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/60 px-3.5 py-2.5 text-sm font-semibold text-[#141414] focus:border-[#141414] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-500">
                Jam Mulai
              </label>
              <select
                value={fromHour}
                onChange={(e) => setFromHour(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/60 px-3.5 py-2.5 text-sm font-semibold text-[#141414] focus:border-[#141414] focus:bg-white focus:outline-none"
              >
                {HOUR_OPTIONS.map((h) => (
                  <option key={h} value={h}>
                    {h} WIB
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-500">
                Sampai Jam
              </label>
              <select
                value={toHour}
                onChange={(e) => setToHour(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/60 px-3.5 py-2.5 text-sm font-semibold text-[#141414] focus:border-[#141414] focus:bg-white focus:outline-none"
              >
                {HOUR_OPTIONS.map((h) => (
                  <option key={h} value={h}>
                    {h} WIB
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-500">
                Cari Ruang / Zona
              </label>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Individual, Group, Study..."
                className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/60 px-3.5 py-2.5 text-sm text-[#141414] placeholder-stone-400 focus:border-[#141414] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Quick Space Type & Time Presets */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-100">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedSpaceId("ALL")}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  selectedSpaceId === "ALL"
                    ? "bg-[#141414] text-white"
                    : "border border-stone-200 bg-[#FDF8F3] text-stone-700 hover:border-stone-400"
                }`}
              >
                Semua Tempat
              </button>
              {spaces.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setSelectedSpaceId(String(sp.id))}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                    String(selectedSpaceId) === String(sp.id)
                      ? "bg-[#D94E32] text-white"
                      : "border border-stone-200 bg-[#FDF8F3] text-stone-700 hover:border-stone-400"
                  }`}
                >
                  {sp.title}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-stone-500 font-semibold mr-1">Jam Cepat:</span>
              <button
                type="button"
                onClick={() => {
                  setFromHour("08:00");
                  setToHour("12:00");
                }}
                className="rounded-md border border-stone-200 px-2.5 py-1 font-semibold text-stone-700 hover:border-[#141414]"
              >
                Pagi (08-12)
              </button>
              <button
                type="button"
                onClick={() => {
                  setFromHour("12:00");
                  setToHour("17:00");
                }}
                className="rounded-md border border-stone-200 px-2.5 py-1 font-semibold text-stone-700 hover:border-[#141414]"
              >
                Siang (12-17)
              </button>
              <button
                type="button"
                onClick={() => {
                  setFromHour("17:00");
                  setToHour("22:00");
                }}
                className="rounded-md border border-stone-200 px-2.5 py-1 font-semibold text-stone-700 hover:border-[#141414]"
              >
                Malam (17-22)
              </button>
              <button
                type="button"
                onClick={() => {
                  setFromHour("08:00");
                  setToHour("22:00");
                }}
                className="rounded-md border border-stone-200 px-2.5 py-1 font-semibold text-[#D94E32] hover:border-[#D94E32]"
              >
                Semua Jam
              </button>
            </div>
          </div>
        </section>

        {/* Slots Grouped By Date */}
        {loading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="h-40 rounded-xl bg-stone-200/70 animate-pulse" />
            ))}
          </div>
        ) : slotsByDate.length === 0 ? (
          <div className="rounded-xl bg-white border border-stone-200 p-10 text-center space-y-3">
            <p className="text-base font-bold text-[#141414]">
              Tidak ada sesi tersedia pada rentang tanggal dan jam yang dipilih.
            </p>
            <p className="text-sm text-stone-600">
              Coba perluas rentang tanggal atau ubah rentang jam ke 08:00 - 22:00 WIB.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedSpaceId("ALL");
                setStartDate(getLocalDateStr(0));
                setEndDate(getLocalDateStr(6));
                setFromHour("08:00");
                setToHour("22:00");
                setSearchQuery("");
              }}
              className="rounded-full bg-[#D94E32] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#c44228] transition"
            >
              Reset Filter Jadwal
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {slotsByDate.map(([dateKey, daySlots]) => (
              <section key={dateKey} className="space-y-4">
                <div className="flex items-center justify-between border-b border-stone-200 pb-2">
                  <h2 className="font-['Playfair_Display',Georgia,serif] text-xl sm:text-2xl font-bold text-[#141414]">
                    {formatDateHeading(dateKey)}
                  </h2>
                  <span className="text-xs font-bold text-stone-500 tabular-nums">
                    {daySlots.length} sesi tersedia
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {daySlots.map((sl) => {
                    const soldOut = Number(sl.available_desks || 0) <= 0;
                    return (
                      <div
                        key={sl.id}
                        className="rounded-xl bg-white border border-stone-200 p-4 flex flex-col justify-between space-y-4 hover:border-[#141414] transition"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <span className="rounded bg-[#FDF8F3] border border-stone-200 px-2 py-0.5 text-[11px] font-bold text-stone-700">
                              {MODE_LABELS[sl.booking_mode] || "Per Meja"}
                            </span>
                            <span className="text-xs font-bold text-stone-500 tabular-nums">
                              {sl.available_desks} meja kosong
                            </span>
                          </div>

                          <div>
                            <Link
                              href={localePath(`/ruang/${slugifyTitle(sl.space_title)}`)}
                              className="text-base font-extrabold text-[#141414] hover:text-[#D94E32] transition block truncate"
                            >
                              {sl.space_title}
                            </Link>
                            <p className="text-xs text-stone-500 truncate">
                              {sl.room_name} • {sl.capacity_label}
                            </p>
                          </div>

                          <p className="text-lg font-extrabold text-[#141414] tabular-nums">
                            {String(sl.start_time).slice(0, 5)} - {String(sl.end_time).slice(0, 5)} WIB
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-stone-100">
                          <div className="tabular-nums">
                            <p className="text-sm font-extrabold text-[#D94E32]">
                              {formatRupiah(
                                sl.booking_mode === "WHOLE_ROOM" && sl.whole_room_price > 0
                                  ? sl.whole_room_price
                                  : sl.price
                              )}
                            </p>
                            <p className="text-[11px] text-stone-500">
                              {sl.booking_mode === "WHOLE_ROOM" ? "/ruangan" : "/meja"}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={soldOut}
                            onClick={() => handleOpenSlot(sl)}
                            className="rounded-full bg-[#D94E32] px-4 py-2 text-xs font-bold text-white hover:bg-[#c44228] transition disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            {soldOut ? "Penuh" : "Pilih Meja →"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      {/* Interactive Desk Map / Hybrid Checkout Modal */}
      {activeSlot && bookingStep && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 p-0 sm:p-4">
          <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold text-[#141414]">{activeSlot.space_title}</h2>
                <p className="text-xs text-stone-500 tabular-nums">
                  {activeSlot.room_name} • {String(activeSlot.slot_date).slice(0, 10)} •{" "}
                  {String(activeSlot.start_time).slice(0, 5)} - {String(activeSlot.end_time).slice(0, 5)} WIB
                </p>
              </div>
              <div className="flex items-center gap-2">
                {secondsLeft > 0 && (
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900 tabular-nums">
                    {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
                  </span>
                )}
                <button
                  type="button"
                  onClick={closeBookingModal}
                  className="rounded-full border border-stone-300 px-3 py-1 text-xs font-bold text-stone-700 hover:bg-stone-100"
                >
                  Tutup
                </button>
              </div>
            </div>

            <div className="p-5 space-y-5">
              {modalError && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-semibold text-rose-700">
                  {modalError}
                </div>
              )}

              {bookingStep === "SCOPE" && (
                <div className="space-y-4">
                  <p className="text-sm font-extrabold text-[#141414]">Pilih Mode Pemesanan</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setBookingScope("PER_DESK");
                        setBookingStep("DESK_MAP");
                      }}
                      className="rounded-xl border border-stone-300 p-4 text-left hover:border-[#141414] transition space-y-1"
                    >
                      <p className="text-sm font-extrabold text-[#141414]">Pilih Meja Tertentu</p>
                      <p className="text-xs text-stone-600">Pilih 1-8 meja pada denah ruangan.</p>
                      <p className="text-xs font-bold text-[#D94E32] pt-1 tabular-nums">
                        {formatRupiah(activeSlot.price)} / meja
                      </p>
                    </button>

                    <button
                      type="button"
                      disabled={!wholeRoomAvailable}
                      onClick={() => lockWholeRoomAndContinue(activeSlot)}
                      className={`rounded-xl border p-4 text-left transition space-y-1 ${
                        wholeRoomAvailable
                          ? "border-stone-300 hover:border-[#D94E32]"
                          : "border-stone-200 bg-stone-50 opacity-50 cursor-not-allowed"
                      }`}
                    >
                      <p className="text-sm font-extrabold text-[#141414]">Sewa Seluruh Ruangan</p>
                      <p className="text-xs text-stone-600">
                        {wholeRoomAvailable ? "Booking privat seluruh ruangan." : "Sebagian meja sudah terpesan."}
                      </p>
                      <p className="text-xs font-bold text-[#D94E32] pt-1 tabular-nums">
                        {formatRupiah(
                          Number(activeSlot.whole_room_price || 0) > 0
                            ? activeSlot.whole_room_price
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
                      <p className="text-xs font-bold text-stone-700">Jumlah Meja Dibutuhkan</p>
                      <div className="flex gap-1.5 mt-1.5">
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setDeskCountTarget(n)}
                            className={`h-8 w-8 rounded-lg text-xs font-bold transition ${
                              deskCountTarget === n
                                ? "bg-[#141414] text-white"
                                : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="text-xs text-stone-500">Meja Terpilih</p>
                      <p className="text-xs font-extrabold text-[#141414]">
                        {selectedDesksList.length > 0
                          ? selectedDesksList.map((d) => d.desk_number).join(", ")
                          : "-"}
                      </p>
                    </div>
                  </div>

                  {desksLoading ? (
                    <div className="h-44 rounded-xl bg-stone-100 animate-pulse" />
                  ) : (
                    <div className="rounded-xl border border-stone-200 bg-[#FDF8F3] p-4 space-y-3 overflow-x-auto">
                      <div className="mx-auto w-3/4 rounded-full bg-stone-300/70 py-1 text-center text-[10px] font-bold tracking-widest text-stone-600 uppercase">
                        Area Depan / Whiteboard
                      </div>

                      <div className="space-y-2 min-w-max mx-auto">
                        {rowsGrouped.map(([rowLabel, rowDesks]) => (
                          <div key={rowLabel} className="flex items-center justify-center gap-2">
                            <span className="w-5 text-xs font-bold text-stone-400">{rowLabel}</span>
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

                  <div className="flex items-center justify-between pt-2 border-t border-stone-200">
                    <div className="tabular-nums">
                      <p className="text-xs text-stone-500">Estimasi Subtotal</p>
                      <p className="text-base font-extrabold text-[#141414]">
                        {formatRupiah(pricingSummary.subtotal)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={selectedDeskIds.length === 0 || selectedDeskIds.length !== deskCountTarget}
                      onClick={() => setBookingStep("CHECKOUT")}
                      className="rounded-full bg-[#D94E32] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#c44228] disabled:opacity-40 transition"
                    >
                      Lanjut Bayar ({selectedDeskIds.length}/{deskCountTarget})
                    </button>
                  </div>
                </div>
              )}

              {bookingStep === "CHECKOUT" && (
                <div className="space-y-4">
                  <div className="rounded-xl bg-[#FDF8F3] border border-stone-200 p-4 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-stone-600">Mode Reservasi</span>
                      <span className="font-bold text-[#141414]">
                        {bookingScope === "WHOLE_ROOM"
                          ? "Sewa Seluruh Ruangan"
                          : `${selectedDesksList.length} Meja (${selectedDesksList.map((d) => d.desk_number).join(", ")})`}
                      </span>
                    </div>
                    <div className="flex justify-between tabular-nums">
                      <span className="text-stone-600">Subtotal Ruang</span>
                      <span className="font-semibold">{formatRupiah(pricingSummary.subtotal)}</span>
                    </div>
                    <div className="flex justify-between tabular-nums">
                      <span className="text-stone-600">Biaya Layanan</span>
                      <span className="font-semibold">{formatRupiah(pricingSummary.serviceFee)}</span>
                    </div>
                    {pricingSummary.channelFee > 0 && (
                      <div className="flex justify-between tabular-nums">
                        <span className="text-stone-600">Biaya Channel</span>
                        <span className="font-semibold">{formatRupiah(pricingSummary.channelFee)}</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-2 border-t border-stone-200 text-sm font-extrabold text-[#141414] tabular-nums">
                      <span>Total Bayar</span>
                      <span>{formatRupiah(pricingSummary.total)}</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-[#141414]">Metode Pembayaran</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {paymentMethods.map((pm) => (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setSelectedPmId(pm.id)}
                          className={`rounded-lg border p-3 text-left text-xs transition ${
                            selectedPmId === pm.id
                              ? "border-[#D94E32] bg-[#D94E32]/5 font-bold"
                              : "border-stone-200 bg-white"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span>{pm.name}</span>
                            {Number(pm.fee || 0) > 0 && (
                              <span className="text-[10px] text-stone-500">+{formatRupiah(pm.fee)}</span>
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
                        setBookingStep(
                          bookingScope === "WHOLE_ROOM" && activeSlot.booking_mode === "HYBRID"
                            ? "SCOPE"
                            : "DESK_MAP"
                        )
                      }
                      className="rounded-full border border-stone-300 px-4 py-2.5 text-xs font-bold text-stone-700"
                    >
                      Kembali
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleConfirmBooking}
                      className="flex-1 rounded-full bg-[#D94E32] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#c44228] disabled:opacity-50 transition"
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
