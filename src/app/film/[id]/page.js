"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CinemaSeatVisual } from "@/components/CinemaSeat";
import { SiteHeader } from "@/components/SiteHeader";
import { AgeRatingBadge } from "@/components/AgeRatingBadge";
import { BRAND, ACCENT_COLOR as ACCENT, AMBIENT_BG } from "@/lib/brand";
import { useLang } from "@/lib/i18n";
import { computePromoDiscount, isPromoExpired } from "@/lib/promo-utils";
import { extractYoutubeId } from "@/lib/youtube";
import { sanitizeSynopsisHtml } from "@/lib/sanitize-html";

const CITIES = [
  "JABODETABEK",
  "SURABAYA",
  "BANDUNG",
  "MEDAN",
  "SEMARANG",
  "YOGYAKARTA",
  "BALI",
  "MAKASSAR",
];

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

function getLocalDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function hasShowtimeStarted(showDate, startTime) {
  if (!showDate || !startTime) return false;
  const datePart = String(showDate).slice(0, 10);
  const timePart = String(startTime).slice(0, 5);
  const dt = new Date(`${datePart}T${timePart}:00+07:00`);
  if (isNaN(dt.getTime())) return false;
  return Date.now() >= dt.getTime();
}

export default function MovieDetailPage() {
  return (
    <Suspense
      fallback={
        <div style={AMBIENT_BG} className="min-h-screen flex items-center justify-center text-slate-600 text-xs">
          Memuat detail film & jadwal bioskop...
        </div>
      }
    >
      <MovieDetailContent />
    </Suspense>
  );
}

