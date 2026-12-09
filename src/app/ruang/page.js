"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";
import { DeskChairVisual, isFacilityCategory } from "@/components/DeskChairVisual";
import { UserAccountMenu } from "@/components/UserAccountMenu";

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

function getLocalDateStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const START_HOURS = Array.from({ length: 14 }, (_, idx) => `${String(8 + idx).padStart(2, "0")}:00`);
const END_HOURS = Array.from({ length: 14 }, (_, idx) => `${String(9 + idx).padStart(2, "0")}:00`);

const CATEGORY_META = {
  INDIVIDUAL_DESK: {
    label: "Individual Desk",
    short: "IND",
    badge: "bg-sky-50 border-sky-300 text-sky-900",
    dot: "bg-sky-500",
  },
  GROUP_DESK: {
    label: "Group Desk (Meja Bersama)",
    short: "GRP",
    badge: "bg-amber-50 border-amber-300 text-amber-900",
    dot: "bg-amber-500",
  },
  STUDY_ROOM: {
    label: "Study Room",
    short: "STD",
    badge: "bg-emerald-50 border-emerald-300 text-emerald-900",
    dot: "bg-emerald-500",
  },
  COLLABORATE_ROOM: {
    label: "Collaborate Room",
    short: "COL",
    badge: "bg-rose-50 border-rose-300 text-rose-900",
    dot: "bg-rose-500",
  },
};