function MovieDetailContent() {
  const params = useParams();
  const router = useRouter();
  const movieIdParam = params?.id;
  const { lang, t, localePath } = useLang();
  const isId = lang === "id";

  const [currentUser, setCurrentUser] = useState(null);
  const [movie, setMovie] = useState(null);
  const [cinemas, setCinemas] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState("jadwal"); // "jadwal" | "detail"
  const [selectedCity, setSelectedCity] = useState("JABODETABEK");
  const [branchSearch, setBranchSearch] = useState("");
  const [selectedDate, setSelectedDate] = useState(() => getLocalDateStr());
  const [expandedCinemaIds, setExpandedCinemaIds] = useState({});

  // Ticket Quantity Modal (Step 2)
  const [qtyModalSchedule, setQtyModalSchedule] = useState(null);
  const [ticketQty, setTicketQty] = useState(1);

  // Seat Map & Real-Time Locking (Step 3)
  const [activeSeatSchedule, setActiveSeatSchedule] = useState(null);
  const [seatGrid, setSeatGrid] = useState([]);
  const [bookedSeatIds, setBookedSeatIds] = useState([]);
  const [lockedByOthersIds, setLockedByOthersIds] = useState([]);
  const [selectedSeats, setSelectedSeats] = useState([]); // array of seat objects
  const [seatLockError, setSeatLockError] = useState("");
  const [isLockingSeat, setIsLockingSeat] = useState(false);
  const [isBookingSubmitting, setIsBookingSubmitting] = useState(false);
  const [issuedBooking, setIssuedBooking] = useState(null);
  const [lockSecondsLeft, setLockSecondsLeft] = useState(600);
  const [seatTimeoutNotice, setSeatTimeoutNotice] = useState("");
  const lockDeadlineRef = useRef(0);
  const [trailerOpen, setTrailerOpen] = useState(false);

  // Promo, Payment Method & Service Fee state
  const [promos, setPromos] = useState([]);
  const [appliedPromoId, setAppliedPromoId] = useState("");
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [selectedPaymentId, setSelectedPaymentId] = useState("");
  const [serviceFeePerTicket, setServiceFeePerTicket] = useState(0);
  const [promoModalOpen, setPromoModalOpen] = useState(false);

  const sessionIdRef = useRef("");
  if (!sessionIdRef.current && typeof window !== "undefined") {
    let existing = sessionStorage.getItem("cinepolos_seat_session");
    if (!existing) {
      existing = `cp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem("cinepolos_seat_session", existing);
    }
    sessionIdRef.current = existing;
  }

  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedCity = localStorage.getItem("cinepolos_city");
    if (savedCity) setSelectedCity(savedCity.toUpperCase());
    const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
    if (raw) {
      try {
        setCurrentUser(JSON.parse(raw));
      } catch {
        // Ignore
      }
    }
    fetch("/api/promos")
      .then((r) => r.json())
      .then((res) => {
        if (res.success) setPromos(res.promos || []);
      })
      .catch(() => {});

    fetch("/api/payment-methods")
      .then((r) => r.json())
      .then((res) => {
        const list = res.paymentMethods || res.methods || [];
        if (res.success && Array.isArray(list) && list.length > 0) {
          setPaymentMethods(list);
          setSelectedPaymentId(String(list[0].id));
        }
      })
      .catch(() => {});

    fetch("/api/pricing")
      .then((r) => r.json())
      .then((res) => {
        if (res.success && typeof res.serviceFeePerTicket === "number") {
          setServiceFeePerTicket(res.serviceFeePerTicket);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!movieIdParam) return;
    let active = true;
    setLoading(true);
    fetch(`/api/movies/${movieIdParam}`)
      .then((r) => r.json())
      .then((res) => {
        if (!active) return;
        if (res.success) {
          setMovie(res.movie);
          setCinemas(res.cinemas || []);
          setSchedules(res.schedules || []);

          // Auto-expand first cinema
          if (res.cinemas?.length > 0) {
            setExpandedCinemaIds({ [res.cinemas[0].id]: true });
          }

          // If Advance sale, default to first available schedule date or release_date
          const isAdv =
            res.movie?.status === "ADVANCE" || res.movie?.status === "ADVANCE_TICKET";
          if (isAdv) {
            const firstSchedDate = res.schedules?.[0]?.show_date;
            if (firstSchedDate) setSelectedDate(firstSchedDate);
            else if (res.movie?.release_date_str) setSelectedDate(res.movie.release_date_str);
          } else {
            setSelectedDate(getLocalDateStr());
          }
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [movieIdParam]);

  const isAdvanceMovie =
    movie?.status === "ADVANCE" || movie?.status === "ADVANCE_TICKET";

  const todayStr = useMemo(() => getLocalDateStr(), []);

  // Build 7-day selector
  const dateOptions = useMemo(() => {
    const base = new Date(`${todayStr}T00:00:00`);
    const list = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const dateStr = getLocalDateStr(d);
      const hasAdvSchedule = schedules.some((s) => s.show_date === dateStr);
      const isReleaseDay = movie?.release_date_str === dateStr;
      // Normal movies: ONLY today is bookable. Advance movies: bookable on scheduled/release dates.
      const isSelectable = isAdvanceMovie
        ? hasAdvSchedule || isReleaseDay || dateStr === todayStr
        : dateStr === todayStr;

      list.push({
        dateStr,
        dayName: i === 0 ? (isId ? "Hari Ini" : "Today") : d.toLocaleDateString(isId ? "id-ID" : "en-US", { weekday: "short" }),
        dayNum: String(d.getDate()).padStart(2, "0"),
        isSelectable,
      });
    }

    // If advance movie has a schedule beyond 7 days, append it
    if (isAdvanceMovie) {
      schedules.forEach((s) => {
        if (s.show_date && !list.some((x) => x.dateStr === s.show_date)) {
          const d = new Date(`${s.show_date}T00:00:00`);
          list.push({
            dateStr: s.show_date,
            dayName: d.toLocaleDateString(isId ? "id-ID" : "en-US", { month: "short" }),
            dayNum: String(d.getDate()).padStart(2, "0"),
            isSelectable: true,
          });
        }
      });
    }
    return list;
  }, [todayStr, isAdvanceMovie, schedules, movie?.release_date_str, isId]);

  const cities = useMemo(() => {
    const set = new Set(
      cinemas.map((c) => (c.city || "").trim().toUpperCase()).filter(Boolean)
    );
    return Array.from(set);
  }, [cinemas]);

  const filteredCinemas = useMemo(() => {
    return cinemas.filter((c) => {
      if (selectedCity && (c.city || "").toUpperCase() !== selectedCity.toUpperCase()) return false;
      if (branchSearch.trim() && !c.name.toLowerCase().includes(branchSearch.trim().toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [cinemas, selectedCity, branchSearch]);

  useEffect(() => {
    if (filteredCinemas.length > 0) {
      setExpandedCinemaIds((prev) => {
        const hasOpenInCity = filteredCinemas.some((c) => prev[c.id]);
        if (hasOpenInCity) return prev;
        return { ...prev, [filteredCinemas[0].id]: true };
      });
    }
  }, [filteredCinemas]);

  // Schedules for selectedDate grouped by cinemaId -> studioName
  const schedulesByCinema = useMemo(() => {
    const map = {};
    schedules
      .filter((s) => s.show_date === selectedDate)
      .forEach((s) => {
        if (!map[s.cinema_id]) map[s.cinema_id] = {};
        const groupKey = `${s.studio_name}__${s.studio_type}__${s.base_price}`;
        if (!map[s.cinema_id][groupKey]) {
          map[s.cinema_id][groupKey] = {
            studioName: s.studio_name,
            studioType: s.studio_type,
            basePrice: Number(s.base_price),
            items: [],
          };
        }
        map[s.cinema_id][groupKey].items.push(s);
      });
    return map;
  }, [schedules, selectedDate]);

  // Real-time seat fetching & 2-second polling when activeSeatSchedule is open
  const fetchSeatStatus = async (scheduleId) => {
    try {
      const res = await fetch(
        `/api/schedules/${scheduleId}/seats?sessionId=${encodeURIComponent(sessionIdRef.current)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (data.success) {
        setSeatGrid(data.seats || []);
        setBookedSeatIds(data.bookedSeatIds || []);
        setLockedByOthersIds(data.lockedByOthersIds || []);
      }
    } catch {
      // Ignore transient error
    }
  };

  useEffect(() => {
    if (!activeSeatSchedule) return;
    fetchSeatStatus(activeSeatSchedule.id);
    const timer = setInterval(() => {
      fetchSeatStatus(activeSeatSchedule.id);
    }, 2000);

    const handleUnload = () => {
      if (navigator.sendBeacon) {
        navigator.sendBeacon(
          `/api/schedules/${activeSeatSchedule.id}/seats/lock`,
          new Blob(
            [
              JSON.stringify({
                sessionId: sessionIdRef.current,
                action: "UNLOCK_ALL",
              }),
            ],
            { type: "application/json" }
          )
        );
      }
    };
    window.addEventListener("beforeunload", handleUnload);

    return () => {
      clearInterval(timer);
      window.removeEventListener("beforeunload", handleUnload);
    };
  }, [activeSeatSchedule]);

  // 10-minute anti-locking countdown timer during seat selection
  useEffect(() => {
    if (!activeSeatSchedule || issuedBooking) return;
    if (!lockDeadlineRef.current) {
      lockDeadlineRef.current = Date.now() + 600 * 1000;
    }

    const handleExpire = () => {
      const schedId = activeSeatSchedule.id;
      lockDeadlineRef.current = 0;
      releaseAllMyLocks(schedId);
      setSelectedSeats([]);
      setSeatLockError("");
      setAppliedPromoId("");
      setPromoModalOpen(false);
      setActiveSeatSchedule(null);
      setSeatTimeoutNotice(
        isId
          ? "Waktu pemilihan kursi (10 menit) telah habis. Silakan pilih jadwal kembali."
          : "Seat selection time (10 minutes) has expired. Please choose a showtime again."
      );
      setLockSecondsLeft(0);
    };

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((lockDeadlineRef.current - Date.now()) / 1000));
      setLockSecondsLeft(remaining);
      if (remaining <= 0) {
        handleExpire();
        return true;
      }
      return false;
    };

    if (tick()) return;
    const countdown = setInterval(() => {
      if (tick()) clearInterval(countdown);
    }, 1000);
    return () => clearInterval(countdown);
  }, [activeSeatSchedule, issuedBooking, isId]);

  const handleClickShowtime = (sched) => {
    if (!currentUser) {
      router.push("/login");
      return;
    }
    setSeatTimeoutNotice("");
    setTicketQty(1);
    setQtyModalSchedule(sched);
  };

  const handleProceedToSeats = () => {
    if (!currentUser) {
      router.push("/login");
      return;
    }
    setSelectedSeats([]);
    setSeatLockError("");
    setSeatTimeoutNotice("");
    setIssuedBooking(null);
    lockDeadlineRef.current = Date.now() + 600 * 1000;
    setLockSecondsLeft(600);
    setActiveSeatSchedule(qtyModalSchedule);
    setQtyModalSchedule(null);
  };

  const releaseAllMyLocks = async (scheduleId) => {
    if (!scheduleId) return;
    try {
      await fetch(`/api/schedules/${scheduleId}/seats/lock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: sessionIdRef.current,
          action: "UNLOCK_ALL",
        }),
      });
    } catch {
      // Ignore
    }
  };

  // Compute grid rows & cols from studio's real seats in DB
  const studioLayout = useMemo(() => {
    if (!seatGrid || seatGrid.length === 0) return { rows: [], maxCol: 8 };
    const rowSet = new Set();
    let maxCol = 8;
    seatGrid.forEach((s) => {
      rowSet.add(s.row_label);
      if (Number(s.seat_number) > maxCol) maxCol = Number(s.seat_number);
    });
    const rows = Array.from(rowSet).sort();
    const hasVipSeat = seatGrid.some(
      (s) => String(s.seat_tier || "").toUpperCase() === "VIP"
    );
    const hasSweetboxSeat = seatGrid.some((s) =>
      ["SWEETBOX", "COUPLE"].includes(String(s.seat_tier || "").toUpperCase())
    );
    return { rows, maxCol, hasVipSeat, hasSweetboxSeat };
  }, [seatGrid]);

  const handleSeatClick = async (targetSeats) => {
    if (!activeSeatSchedule || isLockingSeat) return;
    setSeatLockError("");

    const targetIds = targetSeats.map((s) => Number(s.id));
    const isAlreadySelected = targetIds.every((id) =>
      selectedSeats.some((sel) => Number(sel.id) === id)
    );

    if (isAlreadySelected) {
      setIsLockingSeat(true);
      try {
        await fetch(`/api/schedules/${activeSeatSchedule.id}/seats/lock`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            seatIds: targetIds,
            sessionId: sessionIdRef.current,
            action: "UNLOCK",
          }),
        });
        setSelectedSeats((prev) => prev.filter((s) => !targetIds.includes(Number(s.id))));
      } finally {
        setIsLockingSeat(false);
      }
      return;
    }

    if (selectedSeats.length + targetSeats.length > ticketQty) {
      setSeatLockError(
        `Maksimal ${ticketQty} kursi sesuai jumlah tiket yang dipilih. Hapus kursi lain terlebih dahulu.`
      );
      return;
    }

    setIsLockingSeat(true);
    try {
      const res = await fetch(`/api/schedules/${activeSeatSchedule.id}/seats/lock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seatIds: targetIds,
          sessionId: sessionIdRef.current,
          userId: currentUser?.id || null,
          action: "LOCK",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setSeatLockError(data.error || "Kursi sedang dipilih oleh penonton lain.");
        fetchSeatStatus(activeSeatSchedule.id);
      } else {
        setSelectedSeats((prev) => [...prev, ...targetSeats]);
      }
    } catch {
      setSeatLockError("Koneksi terputus saat mengunci kursi.");
    } finally {
      setIsLockingSeat(false);
    }
  };

  const handleClearSelection = async () => {
    if (!activeSeatSchedule) return;
    await releaseAllMyLocks(activeSeatSchedule.id);
    setSelectedSeats([]);
    setSeatLockError("");
  };

  const getSeatUnitPrice = (seat) => {
    const base = Number(activeSeatSchedule?.base_price || 45000);
    const tier = String(seat?.seat_tier || "STANDARD").toUpperCase();
    if (tier === "VIP") {
      return Math.max(0, base + Number(activeSeatSchedule?.vip_surcharge ?? 15000));
    }
    if (tier === "SWEETBOX" || tier === "COUPLE") {
      return Math.max(0, base + Math.round(Number(activeSeatSchedule?.sweetbox_surcharge ?? 20000) / 2));
    }
    return Math.max(0, base);
  };

  const totalSeatPrice = useMemo(() => {
    return selectedSeats.reduce((sum, s) => sum + getSeatUnitPrice(s), 0);
  }, [selectedSeats, activeSeatSchedule]);

  const availableCities = useMemo(() => {
    const list = Array.from(
      new Set(cinemas.map((c) => String(c.city || "").trim().toUpperCase()).filter(Boolean))
    );
    return list.length > 0 ? list : [selectedCity || "JABODETABEK"];
  }, [cinemas, selectedCity]);

  const selectedPayment = useMemo(
    () => paymentMethods.find((m) => String(m.id) === String(selectedPaymentId)) || paymentMethods[0] || null,
    [paymentMethods, selectedPaymentId]
  );

  const getPromoEligibility = (p) => {
    if (!p || p.is_active === false) {
      return { eligible: false, reason: isId ? "Tidak aktif" : "Inactive" };
    }
    if (isPromoExpired(p.valid_until)) {
      return { eligible: false, reason: isId ? "Promo kedaluwarsa" : "Promo expired" };
    }
    if (selectedSeats.length === 0) {
      return { eligible: false, reason: isId ? "Pilih kursi dahulu" : "Select seats first" };
    }
    if (selectedSeats.length < Number(p.min_tickets || 0)) {
      return {
        eligible: false,
        reason: isId ? `Min. ${p.min_tickets} tiket` : `Min. ${p.min_tickets} tickets`,
      };
    }
    if (totalSeatPrice < Number(p.min_spend || 0)) {
      return { eligible: false, reason: `Min. ${formatRupiah(p.min_spend)}` };
    }

    let targetMovies = [];
    try {
      targetMovies = Array.isArray(p.target_movie_ids)
        ? p.target_movie_ids.map(Number)
        : JSON.parse(p.target_movie_ids || "[]").map(Number);
    } catch {
      targetMovies = [];
    }
    if (p.target_movie_id) targetMovies.push(Number(p.target_movie_id));
    if (movie && targetMovies.length > 0 && !targetMovies.includes(Number(movie.id))) {
      return {
        eligible: false,
        reason: isId ? "Tidak berlaku untuk film ini" : "Not valid for this movie",
      };
    }

    let targetPms = [];
    try {
      targetPms = Array.isArray(p.target_payment_methods)
        ? p.target_payment_methods.map((x) => String(x).toLowerCase())
        : JSON.parse(p.target_payment_methods || "[]").map((x) => String(x).toLowerCase());
    } catch {
      targetPms = [];
    }
    if (
      targetPms.length > 0 &&
      (!selectedPayment || !targetPms.includes(String(selectedPayment.name || "").toLowerCase()))
    ) {
      return {
        eligible: false,
        reason: isId
          ? `Khusus ${targetPms.join(", ").toUpperCase()}`
          : `${targetPms.join(", ").toUpperCase()} only`,
      };
    }

    return { eligible: true, reason: "" };
  };

  const eligiblePromos = useMemo(() => {
    return promos.filter((p) => getPromoEligibility(p).eligible);
  }, [promos, movie, selectedSeats.length, totalSeatPrice, selectedPayment, isId]);

  const appliedPromo = useMemo(
    () => eligiblePromos.find((p) => String(p.id) === String(appliedPromoId)) || null,
    [eligiblePromos, appliedPromoId]
  );

  const promoDiscount = useMemo(() => {
    if (!appliedPromo || selectedSeats.length === 0) return 0;
    return computePromoDiscount({
      promo: appliedPromo,
      ticketSubtotal: totalSeatPrice,
      seatUnitPrices: selectedSeats.map((s) => getSeatUnitPrice(s)),
    });
  }, [appliedPromo, selectedSeats, totalSeatPrice, activeSeatSchedule]);

  const serviceFeeTotal = selectedSeats.length * serviceFeePerTicket;
  const selectedPaymentFee = Number(selectedPayment?.fee || 0);
  const finalPayableTotal = Math.max(
    0,
    totalSeatPrice - promoDiscount + serviceFeeTotal + selectedPaymentFee
  );

  const handleConfirmBooking = async () => {
    if (!activeSeatSchedule || isBookingSubmitting) return;
    if (selectedSeats.length !== ticketQty) {
      setSeatLockError(`Silakan pilih tepat ${ticketQty} kursi sesuai jumlah tiket yang dipilih.`);
      return;
    }
    setIsBookingSubmitting(true);
    setSeatLockError("");
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movieTitle: movie?.title,
          scheduleId: activeSeatSchedule.id,
          expectedSeatCount: ticketQty,
          seatIds: selectedSeats.map((s) => Number(s.id)),
          sessionId: sessionIdRef.current,
          seats: selectedSeats.map((s) => `${s.row_label}${s.seat_number}`),
          totalPrice: finalPayableTotal,
          paymentMethodId: selectedPayment?.id || null,
          paymentMethodCode: selectedPayment?.code || null,
          paymentMethod: selectedPayment?.name || "QRIS",
          promoId: appliedPromo?.id || null,
          promoTitle: appliedPromo?.title || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setSeatLockError(data.error || (isId ? "Gagal memproses pemesanan." : "Failed to process booking."));
        fetchSeatStatus(activeSeatSchedule.id);
      } else if (data.booking?.status === "PENDING" && data.booking?.booking_code) {
        router.push(localePath(`/pembayaran/${encodeURIComponent(data.booking.booking_code)}`));
      } else {
        router.push(localePath("/pesanan"));
      }
    } catch {
      setSeatLockError("Koneksi terputus. Silakan coba lagi.");
    } finally {
      setIsBookingSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={AMBIENT_BG} className="min-h-screen flex items-center justify-center text-slate-600 text-xs">
        {isId ? "Memuat detail film & jadwal bioskop..." : "Loading movie details & showtimes..."}
      </div>
    );
  }

  if (!movie) {
    return (
      <div style={AMBIENT_BG} className="min-h-screen flex flex-col items-center justify-center gap-3 text-slate-700 text-sm">
        <p>{isId ? "Film tidak ditemukan." : "Movie not found."}</p>
        <Link href={localePath("/")} className="px-4 py-2 rounded-full bg-[#18181B] text-white text-xs font-semibold">
          {isId ? "Kembali ke Beranda" : "Back to Home"}
        </Link>
      </div>
    );
  }

  const hours = Math.floor((movie.duration_minutes || 120) / 60);
  const mins = (movie.duration_minutes || 120) % 60;
  const formattedSelectedDate = new Date(`${selectedDate}T00:00:00`).toLocaleDateString(isId ? "id-ID" : "en-US", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  // STEP 3: FULL SEAT SELECTION VIEW
  if (activeSeatSchedule) {
    return (
      <div style={AMBIENT_BG} className="min-h-screen text-slate-800 flex flex-col">
        <header className="w-full px-6 py-4 bg-white/80 backdrop-blur-xs border-b border-slate-200/60">
          <div className="mx-auto max-w-6xl flex items-center justify-between">
            <Link href="/" className="text-xl font-bold tracking-tight">
              <span style={{ color: "var(--brand-primary)" }}>{BRAND.brandPrefix}</span>
              <span style={{ color: "var(--brand-accent)" }}>{BRAND.brandAccent}</span>
            </Link>
            {!issuedBooking && (
              <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full tabular-nums">
                {isId ? "Batas Waktu Pilih Kursi" : "Seat Hold Time Limit"}: {String(Math.floor(lockSecondsLeft / 60)).padStart(2, "0")}:
                {String(lockSecondsLeft % 60).padStart(2, "0")}
              </span>
            )}
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6">
          <div className="flex flex-wrap items-center gap-3 mb-5">
            <button
              type="button"
              onClick={async () => {
                lockDeadlineRef.current = 0;
                await releaseAllMyLocks(activeSeatSchedule.id);
                setActiveSeatSchedule(null);
                setSelectedSeats([]);
                setIssuedBooking(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-800 transition shadow-2xs"
            >
              <span>←</span>
              <span>{isId ? "Kembali ke Jadwal" : "Back to Showtimes"}</span>
            </button>
            <h1 className="text-base sm:text-lg font-extrabold text-slate-900">
              {t.selectSeats}
            </h1>
          </div>

          {issuedBooking ? (
            <div className="max-w-md mx-auto rounded-2xl bg-white border border-slate-200 p-6 shadow-xl text-center space-y-4">
              <div className="mx-auto w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-lg">
                ✓
              </div>
              <h2 className="text-lg font-bold text-slate-900">Tiket Berhasil Diterbitkan!</h2>
              <div className="rounded-xl border border-slate-200 bg-[#FAF9F5] p-4 text-left text-xs space-y-2">
                <div className="flex justify-between border-b border-dashed border-slate-300 pb-2">
                  <span className="font-bold text-slate-900">{movie.title}</span>
                  <span className="px-2 py-0.5 rounded bg-[var(--brand-primary-dark)] text-white text-[10px] font-bold">
                    LUNAS
                  </span>
                </div>
                <p className="text-slate-600">
                  Kode Booking: <strong className="text-slate-900">{issuedBooking.code}</strong>
                </p>
                <p className="text-slate-600">
                  Cabang & Studio:{" "}
                  <strong className="text-slate-900">
                    {activeSeatSchedule.cinema_name} • {activeSeatSchedule.studio_name}
                  </strong>
                </p>
                <p className="text-slate-600">
                  Waktu:{" "}
                  <strong className="text-slate-900">
                    {formattedSelectedDate}, {String(activeSeatSchedule.start_time).slice(0, 5)} WIB
                  </strong>
                </p>
                <p className="text-slate-600">
                  Kursi: <strong className="text-amber-700">{issuedBooking.seats}</strong>
                </p>
                <p className="text-slate-600">
                  Total Bayar: <strong className="text-slate-900">{formatRupiah(issuedBooking.total)}</strong>
                </p>
              </div>
              <Link
                href="/"
                className="inline-block w-full rounded-full bg-[#18181B] text-white py-2.5 text-xs font-bold hover:bg-[#27272A]"
              >
                Kembali ke Beranda
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Studio Seat Map */}
              <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 shadow-xs overflow-x-auto">
                {/* Legend */}
                <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-600 pb-4 border-b border-slate-100">
                  <span className="inline-flex items-center gap-1.5">
                    <CinemaSeatVisual variant="STANDARD" size="xs" /> {isId ? "Tersedia" : "Available"}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CinemaSeatVisual variant="SELECTED" size="xs" /> {isId ? "Dipilih" : "Selected"}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CinemaSeatVisual variant="LOCKED" size="xs" /> {isId ? "Ditahan" : "Held"}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CinemaSeatVisual variant="OCCUPIED" size="xs" /> {isId ? "Terisi" : "Occupied"}
                  </span>
                  {studioLayout.hasVipSeat && (
                    <span className="inline-flex items-center gap-1.5">
                      <CinemaSeatVisual variant="VIP" size="xs" /> VIP
                    </span>
                  )}
                  {studioLayout.hasSweetboxSeat && (
                    <span className="inline-flex items-center gap-1.5">
                      <CinemaSeatVisual variant="SWEETBOX" size="xs" /> Sweetbox
                    </span>
                  )}
                </div>

                {/* Area Layar */}
                <div className="mx-auto max-w-md text-center my-5">
                  <div className="h-2.5 rounded-b-xl bg-gradient-to-r from-slate-200 via-slate-300 to-slate-200" />
                  <span className="text-[10px] font-bold tracking-[0.25em] text-slate-400 uppercase block mt-1">
                    {isId ? `Area Layar ${BRAND.brandName}` : `${BRAND.brandName} Screen Area`}
                  </span>
                </div>

                {seatLockError && (
                  <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-semibold text-rose-700 text-center">
                    {seatLockError}
                  </div>
                )}

                {/* Exact Studio Layout from DB */}
                <div className="min-w-[480px] flex flex-col items-center space-y-2 py-2">
                  {studioLayout.rows.map((rowLabel) => (
                    <div key={rowLabel} className="flex items-center gap-2">
                      <span className="w-5 text-center font-bold text-[11px] text-slate-400">
                        {rowLabel}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {(() => {
                          const cells = [];
                          for (let colNum = 1; colNum <= studioLayout.maxCol; colNum++) {
                            const seat = seatGrid.find(
                              (s) => s.row_label === rowLabel && Number(s.seat_number) === colNum
                            );
                            const nextSeat =
                              colNum < studioLayout.maxCol
                                ? seatGrid.find(
                                    (s) => s.row_label === rowLabel && Number(s.seat_number) === colNum + 1
                                  )
                                : null;

                            if (!seat) {
                              cells.push(<span key={`aisle-${colNum}`} className="w-9 h-9 inline-block" />);
                              continue;
                            }

                            const isSweetboxPair =
                              seat.seat_tier === "SWEETBOX" && nextSeat?.seat_tier === "SWEETBOX";

                            if (isSweetboxPair) {
                              const pairIds = [Number(seat.id), Number(nextSeat.id)];
                              const isBooked = pairIds.some((id) => bookedSeatIds.includes(id));
                              const isLocked = pairIds.some((id) => lockedByOthersIds.includes(id));
                              const isSelected = pairIds.every((id) =>
                                selectedSeats.some((sel) => Number(sel.id) === id)
                              );
                              const variant = isBooked
                                ? "OCCUPIED"
                                : isLocked
                                ? "LOCKED"
                                : isSelected
                                ? "SELECTED"
                                : "SWEETBOX";

                              cells.push(
                                <button
                                  key={`sb-${colNum}`}
                                  type="button"
                                  disabled={isBooked || isLocked || isLockingSeat}
                                  onClick={() => handleSeatClick([seat, nextSeat])}
                                  className={`group transition focus:outline-none ${
                                    isBooked || isLocked ? "cursor-not-allowed opacity-90" : "active:scale-95"
                                  }`}
                                  title={`${rowLabel}${colNum}-${colNum + 1} • SWEETBOX (${formatRupiah(
                                    Number(activeSeatSchedule.base_price) * 2 +
                                      Number(activeSeatSchedule.sweetbox_surcharge ?? 20000)
                                  )})`}
                                >
                                  <CinemaSeatVisual
                                    variant={variant}
                                    tier="SWEETBOX"
                                    label={`${rowLabel}${colNum}-${colNum + 1}`}
                                    size="md"
                                    span={2}
                                  />
                                </button>
                              );
                              colNum++;
                            } else {
                              const sId = Number(seat.id);
                              const isBooked = bookedSeatIds.includes(sId);
                              const isLocked = lockedByOthersIds.includes(sId);
                              const isSelected = selectedSeats.some((sel) => Number(sel.id) === sId);
                              const variant = isBooked
                                ? "OCCUPIED"
                                : isLocked
                                ? "LOCKED"
                                : isSelected
                                ? "SELECTED"
                                : seat.seat_tier || "STANDARD";

                              cells.push(
                                <button
                                  key={`s-${colNum}`}
                                  type="button"
                                  disabled={isBooked || isLocked || isLockingSeat}
                                  onClick={() => handleSeatClick([seat])}
                                  className={`group transition focus:outline-none ${
                                    isBooked || isLocked ? "cursor-not-allowed opacity-90" : "active:scale-90"
                                  }`}
                                  title={`${rowLabel}${colNum} • ${seat.seat_tier} (${formatRupiah(
                                    getSeatUnitPrice(seat)
                                  )})`}
                                >
                                  <CinemaSeatVisual
                                    variant={variant}
                                    tier={seat.seat_tier}
                                    label={`${rowLabel}${colNum}`}
                                    size="md"
                                  />
                                </button>
                              );
                            }
                          }
                          return cells;
                        })()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Summary & Confirm */}
              <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs space-y-4">
                <div className="flex gap-3">
                  <img
                    src={movie.poster_src || "/poster-hunger-games.jpg"}
                    alt={movie.title}
                    className="w-16 h-24 rounded-lg object-cover border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <h3 className="font-bold text-sm text-slate-900 leading-snug">{movie.title}</h3>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {activeSeatSchedule.cinema_name}, {activeSeatSchedule.studio_name}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{formattedSelectedDate}</p>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-100 px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-800">
                  <span>{isId ? "Jam Tayang" : "Showtime"}</span>
                  <span>{String(activeSeatSchedule.start_time).slice(0, 5)} WIB</span>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>
                      {selectedSeats.length} / {ticketQty} {isId ? "kursi terpilih" : "seats selected"}
                    </span>
                    <span className="font-bold text-slate-900">
                      {selectedSeats.length > 0
                        ? selectedSeats.map((s) => `${s.row_label}${s.seat_number}`).join(", ")
                        : "-"}
                    </span>
                  </div>

                  {selectedSeats.length > 0 && (
                    <>
                      <div className="flex justify-between text-slate-600">
                        <span>{isId ? "Subtotal Tiket" : "Ticket Subtotal"}</span>
                        <span className="font-semibold text-slate-800">{formatRupiah(totalSeatPrice)}</span>
                      </div>
                      {serviceFeeTotal > 0 && (
                        <div className="flex justify-between text-slate-600">
                          <span>{isId ? "Biaya Layanan" : "Service Fee"} ({selectedSeats.length}×)</span>
                          <span className="font-semibold text-slate-800">{formatRupiah(serviceFeeTotal)}</span>
                        </div>
                      )}
                      {promoDiscount > 0 && (
                        <div className="flex justify-between text-emerald-700 font-semibold">
                          <span>{isId ? "Diskon Promo" : "Promo Discount"}</span>
                          <span>-{formatRupiah(promoDiscount)}</span>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Apply Promo */}
                <div className="space-y-1.5 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-700">{isId ? "Apply Promo" : "Apply Promo"}</span>
                    {appliedPromo && (
                      <button
                        type="button"
                        onClick={() => setAppliedPromoId("")}
                        className="text-[10px] font-bold text-rose-600 hover:underline"
                      >
                        {isId ? "Lepas Promo" : "Remove Promo"}
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPromoModalOpen(true)}
                    className={`w-full rounded-xl border px-3 py-2.5 text-left flex items-center justify-between gap-2 transition ${
                      appliedPromo
                        ? "border-emerald-400 bg-emerald-50 text-emerald-900"
                        : "border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700"
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="block text-xs font-bold truncate">
                        {appliedPromo ? appliedPromo.title : isId ? "Pilih Promo Tersedia" : "Choose Available Promo"}
                      </span>
                      <span className="block text-[10px] text-slate-500">
                        {appliedPromo
                          ? appliedPromo.discount_label || (isId ? "Promo diterapkan" : "Promo applied")
                          : `${eligiblePromos.length} ${isId ? "promo memenuhi syarat" : "eligible promos"}`}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-[var(--brand-primary)] shrink-0">
                      {appliedPromo ? (isId ? "Ganti" : "Change") : isId ? "Lihat →" : "Browse →"}
                    </span>
                  </button>
                </div>

                {/* Metode Pembayaran */}
                <div className="space-y-1.5 pt-2 border-t border-slate-100">
                  <span className="block text-[11px] font-bold text-slate-700">
                    {t.paymentMethod}
                  </span>
                  {paymentMethods.length > 0 ? (
                    <div className="grid grid-cols-2 gap-1.5">
                      {paymentMethods.map((pm) => {
                        const active = String(pm.id) === String(selectedPayment?.id);
                        return (
                          <button
                            key={pm.id}
                            type="button"
                            onClick={() => setSelectedPaymentId(String(pm.id))}
                            className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold text-left truncate transition ${
                              active
                                ? "border-[var(--brand-primary)] bg-emerald-50 text-[var(--brand-primary-dark)]"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            {pm.name}
                            {Number(pm.fee || 0) > 0
                              ? ` (+Rp${Number(pm.fee).toLocaleString("id-ID")})`
                              : ""}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">QRIS (Default)</p>
                  )}
                </div>

                {selectedPaymentFee > 0 && (
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>{isId ? "Biaya Pembayaran" : "Payment Fee"}</span>
                    <span>{formatRupiah(selectedPaymentFee)}</span>
                  </div>
                )}

                <div className="flex justify-between text-slate-900 font-bold text-sm pt-2 border-t border-slate-100">
                  <span>{isId ? "Total Bayar" : "Total Payment"}</span>
                  <span>{formatRupiah(finalPayableTotal)}</span>
                </div>

                {selectedSeats.length !== ticketQty && (
                  <p className="text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-center">
                    {isId
                      ? `Pilih tepat ${ticketQty} kursi (${selectedSeats.length}/${ticketQty} terpilih) untuk lanjut bayar.`
                      : `Select exactly ${ticketQty} seat(s) (${selectedSeats.length}/${ticketQty} selected) to proceed.`}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleClearSelection}
                    disabled={selectedSeats.length === 0 || isBookingSubmitting}
                    className="rounded-full border border-slate-300 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition"
                  >
                    {isId ? "Hapus pilihan" : "Clear selection"}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmBooking}
                    disabled={selectedSeats.length !== ticketQty || isBookingSubmitting}
                    className="rounded-full bg-[var(--brand-primary-dark)] hover:bg-[var(--brand-primary-darker)] py-2.5 text-xs font-bold text-white disabled:opacity-40 transition"
                  >
                    {isBookingSubmitting
                      ? isId
                        ? "Memproses..."
                        : "Processing..."
                      : isId
                      ? "Lanjut Bayar"
                      : "Proceed to Pay"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* PROMO PICKER MODAL */}
        {promoModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-lg max-h-[85vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {isId ? `Pilih Promo ${BRAND.brandName}` : `Choose ${BRAND.brandName} Promo`}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {isId
                      ? "Klik gambar promo yang aktif untuk langsung menggunakannya."
                      : "Click an active promo banner to apply it right away."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPromoModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  ✕
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {promos.filter((p) => p.is_active !== false).length === 0 ? (
                  <p className="text-center text-xs text-slate-500 py-8">
                    {isId ? "Belum ada promo aktif saat ini." : "No active promos available right now."}
                  </p>
                ) : (
                  promos
                    .filter((p) => p.is_active !== false)
                    .map((p) => {
                      const { eligible, reason } = getPromoEligibility(p);
                      const isSelected = appliedPromo && String(appliedPromo.id) === String(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={!eligible}
                          onClick={() => {
                            if (!eligible) return;
                            setAppliedPromoId(String(p.id));
                            setPromoModalOpen(false);
                          }}
                          className={`w-full text-left rounded-2xl border overflow-hidden transition ${
                            !eligible
                              ? "border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed"
                              : isSelected
                              ? "border-[var(--brand-primary)] ring-2 ring-[var(--brand-primary)]/25 bg-emerald-50/40"
                              : "border-slate-200 bg-white hover:border-[var(--brand-primary)] hover:shadow-md cursor-pointer"
                          }`}
                        >
                          <div className="relative aspect-[21/9] w-full bg-slate-100 overflow-hidden">
                            {p.image_url ? (
                              <img
                                src={p.image_url}
                                alt={p.title}
                                className={`h-full w-full object-cover transition ${
                                  eligible ? "" : "grayscale"
                                }`}
                              />
                            ) : (
                              <div
                                className={`h-full w-full flex flex-col justify-end p-4 text-white ${
                                  eligible
                                    ? "bg-gradient-to-br from-[var(--brand-primary)] to-slate-900"
                                    : "bg-slate-400 grayscale"
                                }`}
                              >
                                <span className="text-[11px] font-bold uppercase text-amber-300">
                                  {p.discount_label || "Promo"}
                                </span>
                                <span className="text-sm font-extrabold">{p.title}</span>
                              </div>
                            )}
                            {!eligible && (
                              <div className="absolute inset-0 bg-slate-900/35 flex items-center justify-center p-2">
                                <span className="px-3 py-1 rounded-full bg-slate-900/85 text-white text-[11px] font-bold">
                                  {reason}
                                </span>
                              </div>
                            )}
                            {isSelected && eligible && (
                              <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-[var(--brand-primary)] text-white text-[10px] font-bold shadow">
                                {isId ? "Terpilih" : "Selected"}
                              </span>
                            )}
                          </div>
                          <div className="p-3 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate">{p.title}</p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {p.subtitle || p.discount_label || "-"}
                              </p>
                            </div>
                            {eligible && (
                              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-[var(--brand-primary-dark)] text-[10px] font-bold shrink-0">
                                {p.discount_label || (isId ? "Pakai" : "Apply")}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // STEP 1: MOVIE DETAIL + BRANCH + SCHEDULE
  return (
    <div style={AMBIENT_BG} className="min-h-screen text-slate-800 flex flex-col">
      <SiteHeader
        selectedCity={selectedCity}
        cities={availableCities}
        onCityChange={(c) => setSelectedCity(c)}
      />

      <main className="flex-1 mx-auto w-full max-w-4xl px-4 py-6 space-y-6">
        {seatTimeoutNotice && (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-amber-50 border border-amber-300 px-4 py-3 text-xs font-semibold text-amber-900">
            <span>{seatTimeoutNotice}</span>
            <button
              type="button"
              onClick={() => setSeatTimeoutNotice("")}
              className="px-2 py-0.5 rounded-lg hover:bg-amber-100 text-amber-800 font-bold"
              aria-label="Tutup"
            >
              ✕
            </button>
          </div>
        )}

        {/* Breadcrumb */}
        <div className="text-[11px] text-slate-500">
          <Link href={localePath("/")} className="hover:underline">
            {t.breadcrumbHome}
          </Link>{" "}
          / {t.moviesLabel} / <strong className="text-slate-800">{movie.title}</strong>
        </div>

        <h1 className="text-xl font-bold text-slate-900">{isId ? "Detail film" : "Movie details"}</h1>

        {/* Movie Header Card */}
        <div className="flex flex-col sm:flex-row gap-5 items-start">
          <img
            src={movie.poster_src || "/poster-hunger-games.jpg"}
            alt={movie.title}
            className="w-28 h-40 rounded-xl object-cover shadow-md border border-slate-200 shrink-0"
          />
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[var(--brand-primary-dark)] block">
              {isAdvanceMovie
                ? `${t.comingSoon} • ${isId ? "Rilis" : "Release"} ${movie.release_date_str || (isId ? "Segera" : "Soon")}`
                : isId
                ? "Sedang Tayang Hari Ini"
                : "Now Playing Today"}
            </span>
            <h2 className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight uppercase">
              {movie.title}
            </h2>
            <p className="text-xs text-slate-600">{movie.genre}</p>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTrailerOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 hover:text-[var(--brand-primary-dark)]"
              >
                <span className="w-7 h-7 rounded-full bg-slate-200 flex items-center justify-center text-[10px]">
                  ▶
                </span>
                <span>{t.watchTrailer}</span>
              </button>
              <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700">
                {hours}h {mins}m
              </span>
              <AgeRatingBadge rating={movie.age_rating} size="sm" />
              <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700">
                2D
              </span>
            </div>
          </div>
        </div>

        {/* Tabs: Jadwal | Detail */}
        <div className="border-b border-slate-200 flex gap-6 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab("jadwal")}
            className={`pb-2.5 border-b-2 transition ${
              activeTab === "jadwal"
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-400 hover:text-slate-700"
            }`}
          >
            {isId ? "Jadwal" : "Showtimes"}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("detail")}
            className={`pb-2.5 border-b-2 transition ${
              activeTab === "detail"
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-400 hover:text-slate-700"
            }`}
          >
            {isId ? "Detail" : "Details"}
          </button>
        </div>

        {activeTab === "detail" ? (
          <div className="rounded-2xl bg-white border border-slate-200/80 p-5 text-xs text-slate-600 space-y-2">
            <h3 className="font-bold text-sm text-slate-900">{isId ? "Sinopsis" : "Synopsis"}</h3>
            {movie.synopsis ? (
              <div
                className="leading-relaxed space-y-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-amber-400 [&_blockquote]:pl-3 [&_blockquote]:italic [&_strong]:text-slate-900"
                dangerouslySetInnerHTML={{ __html: sanitizeSynopsisHtml(movie.synopsis) }}
              />
            ) : (
              <p className="leading-relaxed">
                {isId
                  ? `Saksikan penayangan resmi film ini di jaringan bioskop ${BRAND.brandName} terdekat.`
                  : `Watch this official release at your nearest ${BRAND.brandName} cinema.`}
              </p>
            )}
          </div>
        ) : isAdvanceMovie ? (
          <div className="rounded-2xl bg-white border border-amber-200 p-6 text-center space-y-2">
            <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
              {t.comingSoon}
            </span>
            <p className="text-xs text-slate-600">
              {isId
                ? `Film ini akan segera tayang di bioskop ${BRAND.brandName}. Pemesanan tiket belum dibuka.`
                : `This movie is coming soon to ${BRAND.brandName}. Ticket sales are not open yet.`}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Date Strip */}
            <div className="flex flex-wrap items-center gap-2">
              {dateOptions.map((opt) => {
                const active = selectedDate === opt.dateStr;
                return (
                  <button
                    key={opt.dateStr}
                    type="button"
                    disabled={!opt.isSelectable}
                    onClick={() => setSelectedDate(opt.dateStr)}
                    title={
                      opt.isSelectable
                        ? opt.dateStr
                        : "Film reguler hanya dapat dipesan untuk hari ini"
                    }
                    className={`w-14 py-2 rounded-xl text-center transition ${
                      active
                        ? "bg-[var(--brand-primary-dark)] text-white shadow-xs"
                        : opt.isSelectable
                        ? "bg-white border border-slate-200 text-slate-800 hover:border-[var(--brand-primary-dark)]"
                        : "bg-slate-100/70 text-slate-300 cursor-not-allowed"
                    }`}
                  >
                    <span className="block text-[10px] font-medium">{opt.dayName}</span>
                    <span className="block text-sm font-bold">{opt.dayNum}</span>
                  </button>
                );
              })}
            </div>

            {!currentUser && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                <span>
                  {isId
                    ? "Anda harus login terlebih dahulu sebelum memilih jadwal dan kursi."
                    : "Please log in first before selecting a showtime and seats."}
                </span>
                <Link href={localePath("/login")} className="font-bold underline">
                  {isId ? "Login Sekarang" : "Log in Now"}
                </Link>
              </div>
            )}

            {/* Search Branch */}
            <div className="flex items-center justify-between gap-3">
              <span className="px-3.5 py-1.5 rounded-full bg-slate-900 text-white text-xs font-bold">
                {BRAND.brandName}
              </span>
              <input
                type="text"
                value={branchSearch}
                onChange={(e) => setBranchSearch(e.target.value)}
                placeholder={isId ? "Cari cabang bioskop..." : "Search cinema branch..."}
                className="w-full max-w-xs rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs focus:outline-none focus:border-[var(--brand-primary-dark)]"
              />
            </div>

            {/* Branch Accordions */}
            <div className="space-y-3">
              {filteredCinemas.length === 0 ? (
                <div className="rounded-2xl bg-white border border-slate-200/80 p-6 text-center text-xs text-slate-500">
                  {isId ? `Belum ada cabang bioskop ${BRAND.brandName} di kota` : `No ${BRAND.brandName} branches available in`}{" "}
                  <strong>{selectedCity}</strong>.
                </div>
              ) : (
                filteredCinemas.map((cinema) => {
                const isOpen = Boolean(expandedCinemaIds[cinema.id]);
                const studioGroups = Object.values(schedulesByCinema[cinema.id] || {});
                return (
                  <div
                    key={cinema.id}
                    className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCinemaIds((prev) => ({ ...prev, [cinema.id]: !prev[cinema.id] }))
                      }
                      className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-slate-50/70 transition"
                    >
                      <div>
                        <span className="text-sm font-bold text-slate-900 uppercase block">
                          {cinema.name}
                        </span>
                        <span className="text-[11px] text-slate-400">{cinema.city}</span>
                      </div>
                      <span className="text-slate-400 text-xs">{isOpen ? "▲" : "▼"}</span>
                    </button>

                    {isOpen && (
                      <div className="px-5 pb-5 pt-2 border-t border-slate-100 space-y-4">
                        {studioGroups.length > 0 ? (
                          studioGroups.map((grp) => (
                            <div key={`${grp.studioName}-${grp.basePrice}`} className="space-y-2.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-bold text-slate-800">
                                  {grp.studioName} ({grp.studioType})
                                </span>
                                <span className="font-bold text-slate-900">
                                  {formatRupiah(grp.basePrice)}
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-2.5">
                                {grp.items.map((st) => {
                                  const started = hasShowtimeStarted(st.show_date || selectedDate, st.start_time);
                                  const isStaffUser = ["ADMIN", "PETUGAS_OUTLET", "PETUGAS_BIOSKOP", "OFFICER"].includes(
                                    currentUser?.role
                                  );
                                  const isDisabled = started && !isStaffUser;
                                  return (
                                    <button
                                      key={st.id}
                                      type="button"
                                      disabled={isDisabled}
                                      onClick={() => !isDisabled && handleClickShowtime(st)}
                                      className={`min-w-[96px] py-2 px-4 rounded-xl font-bold text-xs shadow-2xs transition flex flex-col items-center justify-center ${
                                        isDisabled
                                          ? "bg-slate-200 text-slate-400 border border-slate-300/70 cursor-not-allowed"
                                          : started && isStaffUser
                                          ? "bg-amber-600 hover:bg-amber-700 text-white active:scale-95"
                                          : "bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white active:scale-95"
                                      }`}
                                    >
                                      <span>{String(st.start_time).slice(0, 5)}</span>
                                      {started && isStaffUser && (
                                        <span className="text-[9px] font-semibold mt-0.5 text-amber-100">
                                          Berlangsung (Kasir)
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))
                        ) : (
                          <p className="text-xs text-slate-400 py-2">
                            {isId
                              ? `Belum ada jadwal tayang di cabang ini untuk tanggal ${selectedDate}.`
                              : `No showtimes at this branch for ${selectedDate}.`}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
              )}
            </div>
          </div>
        )}
      </main>

      {/* STEP 2: HOW MANY SEATS NEEDED MODAL */}
      {qtyModalSchedule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">{t.seatsNeeded}</h3>
              <button
                type="button"
                onClick={() => setQtyModalSchedule(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <div className="flex items-start gap-3">
              <div className="text-xs font-black shrink-0 pt-0.5">
                <span style={{ color: "var(--brand-primary)" }}>{BRAND.brandPrefix}</span>
                <span style={{ color: "var(--brand-accent)" }}>{BRAND.brandAccent}</span>
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 uppercase">{movie.title}</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">{formattedSelectedDate}</p>
                <p className="text-[11px] text-slate-500">
                  {qtyModalSchedule.cinema_name} • {qtyModalSchedule.studio_name}
                </p>
              </div>
            </div>

            <ul className="text-[11px] text-amber-800 space-y-1 list-disc pl-4">
              <li>
                {isId
                  ? "Tiket yang sudah dibeli tidak dapat di-refund atau ditukar."
                  : "Purchased tickets cannot be refunded or exchanged."}
              </li>
              <li>
                {isId
                  ? "Kursi akan dikunci otomatis untuk Anda selama 10 menit saat dipilih."
                  : "Selected seats are automatically held for you for 10 minutes."}
              </li>
            </ul>

            <div className="rounded-xl bg-slate-100 px-3.5 py-2.5 text-xs font-bold text-slate-800">
              {String(qtyModalSchedule.start_time).slice(0, 5)} WIB
            </div>

            <div className="flex items-center justify-center gap-6 py-2">
              <button
                type="button"
                onClick={() => setTicketQty((q) => Math.max(1, q - 1))}
                className="w-9 h-9 rounded-full border border-slate-300 flex items-center justify-center text-base font-bold text-slate-700 hover:bg-slate-50"
              >
                −
              </button>
              <span className="text-lg font-bold text-slate-900 w-6 text-center tabular-nums">
                {ticketQty}
              </span>
              <button
                type="button"
                onClick={() => setTicketQty((q) => Math.min(8, q + 1))}
                className="w-9 h-9 rounded-full border border-slate-300 flex items-center justify-center text-base font-bold text-slate-700 hover:bg-slate-50"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={handleProceedToSeats}
              className="w-full rounded-full bg-[#18181B] hover:bg-[#27272A] py-2.5 text-xs font-bold text-white transition"
            >
              {t.continueBtn}
            </button>
          </div>
        </div>
      )}

      {/* Trailer Modal */}
      {trailerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-black overflow-hidden border border-slate-800">
            <div className="flex items-center justify-between px-4 py-2.5 text-white text-xs">
              <span className="font-bold">Trailer — {movie.title}</span>
              <button type="button" onClick={() => setTrailerOpen(false)} className="px-2 py-1">
                ✕
              </button>
            </div>
            <div className="aspect-video w-full">
              <iframe
                className="w-full h-full"
                src={`https://www.youtube.com/embed/${extractYoutubeId(movie.trailer_id) || "xRj_aW03kKk"}?autoplay=1&rel=0`}
                title={`Trailer ${movie.title}`}
                allow="autoplay; encrypted-media"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