export default function UserBookingDashboardPage() {
  const router = useRouter();
  const { localePath } = useLang();
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "TitikFokus").replace(
    /cin[eé]mora|workmora/gi,
    "TitikFokus"
  );

  const [currentUser, setCurrentUser] = useState(null);
  const [venue, setVenue] = useState(null);
  const [floors, setFloors] = useState([]);
  const [selectedFloorId, setSelectedFloorId] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const [bookingDate, setBookingDate] = useState("");
  const [minDate, setMinDate] = useState("");
  const [todayStr, setTodayStr] = useState("");
  const [currentHourNow, setCurrentHourNow] = useState(null);
  const [startHour, setStartHour] = useState("09:00");
  const [endHour, setEndHour] = useState("11:00");

  const [selectedDeskIds, setSelectedDeskIds] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [selectedPmId, setSelectedPmId] = useState(null);
  const [userPoints, setUserPoints] = useState(0);
  const [usePoints, setUsePoints] = useState(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const today = getLocalDateStr(0);
    const nowHour = new Date().getHours();
    setTodayStr(today);
    setCurrentHourNow(nowHour);

    if (nowHour >= 21) {
      const tomorrow = getLocalDateStr(1);
      setMinDate(tomorrow);
      setBookingDate(tomorrow);
      setStartHour("09:00");
      setEndHour("11:00");
    } else {
      setMinDate(today);
      setBookingDate(today);
      const nextH = Math.max(8, nowHour + 1);
      setStartHour(`${String(nextH).padStart(2, "0")}:00`);
      setEndHour(`${String(Math.min(22, nextH + 1)).padStart(2, "0")}:00`);
    }

    if (typeof window !== "undefined") {
      const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
      if (!raw) {
        router.replace(localePath("/login?next=/ruang"));
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        setCurrentUser(parsed);
        setUserPoints(Number(parsed?.pointsBalance || 0));
      } catch {
        localStorage.removeItem("cinepolos_user");
        localStorage.removeItem("mtixx_user");
        router.replace(localePath("/login?next=/ruang"));
        return;
      }
      fetch("/api/auth/profile", { cache: "no-store" })
        .then(async (res) => {
          if (res.status === 401) {
            localStorage.removeItem("cinepolos_user");
            localStorage.removeItem("mtixx_user");
            router.replace(localePath("/login?next=/ruang"));
            return;
          }
          const prof = await res.json().catch(() => null);
          if (prof?.success && prof?.profile) {
            setUserPoints(Number(prof.profile.points_balance || 0));
          }
        })
        .catch(() => {});
    }

    fetch("/api/payment-methods", { cache: "no-store" })
      .then((r) => r.json())
      .then((pmRes) => {
        if (pmRes.success) {
          const list = pmRes.paymentMethods || pmRes.methods || [];
          const active = list.filter((m) => m.is_active !== false);
          setPaymentMethods(active);
          if (active.length > 0) setSelectedPmId(active[0].id);
        }
      })
      .catch(() => {});
  }, [localePath, router]);

  useEffect(() => {
    if (!bookingDate || !startHour || !endHour || startHour >= endHour) return;
    let cancelled = false;
    setLoading(true);
    setErrorMsg("");

    fetch(
      `/api/availability?date=${encodeURIComponent(bookingDate)}&startHour=${encodeURIComponent(startHour)}&endHour=${encodeURIComponent(endHour)}`,
      { cache: "no-store" }
    )
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data.success) {
          setVenue(data.venue || null);
          const list = data.floors || [];
          setFloors(list);
          setSelectedFloorId((prev) =>
            list.some((f) => Number(f.id) === Number(prev)) ? prev : list[0]?.id || null
          );
          setSelectedDeskIds((prev) => {
            const availSet = new Set(
              list.flatMap((f) => (f.desks || []).filter((d) => !d.isBooked).map((d) => Number(d.id)))
            );
            return prev.filter((id) => availSet.has(Number(id)));
          });
        }
      })
      .catch(() => {
        if (!cancelled) setErrorMsg("Gagal memuat ketersediaan meja.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [bookingDate, startHour, endHour]);

  const isTodaySelected = Boolean(todayStr && bookingDate === todayStr && currentHourNow !== null);

  const isStartHourPast = (h) => {
    if (!isTodaySelected) return false;
    return Number(h.split(":")[0]) <= currentHourNow;
  };

  const handleDateChange = (val) => {
    setBookingDate(val);
    if (val === todayStr && currentHourNow !== null) {
      const curStart = Number(startHour.split(":")[0]);
      if (curStart <= currentHourNow) {
        const nextH = Math.min(21, Math.max(8, currentHourNow + 1));
        setStartHour(`${String(nextH).padStart(2, "0")}:00`);
        setEndHour(`${String(Math.min(22, nextH + 1)).padStart(2, "0")}:00`);
      }
    }
  };

  const handleStartHourChange = (val) => {
    setStartHour(val);
    const sh = Number(val.split(":")[0]);
    const eh = Number(endHour.split(":")[0]);
    if (eh <= sh) {
      setEndHour(`${String(Math.min(22, sh + 1)).padStart(2, "0")}:00`);
    }
  };

  const validEndHours = useMemo(() => {
    const sh = Number(startHour.split(":")[0]);
    return END_HOURS.filter((h) => Number(h.split(":")[0]) > sh);
  }, [startHour]);

  const durationHours = useMemo(() => {
    const sh = Number(startHour.split(":")[0]);
    const eh = Number(endHour.split(":")[0]);
    return Math.max(1, eh - sh);
  }, [startHour, endHour]);

  const currentFloor = useMemo(
    () => floors.find((f) => Number(f.id) === Number(selectedFloorId)) || floors[0] || null,
    [floors, selectedFloorId]
  );

  const floorDesks = useMemo(() => currentFloor?.desks || [], [currentFloor]);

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

  const toggleDesk = (desk) => {
    if (desk.isBooked) return;
    setErrorMsg("");
    setSelectedDeskIds((prev) => {
      const exists = prev.includes(desk.id);
      if (exists) return prev.filter((id) => id !== desk.id);
      if (prev.length >= 8) {
        setErrorMsg("Maksimal 8 meja/kursi per transaksi.");
        return prev;
      }
      return [...prev, desk.id];
    });
  };

  const allDesks = useMemo(
    () =>
      floors.flatMap((fl) =>
        (fl.desks || []).map((d) => ({
          ...d,
          floorId: fl.id,
          floorName: fl.name,
        }))
      ),
    [floors]
  );

  const selectedDesks = useMemo(
    () => allDesks.filter((d) => selectedDeskIds.includes(Number(d.id))),
    [allDesks, selectedDeskIds]
  );

  const selectedFloorsLabel = useMemo(() => {
    const names = [...new Set(selectedDesks.map((d) => d.floorName).filter(Boolean))];
    return names.length > 0 ? names.join(", ") : (currentFloor?.name || "-");
  }, [selectedDesks, currentFloor]);

  const selectedPm = useMemo(
    () => paymentMethods.find((m) => Number(m.id) === Number(selectedPmId)) || null,
    [paymentMethods, selectedPmId]
  );

  const subtotal = useMemo(
    () => selectedDesks.reduce((acc, d) => acc + Number(d.hourly_price || 25000) * durationHours, 0),
    [selectedDesks, durationHours]
  );
  const rawChannelFee = Number(selectedPm?.fee || 0);
  const isFullPoints = Boolean(usePoints && userPoints > 0 && subtotal > 0 && userPoints >= subtotal);
  const pointsUsed = usePoints && userPoints > 0 && subtotal > 0
    ? (isFullPoints ? subtotal : Math.min(userPoints, subtotal + rawChannelFee))
    : 0;
  const channelFee = isFullPoints ? 0 : rawChannelFee;
  const totalAmount = isFullPoints ? 0 : Math.max(0, subtotal + channelFee - pointsUsed);
  const estimatedPointsEarned = isFullPoints ? 0 : Math.floor(totalAmount * 0.1);

  const handleConfirmBooking = async () => {
    if (!currentUser) {
      router.push(localePath("/login?next=/ruang"));
      return;
    }
    if (!currentFloor || selectedDesks.length === 0) {
      setErrorMsg("Silakan pilih minimal 1 meja/kursi pada denah lantai.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingMode: "HOURLY",
          bookingDate,
          startHour,
          endHour,
          floorId: currentFloor.id,
          deskIds: selectedDesks.map((d) => d.id),
          paymentMethodId: isFullPoints ? null : (selectedPm?.id || null),
          usePoints: Boolean(usePoints && pointsUsed > 0),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Gagal membuat booking.");
        return;
      }

      const code = encodeURIComponent(data.booking.booking_code);
      if (data.booking.status === "PENDING") {
        router.push(localePath(`/pembayaran/${code}`));
      } else {
        router.push(localePath(`/pesanan/${code}`));
      }
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  };

  const venueTitle = String(venue?.name || `${brandDisplay} Hub SCBD`).replace(
    /cin[eé]mora|workmora/gi,
    "TitikFokus"
  );
  const gridCols = Number(currentFloor?.grid_cols) || 10;
  const gridRows = Number(currentFloor?.grid_rows) || 8;

  return (
    <div className="min-h-screen bg-[#FDF8F3] text-[#141414] selection:bg-[#D94E32]/15 selection:text-[#141414]">
      <header className="sticky top-0 z-40 bg-[#FDF8F3] border-b border-stone-200/80">
        <div className="w-full flex items-center justify-between px-4 sm:px-8 lg:px-12 xl:px-16 py-3.5">
          <Link href={localePath("/")} className="flex items-center">
            <img src="/logo_titikfokus.svg" alt={brandDisplay} className="h-8 sm:h-9 w-auto" />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-stone-600">
            <span className="text-[#141414] font-bold">Booking Meja</span>
            <Link href={localePath("/pesanan")} className="hover:text-[#141414]">
              Pesanan Saya
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            {currentUser ? (
              <UserAccountMenu user={currentUser} pointsBalance={userPoints} />
            ) : (
              <Link
                href={localePath("/login?next=/ruang")}
                className="rounded-full bg-[#141414] px-4 py-1.5 text-xs font-bold text-white"
              >
                Masuk
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-5">
          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#D94E32]">
              {venueTitle} • Booking Per Jam
            </p>
            <h1 className="font-['Playfair_Display',Georgia,serif] text-3xl sm:text-4xl font-bold tracking-[-0.02em]">
              Pilih Tanggal, Jam &amp; Kursi
            </h1>
            <p className="text-sm text-stone-600">
              Tentukan tanggal dan rentang jam sewa, lalu pilih kursi/ruangan yang tersedia pada denah lantai.
            </p>
          </div>

          {currentUser && (
            <div className="rounded-2xl border border-stone-200 bg-white px-4 py-2.5 text-xs">
              <span className="text-stone-500">Booking atas nama: </span>
              <strong className="text-[#141414]">{currentUser.fullName}</strong>
              <span className="text-stone-400"> • </span>
              <span className="text-stone-600">{currentUser.email}</span>
            </div>
          )}
        </div>

        {/* Step 1: Date & Hour Range Picker + Floor Tabs */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-500">
                1. Tanggal Booking
              </label>
              <input
                type="date"
                min={minDate}
                value={bookingDate}
                onChange={(e) => handleDateChange(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-[#FDF8F3]/60 px-3.5 py-2.5 text-sm font-semibold text-[#141414] outline-none focus:border-[#D94E32]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-500">
                2. Jam Mulai
              </label>
              <select
                value={startHour}
                onChange={(e) => handleStartHourChange(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-[#FDF8F3]/60 px-3.5 py-2.5 text-sm font-semibold text-[#141414] outline-none focus:border-[#D94E32]"
              >
                {START_HOURS.map((h) => {
                  const past = isStartHourPast(h);
                  return (
                    <option key={h} value={h} disabled={past}>
                      {h} WIB{past ? " (Lewat)" : ""}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-500">
                3. Jam Selesai ({durationHours} Jam)
              </label>
              <select
                value={endHour}
                onChange={(e) => setEndHour(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-[#FDF8F3]/60 px-3.5 py-2.5 text-sm font-semibold text-[#141414] outline-none focus:border-[#D94E32]"
              >
                {validEndHours.map((h) => (
                  <option key={h} value={h}>
                    {h} WIB
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-500">
                4. Filter Kategori
              </label>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-[#FDF8F3]/60 px-3.5 py-2.5 text-sm font-semibold text-[#141414] outline-none focus:border-[#D94E32]"
              >
                <option value="ALL">Semua Kategori</option>
                <option value="INDIVIDUAL_DESK">Individual Desk</option>
                <option value="GROUP_DESK">Group Desk</option>
                <option value="STUDY_ROOM">Study Room</option>
                <option value="COLLABORATE_ROOM">Collaborate Room</option>
              </select>
            </div>
          </div>

          {/* Floor Tabs */}
          {floors.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-100">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-500 mr-2">
                Pilih Lantai:
              </span>
              {floors.map((fl) => {
                const availCount = (fl.desks || []).filter((d) => !d.isBooked && !isFacilityCategory(d.space_category)).length;
                const pickedCount = (fl.desks || []).filter((d) => selectedDeskIds.includes(Number(d.id))).length;
                const active = Number(fl.id) === Number(currentFloor?.id);
                return (
                  <button
                    key={fl.id}
                    type="button"
                    onClick={() => {
                      setSelectedFloorId(fl.id);
                    }}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                      active
                        ? "bg-[#141414] text-white"
                        : "border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                    }`}
                  >
                    {fl.name} ({availCount} tersedia){pickedCount > 0 ? ` • ${pickedCount} dipilih` : ""}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Main Grid: Floor Layout + Checkout Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
          {/* Floor Map */}
          <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-[#141414]">
                  Denah {currentFloor?.name || "Lantai"} • {startHour}–{endHour} WIB
                </h2>
                <p className="text-xs text-stone-500">
                  Klik kursi/meja yang tersedia untuk memilih. Warna menandakan kategori tempat.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-stone-600">
                {Object.entries(CATEGORY_META)
                  .filter(([k]) =>
                    floorDesks.some((d) => String(d.space_category || "INDIVIDUAL_DESK").toUpperCase() === k)
                  )
                  .map(([k, meta]) => (
                    <span key={k} className="inline-flex items-center gap-1.5">
                      <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                      {meta.label}
                    </span>
                  ))}
                {floorDesks.length > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-stone-300" />
                    Terisi
                  </span>
                )}
              </div>
            </div>

            {loading ? (
              <div className="h-80 rounded-2xl bg-stone-100 animate-pulse" />
            ) : floorDesks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 bg-[#FDF8F3] p-12 text-center space-y-2">
                <p className="text-sm font-bold text-[#141414]">Denah lantai ini belum memiliki meja</p>
                <p className="text-xs text-stone-500">
                  Admin dapat menggambar layout meja pada menu <strong>Admin → Denah Lantai</strong>.
                </p>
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

                      const meta = CATEGORY_META[occ.space_category] || CATEGORY_META.INDIVIDUAL_DESK;
                      const isSelected = selectedDeskIds.includes(occ.id);
                      const dimmed =
                        categoryFilter !== "ALL" && occ.space_category !== categoryFilter;

                      return (
                        <button
                          key={occ.id}
                          type="button"
                          disabled={occ.isBooked}
                          onClick={() => toggleDesk(occ)}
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
                          } ${dimmed ? "opacity-30" : ""}`}
                          title={`${occ.desk_number} • ${meta.label} (${occ.width_cells || 1}×${occ.height_cells || 1}) • ${formatRupiah(occ.hourly_price)}/jam`}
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
          </section>

          {/* Checkout Summary Panel */}
          <aside className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-xs space-y-5 sticky top-20">
            <h2 className="text-base font-extrabold text-[#141414]">Ringkasan Booking</h2>

            <div className="rounded-xl bg-[#FDF8F3] border border-stone-200 p-4 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-stone-500">Lantai</span>
                <span className="font-bold text-[#141414] text-right">{selectedFloorsLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Tanggal</span>
                <span className="font-bold text-[#141414]">{bookingDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Jam Sewa</span>
                <span className="font-bold text-[#141414]">
                  {startHour} – {endHour} WIB ({durationHours} jam)
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-stone-500 shrink-0">Kursi Dipilih</span>
                <span className="font-extrabold text-[#D94E32] text-right">
                  {selectedDesks.length > 0
                    ? selectedDesks.map((d) => `${d.desk_number} (${d.floorName})`).join(", ")
                    : "Belum dipilih"}
                </span>
              </div>
            </div>

            {selectedDesks.length > 0 && (
              <div className="space-y-1.5 text-xs border-t border-stone-100 pt-3">
                {selectedDesks.map((d) => {
                  const meta = CATEGORY_META[d.space_category] || CATEGORY_META.INDIVIDUAL_DESK;
                  return (
                    <div key={d.id} className="flex justify-between text-stone-700">
                      <span>
                        <strong>{d.desk_number}</strong> • {d.floorName} ({meta.label} × {durationHours}j)
                      </span>
                      <span className="font-bold">
                        {formatRupiah(Number(d.hourly_price) * durationHours)}
                      </span>
                    </div>
                  );
                })}
                {channelFee > 0 && (
                  <div className="flex justify-between text-stone-500">
                    <span>Biaya Layanan Pembayaran</span>
                    <span>{formatRupiah(channelFee)}</span>
                  </div>
                )}
                {pointsUsed > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Potongan Poin Saya</span>
                    <span>-{formatRupiah(pointsUsed)}</span>
                  </div>
                )}
              </div>
            )}

            {/* Tukar Poin Saya */}
            <div className="rounded-xl border border-[#D94E32]/25 bg-[#FDF8F3] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#141414]">Pakai Poin Saya</p>
                  <p className="text-[11px] text-stone-500">
                    Saldo tersedia:{" "}
                    <strong className="text-[#D94E32] tabular-nums">{formatRupiah(userPoints)}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={userPoints <= 0 || selectedDesks.length === 0}
                  onClick={() => setUsePoints((prev) => !prev)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    usePoints && userPoints > 0 ? "bg-[#D94E32]" : "bg-stone-300"
                  }`}
                  aria-label="Gunakan Poin Saya"
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                      usePoints && userPoints > 0 ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
              {usePoints && pointsUsed > 0 && (
                <p className="text-[11px] font-semibold text-emerald-700">
                  {isFullPoints
                    ? `Total sewa dibayar penuh dengan ${formatRupiah(pointsUsed)} Poin.`
                    : `Memotong ${formatRupiah(pointsUsed)} — sisa ${formatRupiah(totalAmount)} dibayar metode lain.`}
                </p>
              )}
            </div>

            {!isFullPoints && (
              <div className="space-y-2 border-t border-stone-100 pt-3">
                <label className="block text-xs font-bold text-[#141414]">
                  {pointsUsed > 0 ? "Metode Pembayaran Sisa" : "Metode Pembayaran"}
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {paymentMethods.map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setSelectedPmId(pm.id)}
                      className={`rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                        Number(selectedPmId) === Number(pm.id)
                          ? "border-[#D94E32] bg-[#D94E32]/5 text-[#141414]"
                          : "border-stone-200 text-stone-700 hover:bg-stone-50"
                      }`}
                    >
                      <span>{pm.name}</span>
                      <span className="text-stone-500">
                        {Number(pm.fee || 0) > 0 ? `+${formatRupiah(pm.fee)}` : "Gratis"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {errorMsg}
              </div>
            )}

            <div className="border-t border-stone-200 pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-stone-600">Total Bayar</span>
                <span className="text-xl font-extrabold text-[#141414]">
                  {formatRupiah(totalAmount)}
                </span>
              </div>
              {selectedDesks.length > 0 && (
                <div className="flex items-center justify-between rounded-lg bg-emerald-50 border border-emerald-200/70 px-3 py-1.5 text-[11px] font-semibold text-emerald-800">
                  <span>Bonus Poin (10% pembayaran non-poin)</span>
                  <span className="font-bold tabular-nums">+{formatRupiah(estimatedPointsEarned)}</span>
                </div>
              )}

              <button
                type="button"
                disabled={submitting || selectedDesks.length === 0}
                onClick={handleConfirmBooking}
                className="w-full rounded-full bg-[#D94E32] py-3.5 text-sm font-bold text-white hover:bg-[#c44228] disabled:opacity-50 transition cursor-pointer"
              >
                {submitting ? "Memproses..." : "Bayar & Dapatkan QR Booking"}
              </button>
              <p className="text-[11px] text-center text-stone-500">
                Setelah pembayaran lunas, invoice &amp; QR check-in (berisi nomor kursi) dikirim otomatis ke email Anda.
              </p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
