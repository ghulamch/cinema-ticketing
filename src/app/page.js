"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CinemaSeatVisual } from "@/components/CinemaSeat";
import { slugifyTitle } from "@/lib/slug";

// Real movies dataset matching m.21cineplex.com screenshot reference
const NOW_PLAYING = [
  {
    id: "film-1",
    rank: 1,
    title: "The Hunger Games",
    subtitle: "The Ballad of Songbirds & Snakes",
    uppercaseTitle: "THE HUNGER GAMES: THE BALLAD OF SONGBIRDS & SNAKES",
    posterSrc: "/poster-hunger-games.jpg",
    genre: "Aksi, Petualangan, Fiksi Ilmiah",
    duration: "157 Menit",
    durationFormatted: "2h 37m",
    ageRating: "13+",
    director: "Francis Lawrence",
    cast: "Tom Blyth, Rachel Zegler, Peter Dinklage",
    synopsis:
      "Perjalanan masa muda Coriolanus Snow sebelum menjadi Presiden tiran Panem. Bertindak sebagai mentor bagi Lucy Gray Baird dari Distrik 12 dalam ajang Hunger Games ke-10 yang penuh intrik berdarah.",
    trailerId: "RzTia1A5c0o",
    badgeFormat: "Macro POLOS Laser",
    showtimes: [
      { id: "st-1", time: "12:15", studio: "Studio Polos", price: 45000 },
      { id: "st-2", time: "15:20", studio: "Macro POLOS", price: 85000 },
      { id: "st-3", time: "18:25", studio: "Cinépolos VIPolos", price: 125000 },
      { id: "st-4", time: "21:30", studio: "Studio Polos", price: 45000 },
    ],
  },
  {
    id: "film-2",
    rank: 2,
    title: "Hamka",
    subtitle: "Awal Mula Vol. 1",
    uppercaseTitle: "HAMKA: AWAL MULA VOL. 1",
    posterSrc: "/poster-hamka.jpg",
    genre: "Drama, Biografi Sejarah",
    duration: "110 Menit",
    durationFormatted: "1h 50m",
    ageRating: "SU",
    director: "Fajar Bustomi",
    cast: "Vino G. Bastian, Laudya Cynthia Bella, Donny Damara",
    synopsis:
      "Kisah keteguhan moral dan perjuangan diplomasi Buya Hamka pasca proklamasi kemerdekaan Republik Indonesia, menyatukan umat dan bangsa di tengah agresi militer penjajah.",
    trailerId: "Jb2d2L9c_9I",
    badgeFormat: "Cinépolos VIPolos",
    showtimes: [
      { id: "st-5", time: "11:45", studio: "Studio Polos", price: 40000 },
      { id: "st-6", time: "14:05", studio: "Studio Polos", price: 40000 },
      { id: "st-7", time: "16:25", studio: "Cinépolos VIPolos", price: 100000 },
      { id: "st-8", time: "18:45", studio: "Studio Polos", price: 40000 },
    ],
  },
  {
    id: "film-3",
    rank: 3,
    title: "Ramayana",
    subtitle: "The Legend of Prince Rama",
    uppercaseTitle: "RAMAYANA: THE LEGEND OF PRINCE RAMA",
    posterSrc: "/poster-ramayana.jpg",
    genre: "Animasi Epik, Aksi",
    duration: "135 Menit",
    durationFormatted: "2h 15m",
    ageRating: "SU",
    director: "Yugo Sako, Ram Mohan",
    cast: "Arun Govil, Namrata Sawhney, Amrish Puri",
    synopsis:
      "Restorasi mahakarya animasi klasik kualitas 4K. Petualangan suci Pangeran Rama bersama Laksmana dan pasukan kera Hanuman menyeberangi samudra untuk menyelamatkan Dewi Sita.",
    trailerId: "xRj_aW03kKk",
    badgeFormat: "Macro POLOS Atmos",
    showtimes: [
      { id: "st-9", time: "12:00", studio: "Studio Polos", price: 40000 },
      { id: "st-10", time: "14:45", studio: "Studio Polos", price: 40000 },
      { id: "st-11", time: "17:30", studio: "Studio Polos", price: 40000 },
      { id: "st-12", time: "20:15", studio: "Studio Polos", price: 40000 },
    ],
  },
  {
    id: "film-4",
    rank: 4,
    title: "People Pleaser",
    subtitle: "Sebuah Film Komedi Romantis",
    uppercaseTitle: "PEOPLE PLEASER",
    posterSrc: "/poster-people-pleaser.jpg",
    genre: "Komedi, Drama Romantis",
    duration: "105 Menit",
    durationFormatted: "1h 45m",
    ageRating: "13+",
    director: "Teddy Soeriaatmadja",
    cast: "Laura Basuki, Jerome Kurnia, Reza Rahadian",
    synopsis:
      "Perjalanan seorang wanita yang selalu mengorbankan kenyamanan dirinya demi membahagiakan orang lain, sampai sebuah insiden kencan buta mengubah seluruh jalan hidupnya.",
    trailerId: "Z5h4a89wL1g",
    badgeFormat: "Cinépolos",
    showtimes: [
      { id: "st-13", time: "13:00", studio: "Studio Polos", price: 40000 },
      { id: "st-14", time: "15:15", studio: "Studio Polos", price: 40000 },
      { id: "st-15", time: "17:30", studio: "Studio Polos", price: 40000 },
      { id: "st-16", time: "19:45", studio: "Studio Polos", price: 40000 },
    ],
  },
];

// Advance Ticket Sales (Pre-sale movies) - Exactly matching m.21cineplex.com & user reference
const ADVANCE_SALES = [
  {
    id: "adv-1",
    title: "Sumpah Darah",
    uppercaseTitle: "SUMPAH DARAH",
    posterSrc: "/poster-sumpah-darah.jpg",
    genre: "Horor Mencekam",
    duration: "1h 42m",
    ageRating: "D17+",
    ratingColor: "bg-[#DC2626] text-white", // Authentic red box per reference
    date: "Tayang 28 Nov",
    trailerId: "xRj_aW03kKk",
  },
  {
    id: "adv-2",
    title: "13 Bom di Jakarta",
    uppercaseTitle: "13 BOM DI JAKARTA",
    posterSrc: "/poster-13-bom.jpg",
    genre: "Aksi Spionase",
    duration: "2h 23m",
    ageRating: "13+",
    ratingColor: "bg-amber-100 text-amber-900 border border-amber-300",
    date: "Tayang 28 Des",
    trailerId: "Z1oQhCqU5R0",
  },
  {
    id: "adv-3",
    title: "Desember Terakhir",
    uppercaseTitle: "DESEMBER TERAKHIR",
    posterSrc: "/poster-desember-terakhir.jpg",
    genre: "Romansa Hangat",
    duration: "1h 38m",
    ageRating: "SU",
    ratingColor: "bg-emerald-100 text-emerald-800",
    date: "Tayang 21 Des",
    trailerId: "RzTia1A5c0o",
  },
  {
    id: "adv-4",
    title: "Siksa Kubur",
    uppercaseTitle: "SIKSA KUBUR",
    posterSrc: "/poster-siksa-kubur.jpg",
    genre: "Horor Religi",
    duration: "1h 55m",
    ageRating: "D17+",
    ratingColor: "bg-[#DC2626] text-white",
    date: "Tayang Lebaran",
    trailerId: "Jb2d2L9c_9I",
  },
  {
    id: "adv-5",
    title: "Pulang Kampung",
    uppercaseTitle: "PULANG KAMPUNG",
    posterSrc: "/poster-pulang-kampung.jpg",
    genre: "Drama Keluarga",
    duration: "1h 48m",
    ageRating: "SU",
    ratingColor: "bg-emerald-100 text-emerald-800",
    date: "Tayang Liburan",
    trailerId: "Z5h4a89wL1g",
  },
  {
    id: "adv-6",
    title: "Orang Sebelah",
    uppercaseTitle: "ORANG SEBELAH",
    posterSrc: "/poster-orang-sebelah.jpg",
    genre: "Horor Thriller",
    duration: "1h 35m",
    ageRating: "D17+",
    ratingColor: "bg-[#DC2626] text-white",
    date: "Tayang Segera",
    trailerId: "xRj_aW03kKk",
  },
];

// Indonesian cities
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

// c.snack Cinépolos Concessions
const MFOOD_ITEMS = [
  { id: "mf-1", name: "Popcorn Caramel Polos (Medium)", price: 38000, category: "Popcorn" },
  { id: "mf-2", name: "Popcorn Seaweed Polos (Large)", price: 55000, category: "Popcorn" },
  { id: "mf-3", name: "Cinépolos Iced Coffee", price: 28000, category: "Minuman Dingin" },
  { id: "mf-4", name: "Sosis Jumbo Polos (2 pcs)", price: 42000, category: "Camilan Hangat" },
];

const SEAT_ROWS = ["A", "B", "C", "D", "E", "F", "G", "H"];
const SEAT_COLS_LEFT = [1, 2, 3, 4, 5];
const SEAT_COLS_RIGHT = [6, 7, 8, 9, 10];
const OCCUPIED_SEATS = new Set(["C4", "C5", "D5", "D6", "E4", "E5", "E6", "E7", "F5", "F6"]);

export default function CinepolosPortal() {
  const router = useRouter();
  const carouselRef = useRef(null);
  const carouselScrollTimerRef = useRef(null);
  const [activeCarouselIdx, setActiveCarouselIdx] = useState(0);
  // Navigation & Location state
  const [availableCities, setAvailableCities] = useState(["JABODETABEK"]);
  const [selectedCity, setSelectedCity] = useState("JABODETABEK");
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Customer Auth State
  const [currentUser, setCurrentUser] = useState(null);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [myOrdersModalOpen, setMyOrdersModalOpen] = useState(false);
  const [myOrders, setMyOrders] = useState([]);
  const [myOrdersLoading, setMyOrdersLoading] = useState(false);

  // Movies list dynamically fetched from PostgreSQL
  const [nowPlayingMovies, setNowPlayingMovies] = useState([]);
  const [advanceMovies, setAdvanceMovies] = useState([]);
  const [moviesLoading, setMoviesLoading] = useState(true);

  // Booking & Selection state
  const [activeMovie, setActiveMovie] = useState(NOW_PLAYING[0]);
  const [activeShowtime, setActiveShowtime] = useState(NOW_PLAYING[0].showtimes[0]);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [mfoodCart, setMfoodCart] = useState({});

  // Modals state
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [ticketIssued, setTicketIssued] = useState(false);
  const [bookingCode, setBookingCode] = useState("CP-829104");
  const [isBookingSubmitting, setIsBookingSubmitting] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [comingSoonModal, setComingSoonModal] = useState({
    isOpen: false,
    serviceTitle: "",
    serviceSubtitle: "",
    noticeText: "",
    helpText: "",
    iconType: "food",
  });
  const [trailerMovie, setTrailerMovie] = useState(null);
  const [isScrolled, setIsScrolled] = useState(false);

  // Price Calculation
  const seatPrice = activeShowtime?.price || 45000;
  const seatsSubtotal = selectedSeats.length * seatPrice;

  const mfoodSubtotal = useMemo(() => {
    return Object.entries(mfoodCart).reduce((sum, [id, qty]) => {
      const item = MFOOD_ITEMS.find((f) => f.id === id);
      return sum + (item ? item.price * qty : 0);
    }, 0);
  }, [mfoodCart]);

  const serviceFee = selectedSeats.length > 0 ? 3000 : 0;
  const grandTotal = seatsSubtotal + mfoodSubtotal + serviceFee;

  // Search filter
  const displayedMovies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return nowPlayingMovies;
    return nowPlayingMovies.filter(
      (m) =>
        (m.title || "").toLowerCase().includes(q) ||
        (m.genre || "").toLowerCase().includes(q) ||
        (m.director || "").toLowerCase().includes(q)
    );
  }, [searchQuery, nowPlayingMovies]);

  // Fetch real movies dynamically from PostgreSQL (and auto-refresh on window focus)
  useEffect(() => {
    const loadMovies = () => {
      fetch("/api/movies", { cache: "no-store" })
        .then((r) => r.json())
        .then((res) => {
          if (res.success && res.data) {
            setNowPlayingMovies(res.data.nowPlaying || []);
            setAdvanceMovies(res.data.advanceSales || []);
            if (Array.isArray(res.data.cities) && res.data.cities.length > 0) {
              setAvailableCities(res.data.cities);
              setSelectedCity((prev) => {
                if (res.data.cities.includes(prev)) return prev;
                const fallback = res.data.cities[0];
                if (typeof window !== "undefined") {
                  localStorage.setItem("cinepolos_city", fallback);
                }
                return fallback;
              });
            }
          }
        })
        .catch(() => {})
        .finally(() => setMoviesLoading(false));
    };

    loadMovies();
    window.addEventListener("focus", loadMovies);
    return () => window.removeEventListener("focus", loadMovies);
  }, []);

  // Infinite loop array (3x copies when > 1 movie)
  const carouselMovies = useMemo(() => {
    if (displayedMovies.length <= 1) return displayedMovies;
    return [...displayedMovies, ...displayedMovies, ...displayedMovies];
  }, [displayedMovies]);

  // Position carousel at middle copy on load so user can swipe left/right infinitely
  useEffect(() => {
    const el = carouselRef.current;
    if (!el || displayedMovies.length <= 1) {
      setActiveCarouselIdx(0);
      return;
    }
    const baseLen = displayedMovies.length;
    setActiveCarouselIdx(baseLen);
    requestAnimationFrame(() => {
      const targetChild = el.children[baseLen];
      if (targetChild) {
        const centerOffset = targetChild.offsetLeft - (el.clientWidth - targetChild.clientWidth) / 2;
        el.scrollTo({ left: Math.max(0, centerOffset), behavior: "instant" });
      }
    });
  }, [displayedMovies.length]);

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el || carouselMovies.length === 0) return;
    const center = el.scrollLeft + el.clientWidth / 2;
    let closestIdx = 0;
    let minDist = Infinity;
    for (let i = 0; i < el.children.length; i++) {
      const child = el.children[i];
      const childCenter = child.offsetLeft + child.clientWidth / 2;
      const dist = Math.abs(childCenter - center);
      if (dist < minDist) {
        minDist = dist;
        closestIdx = i;
      }
    }
    setActiveCarouselIdx(closestIdx);

    if (displayedMovies.length <= 1) return;
    if (carouselScrollTimerRef.current) clearTimeout(carouselScrollTimerRef.current);
    carouselScrollTimerRef.current = setTimeout(() => {
      const baseLen = displayedMovies.length;
      if (closestIdx < baseLen || closestIdx >= baseLen * 2) {
        const normalizedIdx = baseLen + (closestIdx % baseLen);
        const targetChild = el.children[normalizedIdx];
        if (targetChild) {
          const centerOffset = targetChild.offsetLeft - (el.clientWidth - targetChild.clientWidth) / 2;
          el.scrollTo({ left: Math.max(0, centerOffset), behavior: "instant" });
          setActiveCarouselIdx(normalizedIdx);
        }
      }
    }, 140);
  };

  // Seat toggle (blocked if not logged in)
  const toggleSeat = (code) => {
    if (!currentUser) return;
    if (OCCUPIED_SEATS.has(code)) return;
    setSelectedSeats((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  // Hydrate logged-in customer and selected city from localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedCity = localStorage.getItem("cinepolos_city");
    if (savedCity && CITIES.includes(savedCity)) {
      setSelectedCity(savedCity);
    }
    const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        setCurrentUser(parsed);
        if (parsed.fullName) setCustomerName(parsed.fullName);
        if (parsed.phoneNumber) setCustomerPhone(parsed.phoneNumber);
      } catch {
        // Ignore invalid JSON
      }
    }
  }, []);

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("cinepolos_user");
      localStorage.removeItem("mtixx_user");
    }
    setCurrentUser(null);
    setSelectedSeats([]);
    setCustomerName("");
    setCustomerPhone("");
    setProfileDropdownOpen(false);
    setProfileModalOpen(false);
    setMyOrdersModalOpen(false);
  };

  const openMyOrders = () => {
    if (!currentUser) {
      router.push("/login");
      return;
    }
    setProfileDropdownOpen(false);
    router.push("/pesanan");
  };

  // m.food quantity
  const updateFoodQty = (id, delta) => {
    setMfoodCart((prev) => {
      const cur = prev[id] || 0;
      const next = Math.max(0, cur + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  };

  // Open movie detail page using title slug (city synced via localStorage)
  const openBooking = (movie) => {
    const slug = movie?.slug || slugifyTitle(movie?.title);
    if (!slug) return;
    if (typeof window !== "undefined") {
      localStorage.setItem("cinepolos_city", selectedCity);
    }
    router.push(`/film/${encodeURIComponent(slug)}`);
  };

  // Submit booking to PostgreSQL database
  const handleConfirmBooking = async () => {
    setIsBookingSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movieTitle: activeMovie?.title || "Film Cinépolos",
          movieId: activeMovie?.id || "",
          studio: activeShowtime?.studio || "Studio Polos",
          showtime: activeShowtime?.time || "12:00",
          seats: selectedSeats,
          totalPrice: grandTotal,
          customerName,
          customerPhone,
        }),
      });
      const data = await res.json();
      if (data.success && data.booking?.booking_code) {
        setBookingCode(data.booking.booking_code);
      }
    } catch {
      // Offline fallback
    } finally {
      setIsBookingSubmitting(false);
      setTicketIssued(true);
    }
  };

  // Open trailer modal
  const openTrailer = (movie) => {
    setTrailerMovie(movie);
  };

  // Escape listener
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        setBookingModalOpen(false);
        setPromoModalOpen(false);
        setLoginModalOpen(false);
        setCityDropdownOpen(false);
        setTrailerMovie(null);
        setComingSoonModal((prev) => ({ ...prev, isOpen: false }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Scroll listener for seamless navbar at top
  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 15);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const formatRupiah = (val) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className="relative min-h-screen bg-[#F8FAFC] text-slate-800">
      {/* 1. Header Bar: Fixed at top, seamless transparent at top, solid white with blur & shadow on scroll */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 w-full transition-all duration-300 ${
          isScrolled
            ? "bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-[0_4px_25px_rgba(0,0,0,0.06)] py-2.5"
            : "bg-transparent border-b border-transparent py-3 sm:py-3.5"
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6">
          {/* Left: Cinépolos Logo + Location Pill (full-width space-between on mobile) */}
          <div className="flex w-full sm:w-auto items-center justify-between sm:justify-start gap-3">
            <a href="#" className="flex items-baseline gap-1" aria-label="Cinépolos Beranda">
              <span className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Ciné<span className="text-amber-600" style={{ color: "#D97706" }}>polos</span>
              </span>
            </a>

            {/* City Selector Pill: JABODETABEK */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setCityDropdownOpen(!cityDropdownOpen)}
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  isScrolled
                    ? "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200"
                    : "border-slate-300/70 bg-white/80 backdrop-blur-xs text-slate-800 hover:bg-white shadow-2xs"
                }`}
                aria-expanded={cityDropdownOpen}
              >
                <svg className="h-3 w-3 text-slate-500" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z"
                    clipRule="evenodd"
                  />
                </svg>
                <span>{selectedCity}</span>
                <span className="text-[9px] text-slate-400">▼</span>
              </button>

              {cityDropdownOpen && (
                <div className="absolute right-0 sm:left-0 sm:right-auto top-full mt-1.5 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg z-50">
                  {availableCities.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setSelectedCity(c);
                        if (typeof window !== "undefined") {
                          localStorage.setItem("cinepolos_city", c);
                        }
                        setCityDropdownOpen(false);
                      }}
                      className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold ${
                        selectedCity === c ? "bg-amber-50 text-amber-900 font-bold" : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Desktop only (mobile uses Bottom Nav) */}
          <div className="hidden sm:flex items-center gap-3 sm:gap-4">
            {currentUser && (
              <button
                type="button"
                onClick={openMyOrders}
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900"
              >
                <svg className="h-4 w-4 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.9">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5l-2-1-2 1-2-1-2 1-2-1-2 1V5a2 2 0 012-2h10a2 2 0 012 2v16z" />
                </svg>
                <span>Pesanan Saya</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setPromoModalOpen(true)}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              <svg className="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              <span>Promo</span>
            </button>

            {currentUser ? (
              <div className="relative pl-1 border-l border-slate-200">
                <button
                  type="button"
                  onClick={() => setProfileDropdownOpen((prev) => !prev)}
                  className="flex items-center justify-center w-8 h-8 rounded-full border border-slate-300 bg-white text-slate-700 hover:border-slate-500 transition"
                  aria-label="Menu Profil"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.9">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                  </svg>
                </button>

                {profileDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden z-50">
                    <div className="px-4 py-3 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-slate-500 text-white font-bold text-xs flex items-center justify-center shrink-0">
                          {(currentUser.fullName || "CP")
                            .split(" ")
                            .slice(0, 2)
                            .map((w) => w[0])
                            .join("")
                            .toUpperCase()}
                        </div>
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {currentUser.fullName || currentUser.phoneNumber}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileDropdownOpen(false);
                          setProfileModalOpen(true);
                        }}
                        className="text-slate-500 hover:text-slate-800 p-1 rounded-lg hover:bg-slate-200/60 transition shrink-0"
                        title="Profil Saya"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        setProfileModalOpen(true);
                      }}
                      className="w-full px-4 py-2.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 border-b border-slate-100 transition"
                    >
                      <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                      </svg>
                      <span>Profil Saya</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full px-4 py-2.5 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 transition"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
                      </svg>
                      <span>Log out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-xs font-semibold text-slate-700 hover:text-slate-900 px-2 py-1"
                >
                  Login
                </Link>

                <Link
                  href="/register"
                  className="rounded-full bg-[#D97706] px-4 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#B45309] transition active:scale-95"
                >
                  Buat akun
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 pb-16">
        {/* 2. Hero Section: EXACT MATCH WITH CINEMA SEATS BACKGROUND & SQUIRCLE ICONS */}
        <section className="relative overflow-hidden pt-20 sm:pt-24 pb-10 px-4">
          {/* Cinema Seats Photograph Background strictly contained within Hero */}
          <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none">
            <div
              className="absolute inset-0 bg-cover bg-center opacity-65"
              style={{ backgroundImage: "url('/cinema-seats-bg.jpg')" }}
            />
            {/* Soft vertical fade from transparent to light page background at the bottom */}
            <div className="absolute inset-0 bg-gradient-to-b from-white/20 via-white/45 to-[#F8FAFC]" />
            {/* Gentle horizontal edge vignette */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#F8FAFC]/55 via-transparent to-[#F8FAFC]/55" />
          </div>

          {/* Hero Content on top: Tagline, Search Input & 4 Squircle Icons */}
          <div className="relative z-10 mx-auto max-w-3xl text-center">
            {/* Tagline Plesetan Cinépolos */}
            <h1 className="text-2xl sm:text-3xl md:text-[32px] font-extrabold tracking-tight text-[#1F2937]">
              Nonton Polos, Sensasi Seru
            </h1>

            {/* Exact Pill Search Input: "Cari film atau bioskop" */}
            <div className="mx-auto mt-4 max-w-[480px]">
              <label htmlFor="search-input-exact" className="sr-only">
                Cari film atau bioskop
              </label>
              <div className="relative">
                <input
                  id="search-input-exact"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari film atau bioskop"
                  className="w-full rounded-full border border-slate-300/80 bg-[#E9ECEF]/90 px-4 py-2.5 pl-10 text-xs sm:text-[13px] text-slate-800 shadow-xs placeholder-slate-500 focus:border-[#D97706] focus:bg-white focus:outline-none transition"
                />
                <svg
                  className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3.5 top-2.5 text-xs text-slate-400 hover:text-slate-700"
                    aria-label="Hapus kata kunci"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>

            {/* 4 SQUIRCLE ICONS: RETRO MARIGOLD & OBSIDIAN PALETTE */}
            <div className="mx-auto mt-6 flex items-center justify-center gap-5 sm:gap-8">
              {/* 1. Bioskop (Squircle with warm amber border & golden screen) */}
              <button
                type="button"
                onClick={() => {
                  const elem = document.getElementById("lagi-tayang");
                  if (elem) elem.scrollIntoView({ behavior: "smooth" });
                }}
                className="group flex flex-col items-center gap-1.5 focus:outline-none"
              >
                <div className="flex h-13 w-13 sm:h-15 sm:w-15 items-center justify-center rounded-[20px] border-[1.8px] border-[#D97706] bg-white shadow-[0_2px_8px_rgba(217,119,6,0.12)] group-hover:scale-105 group-hover:shadow-[0_4px_14px_rgba(217,119,6,0.24)] transition-all">
                  <i className="fi fi-rr-screen text-2xl sm:text-[28px] text-[#D97706] leading-none" aria-hidden="true" />
                </div>
                <span className="text-[11px] sm:text-xs font-semibold text-slate-800 group-hover:text-amber-800 transition">
                  Bioskop
                </span>
              </button>

              {/* 2. Film (Squircle with warm amber border & retro obsidian clapperboard) */}
              <button
                type="button"
                onClick={() => {
                  const elem = document.getElementById("lagi-tayang");
                  if (elem) elem.scrollIntoView({ behavior: "smooth" });
                }}
                className="group flex flex-col items-center gap-1.5 focus:outline-none"
              >
                <div className="flex h-13 w-13 sm:h-15 sm:w-15 items-center justify-center rounded-[20px] border-[1.8px] border-[#D97706] bg-white shadow-[0_2px_8px_rgba(217,119,6,0.12)] group-hover:scale-105 group-hover:shadow-[0_4px_14px_rgba(217,119,6,0.24)] transition-all">
                  <i className="fi fi-rr-clapperboard-play text-2xl sm:text-[28px] text-[#D97706] leading-none" aria-hidden="true" />
                </div>
                <span className="text-[11px] sm:text-xs font-semibold text-slate-800 group-hover:text-amber-800 transition">
                  Film
                </span>
              </button>

              {/* 3. c.snack (Plesetan F&B Cinépolos) */}
              <button
                type="button"
                onClick={() =>
                  setComingSoonModal({
                    isOpen: true,
                    serviceTitle: "c.snack",
                    serviceSubtitle: "Pemesanan F&B Cinépolos",
                    noticeText:
                      "Fitur pemesanan popcorn, camilan, dan minuman via aplikasi sedang dalam tahap integrasi sistem. Pembelian saat ini tetap dilayani langsung di kasir konsesi Cinépolos.",
                    helpText: "Kasir konsesi Cinépolos melayani pembelian langsung selama jam operasional tayang.",
                    iconType: "food",
                  })
                }
                className="group flex flex-col items-center gap-1.5 focus:outline-none"
              >
                <div className="flex h-13 w-13 sm:h-15 sm:w-15 items-center justify-center rounded-[20px] border-[1.8px] border-[#D97706] bg-white shadow-[0_2px_8px_rgba(217,119,6,0.12)] group-hover:scale-105 group-hover:shadow-[0_4px_14px_rgba(217,119,6,0.24)] transition-all">
                  <i className="fi fi-rr-popcorn text-2xl sm:text-[28px] text-[#D97706] leading-none" aria-hidden="true" />
                </div>
                <span className="text-[11px] sm:text-xs font-semibold text-slate-800 group-hover:text-amber-800 transition">
                  c.snack
                </span>
              </button>

              {/* 4. Sewa Studio Polos */}
              <button
                type="button"
                onClick={() =>
                  setComingSoonModal({
                    isOpen: true,
                    serviceTitle: "Sewa Studio Polos",
                    serviceSubtitle: "Private Screening & Nobar",
                    noticeText:
                      "Layanan booking sewa satu studio untuk nobar komunitas, acara privat, atau gathering instansi akan segera tersedia online di aplikasi Cinépolos.",
                    helpText: "Konsultasi jadwal dan ketersediaan auditorium hubungi Halo Cinépolos: 1500-POLOS.",
                    iconType: "studio",
                  })
                }
                className="group flex flex-col items-center gap-1.5 focus:outline-none"
              >
                <div className="flex h-13 w-13 sm:h-15 sm:w-15 items-center justify-center rounded-[20px] border-[1.8px] border-[#D97706] bg-white shadow-[0_2px_8px_rgba(217,119,6,0.12)] group-hover:scale-105 group-hover:shadow-[0_4px_14px_rgba(217,119,6,0.24)] transition-all">
                  <i className="fi fi-rr-couch text-2xl sm:text-[28px] text-[#D97706] leading-none" aria-hidden="true" />
                </div>
                <span className="text-[11px] sm:text-xs font-semibold text-slate-800 group-hover:text-amber-800 transition">
                  Sewa Studio
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* SECTION: "Lagi tayang" */}
        <section id="lagi-tayang" className="mx-auto max-w-6xl px-4 pt-3 pb-14 sm:pb-16 mb-4 sm:px-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-slate-800 sm:text-xl">
              Lagi tayang
            </h2>

            {/* Exact Golden "See All" Pill Button with Inner Chevron */}
            <button
              type="button"
              onClick={() => alert("Menampilkan semua film yang sedang tayang di Cinépolos.")}
              className="flex items-center gap-1.5 rounded-full bg-[#EAB308] hover:bg-[#CA8A04] px-4 py-1 text-xs font-bold text-slate-900 shadow-xs transition"
            >
              <span>See All</span>
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/15 text-[10px]">›</span>
            </button>
          </div>

          {/* Horizontal Swipeable Movie Carousel */}
          <div className="relative group/carousel">
            <button
              type="button"
              onClick={() => carouselRef.current?.scrollBy({ left: -320, behavior: "smooth" })}
              aria-label="Geser kiri"
              className="hidden sm:flex absolute -left-3 top-1/2 -translate-y-1/2 z-40 w-9 h-9 rounded-full bg-white/95 border border-slate-200 shadow-md items-center justify-center text-slate-800 hover:bg-slate-50 opacity-0 group-hover/carousel:opacity-100 transition"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => carouselRef.current?.scrollBy({ left: 320, behavior: "smooth" })}
              aria-label="Geser kanan"
              className="hidden sm:flex absolute -right-3 top-1/2 -translate-y-1/2 z-40 w-9 h-9 rounded-full bg-white/95 border border-slate-200 shadow-md items-center justify-center text-slate-800 hover:bg-slate-50 opacity-0 group-hover/carousel:opacity-100 transition"
            >
              ›
            </button>

            <div
              ref={carouselRef}
              onScroll={handleCarouselScroll}
              className="flex gap-3 sm:gap-3.5 overflow-x-auto snap-x snap-mandatory scroll-smooth pt-12 -mt-12 pb-24 -mb-8 px-[10%] sm:px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {carouselMovies.map((movie, idx) => {
                const isCentered = idx === activeCarouselIdx;
                return (
                <div
                  key={`${movie.id}-${idx}`}
                  className={`relative aspect-[2/3] w-[80%] sm:w-[23.5%] shrink-0 snap-center sm:snap-start transition-all duration-300 ${
                    isCentered
                      ? "scale-[1.03] z-30 sm:scale-100 sm:z-10"
                      : "scale-90 opacity-80 sm:scale-100 sm:opacity-100"
                  }`}
                >
                {/* Floating Popout Card on Hover (Desktop) or Centered (Mobile) */}
                <div className={`group absolute inset-x-0 top-0 z-10 hover:z-30 focus-within:z-30 rounded-2xl bg-white border border-slate-200/90 transition-all duration-300 ease-[cubic-bezier(0.77,0,0.175,1)] sm:hover:-translate-y-10 sm:hover:scale-[1.03] flex flex-col ${
                  isCentered ? "shadow-2xl sm:shadow-xs sm:hover:shadow-2xl" : "shadow-xs hover:shadow-2xl"
                }`}>
                  {/* Full-bleed 2:3 Movie Poster */}
                  <div
                    onClick={() => openBooking(movie)}
                    className="relative aspect-[2/3] w-full cursor-pointer overflow-hidden rounded-2xl"
                  >
                    <Image
                      src={movie.posterSrc}
                      alt={movie.title}
                      fill
                      sizes="(max-width: 640px) 50vw, 25vw"
                      className="object-cover group-hover:scale-105 transition duration-500"
                      priority={movie.rank === 1}
                    />

                    {/* Circular Dark Rank Badge (1, 2, 3, 4) in Top-Right Corner */}
                    <div className="absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white font-black text-xs backdrop-blur-xs border border-white/25 shadow-md z-20">
                      {movie.rank}
                    </div>

                    {/* White gradient fade over bottom portion of poster */}
                    <div className={`pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-white via-white/85 to-transparent transition-opacity duration-300 z-10 ${
                      isCentered ? "opacity-100 sm:opacity-0 sm:group-hover:opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                    }`} />

                    {/* 2 Pill Buttons overlaying the bottom of the poster */}
                    <div className={`${
                      isCentered ? "flex sm:hidden sm:group-hover:flex sm:group-focus-within:flex" : "hidden group-hover:flex group-focus-within:flex"
                    } absolute bottom-2.5 inset-x-2.5 z-20 items-center justify-center gap-2`}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openTrailer(movie);
                        }}
                        className="flex-1 flex items-center justify-center gap-1.5 rounded-full border border-slate-900 bg-white px-2 py-1.5 text-[11px] font-bold text-slate-900 hover:bg-slate-50 transition active:scale-95 shadow-xs"
                      >
                        <svg className="h-3 w-3 fill-current text-slate-900" viewBox="0 0 24 24">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                        <span className="truncate">Lihat trailer</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openBooking(movie);
                        }}
                        className="flex-1 flex items-center justify-center gap-1.5 rounded-full bg-black px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-zinc-800 transition active:scale-95 shadow-xs"
                      >
                        <svg className="h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                          <rect x="2" y="6" width="20" height="12" rx="2" />
                          <circle cx="2" cy="12" r="2" fill="white" />
                          <circle cx="22" cy="12" r="2" fill="white" />
                          <line x1="12" y1="9" x2="12" y2="15" strokeDasharray="2 2" />
                        </svg>
                        <span className="truncate">Beli tiket</span>
                      </button>
                    </div>
                  </div>

                  {/* Compact Info Drawer */}
                  <div className={`${
                    isCentered ? "flex sm:hidden sm:group-hover:flex sm:group-focus-within:flex" : "hidden group-hover:flex group-focus-within:flex"
                  } flex-col items-center bg-white px-3 pt-2.5 pb-3 text-center rounded-b-2xl transition-all duration-300 z-20`}>
                    {/* Format & Classification Tags: 2D, Rating Triangle, Duration */}
                    <div className="flex items-center justify-center gap-1.5 text-[10px]">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-bold text-slate-700">
                        2D
                      </span>
                      <span className="flex items-center gap-1 rounded bg-amber-100/90 px-1.5 py-0.5 font-extrabold text-amber-900">
                        <svg className="h-3 w-3 text-amber-500 fill-amber-400" viewBox="0 0 24 24">
                          <path d="M12 2L1 21h22L12 2z" strokeWidth="1.5" stroke="#B45309" />
                        </svg>
                        {movie.ageRating}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                        {movie.durationFormatted || movie.duration}
                      </span>
                    </div>

                    {/* Uppercase Movie Title */}
                    <h4 className="mt-1.5 text-xs font-black uppercase text-slate-900 tracking-wide line-clamp-1">
                      {movie.uppercaseTitle || movie.title}
                    </h4>

                    {/* Cinépolos Logo */}
                    <div className="mt-0.5 flex items-center justify-center gap-1 text-[11px]">
                      <span className="font-bold text-slate-800">
                        Ciné<span className="text-amber-600" style={{ color: "#D97706" }}>polos</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. SECTION: "Bentar lagi tayang" */}
        <section className="mx-auto max-w-6xl px-4 pt-4 pb-12 sm:px-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-slate-800 sm:text-xl">
              Bentar lagi tayang
            </h2>

            {/* Warm Amber Outline Pill Button: "Lihat semua >" */}
            <button
              type="button"
              onClick={() => alert("Daftar film yang akan segera tayang di Cinépolos.")}
              className="rounded-full border border-amber-200 bg-amber-50/80 px-3.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition"
            >
              Lihat semua ›
            </button>
          </div>

          {/* Advance ticket sales horizontal carousel */}
          <div className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {advanceMovies.map((adv) => (
              <div
                key={adv.id}
                className="group flex flex-col cursor-pointer transition-all duration-300 shrink-0 w-[44%] sm:w-[28%] lg:w-[15.5%] snap-start"
              >
                {/* 2:3 Vertical Movie Poster Card with Gold Ribbon & Hover Buttons */}
                <div className="relative aspect-[2/3] w-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-200/90 shadow-xs group-hover:shadow-xl transition-all duration-300">
                  <Image
                    src={adv.posterSrc}
                    alt={adv.title}
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 16vw"
                    className="object-cover group-hover:scale-105 transition duration-500"
                  />

                  {/* Top-Left Signature Warm Amber Gold Ribbon Badge: "Bentar lagi tayang" */}
                  <div className="absolute top-0 left-0 z-20 rounded-br-xl bg-[#D97706] px-2.5 py-1 shadow-md">
                    <span className="text-[9px] sm:text-[10px] font-bold text-white tracking-tight">
                      Bentar lagi tayang
                    </span>
                  </div>

                  {/* Center Hover Action Overlay with 2 stacked buttons per uploaded_media_1795424920988.png */}
                  <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-black/40 px-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300 backdrop-blur-2xs">
                    {/* Button 1: [ Lihat trailer ] (White pill with dark border) */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openTrailer({
                          title: adv.title,
                          trailerId: adv.trailerId,
                          badgeFormat: "Advance Ticket",
                          durationFormatted: adv.duration,
                        });
                      }}
                      className="w-full rounded-full border border-slate-900 bg-white/90 hover:bg-white py-1.5 px-2 text-center text-[11px] font-bold text-slate-900 shadow-sm transition active:scale-95"
                    >
                      Lihat trailer
                    </button>

                    {/* Coming soon notice (no ticket booking) */}
                    <span className="w-full rounded-full bg-black/75 border border-white/20 py-1.5 px-2 text-center text-[10px] font-semibold text-amber-300">
                      Segera Tayang
                    </span>
                  </div>
                </div>

                {/* Below-poster Metadata per uploaded_media_1795424920988.png */}
                <div className="mt-2 text-left">
                  {/* Uppercase Movie Title */}
                  <h4 className="text-xs sm:text-[13px] font-black text-slate-900 uppercase tracking-tight truncate">
                    {adv.uppercaseTitle}
                  </h4>

                  {/* Format & Classification Tags: 2D, Age Rating Box, Duration */}
                  <div className="mt-1 flex items-center gap-1.5 text-[10px]">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-bold text-slate-700">
                      2D
                    </span>

                    {/* Age rating (red box for D17+, yellow for 13+, green for SU) */}
                    <span className={`rounded px-1.5 py-0.5 font-black text-[9px] ${adv.ratingColor}`}>
                      {adv.ageRating}
                    </span>

                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-600">
                      {adv.duration}
                    </span>
                  </div>
                </div>
              </div>
              ))}
            </div>
        </section>
      </main>

      {/* 7. Footer Cinépolos (Ringkas) */}
      <footer className="border-t border-slate-200 bg-white pt-6 pb-24 sm:pb-6 text-slate-600 text-xs">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-base font-bold tracking-tight text-slate-900">
              Ciné<span style={{ color: "#D97706" }}>polos</span>
            </span>
            <span className="text-slate-300">•</span>
            <span className="text-[11px] text-slate-500">Nonton Polos Tanpa Modus</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-500">
            <span>Halo Cinépolos: 1500-POLOS</span>
            <span>cs@cinepolos.id</span>
            <span className="text-slate-400">© 2026 Cinépolos</span>
          </div>
        </div>
      </footer>

      {/* 8. Interactive Booking & Seat Selection Modal */}
      {bookingModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pemesanan Tiket Cinépolos"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs overflow-y-auto"
        >
          <div className="relative w-full max-w-xl rounded-2xl bg-white p-5 sm:p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            {!ticketIssued ? (
              <>
                {/* Header Modal */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <div>
                    <span className="text-[10px] font-bold text-amber-700 uppercase">
                      Pemesanan Tiket Cinépolos
                    </span>
                    <h3 className="text-base font-bold text-slate-900">
                      {activeMovie.title}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Lokasi: {selectedCity} • Jam: {activeShowtime?.time} WIB ({activeShowtime?.studio})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBookingModalOpen(false)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800"
                    aria-label="Tutup"
                  >
                    ✕
                  </button>
                </div>

                {/* Showtimes Pill Switcher */}
                <div className="my-3">
                  <span className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                    Pilih Jam Tayang:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {activeMovie.showtimes.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setActiveShowtime(st)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold border transition ${
                          activeShowtime?.id === st.id
                            ? "border-[#D97706] bg-amber-50 text-amber-900"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {st.time} ({st.studio.split(" ")[0]} - {formatRupiah(st.price)})
                      </button>
                    ))}
                  </div>
                </div>

                {/* Screen Curvature & Auditorium Seat Grid */}
                <div className="relative rounded-xl border border-slate-200 bg-[#FAF9F5] p-4 text-center my-4 overflow-hidden">
                  {!currentUser && (
                    <div className="absolute inset-0 z-20 bg-white/85 backdrop-blur-[2px] flex flex-col items-center justify-center p-5 text-center">
                      <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mb-2.5">
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                        </svg>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900">Login untuk Memilih Kursi</h4>
                      <p className="text-xs text-slate-600 mt-1 max-w-xs">
                        Silakan masuk ke akun pelanggan Cinépolos terlebih dahulu sebelum memilih kursi dan memesan tiket.
                      </p>
                      <div className="mt-4 flex items-center gap-2.5">
                        <Link
                          href="/login"
                          className="rounded-full bg-[#18181B] hover:bg-[#27272A] px-5 py-2 text-xs font-bold text-white transition"
                        >
                          Login Sekarang
                        </Link>
                        <Link
                          href="/register"
                          className="rounded-full border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition"
                        >
                          Buat Akun
                        </Link>
                      </div>
                    </div>
                  )}
                  <div className="mx-auto max-w-xs text-center mb-5">
                    <svg className="w-full h-5 text-slate-300" viewBox="0 0 300 20" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M 10,18 Q 150,2 290,18" strokeLinecap="round" />
                    </svg>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      LAYAR BIOSKOP
                    </span>
                  </div>

                  {/* Seat Grid Rows */}
                  <div className="space-y-1.5 mx-auto max-w-sm">
                    {SEAT_ROWS.map((row) => (
                      <div key={row} className="flex items-center justify-center gap-1.5">
                        <span className="w-4 text-[10px] font-bold text-slate-400">{row}</span>
                        {/* Left block */}
                        <div className="flex gap-1">
                          {SEAT_COLS_LEFT.map((col) => {
                            const code = `${row}${col}`;
                            const isOccupied = OCCUPIED_SEATS.has(code);
                            const isSelected = selectedSeats.includes(code);
                            const variant = isOccupied ? "OCCUPIED" : isSelected ? "SELECTED" : "AVAILABLE";
                            return (
                              <button
                                key={code}
                                type="button"
                                disabled={isOccupied || !currentUser}
                                onClick={() => toggleSeat(code)}
                                className={`group transition focus:outline-none ${
                                  isOccupied || !currentUser ? "cursor-not-allowed opacity-75" : "active:scale-90"
                                }`}
                              >
                                <CinemaSeatVisual variant={variant} label={col} size="sm" />
                              </button>
                            );
                          })}
                        </div>

                        {/* Aisle */}
                        <div className="w-3 text-center text-[8px] text-slate-300">•</div>

                        {/* Right block */}
                        <div className="flex gap-1">
                          {SEAT_COLS_RIGHT.map((col) => {
                            const code = `${row}${col}`;
                            const isOccupied = OCCUPIED_SEATS.has(code);
                            const isSelected = selectedSeats.includes(code);
                            const variant = isOccupied ? "OCCUPIED" : isSelected ? "SELECTED" : "AVAILABLE";
                            return (
                              <button
                                key={code}
                                type="button"
                                disabled={isOccupied || !currentUser}
                                onClick={() => toggleSeat(code)}
                                className={`group transition focus:outline-none ${
                                  isOccupied || !currentUser ? "cursor-not-allowed opacity-75" : "active:scale-90"
                                }`}
                              >
                                <CinemaSeatVisual variant={variant} label={col} size="sm" />
                              </button>
                            );
                          })}
                        </div>
                        <span className="w-4 text-[10px] font-bold text-slate-400">{row}</span>
                      </div>
                    ))}
                  </div>

                  {/* Legend */}
                  <div className="mt-4 flex items-center justify-center gap-4 text-[10px] text-slate-500 pt-2 border-t border-slate-200">
                    <span className="flex items-center gap-1.5">
                      <CinemaSeatVisual variant="AVAILABLE" size="xs" /> Tersedia
                    </span>
                    <span className="flex items-center gap-1.5">
                      <CinemaSeatVisual variant="SELECTED" size="xs" /> Dipilih ({selectedSeats.length})
                    </span>
                    <span className="flex items-center gap-1.5">
                      <CinemaSeatVisual variant="OCCUPIED" size="xs" /> Terisi
                    </span>
                  </div>
                </div>

                {/* Customer Information */}
                <div className="space-y-2.5 text-xs">
                  <div>
                    <label htmlFor="customer-name-field" className="block font-semibold text-slate-700 mb-0.5">
                      Nama Pemesan
                    </label>
                    <input
                      id="customer-name-field"
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Contoh: Muhammad Ilham"
                      className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-900 focus:border-[#D97706] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="customer-phone-field" className="block font-semibold text-slate-700 mb-0.5">
                      Nomor WhatsApp (Kirim E-Ticket)
                    </label>
                    <input
                      id="customer-phone-field"
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Contoh: 08123456789"
                      className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-900 focus:border-[#D97706] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Total & Action */}
                <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-500 block uppercase">Total Bayar:</span>
                    <span className="text-base font-black text-slate-900">
                      {formatRupiah(grandTotal)}
                    </span>
                    <span className="text-[10px] text-slate-400 block">
                      {selectedSeats.length} Kursi ({selectedSeats.join(", ")})
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!currentUser || selectedSeats.length === 0 || !customerName.trim() || !customerPhone.trim() || isBookingSubmitting}
                    onClick={handleConfirmBooking}
                    className="rounded-full bg-[#D97706] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#B45309] disabled:opacity-40 transition shadow-sm"
                  >
                    {!currentUser ? "Login untuk Memesan" : isBookingSubmitting ? "Menerbitkan Tiket..." : "Konfirmasi Pembayaran"}
                  </button>
                </div>
              </>
            ) : (
              /* E-Ticket Display Cinépolos */
              <div className="text-center py-2">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-800 font-bold mb-2">
                  ✓
                </div>
                <h3 className="text-base font-bold text-slate-900">Tiket Berhasil Diterbitkan!</h3>
                <p className="text-xs text-slate-500">
                  E-Ticket resmi telah disimpan ke sistem database c.polos Cinépolos.
                </p>

                {/* Physical-style ticket */}
                <div className="mt-4 rounded-xl border border-slate-300 bg-[#FAF9F5] p-4 text-left text-xs">
                  <div className="flex justify-between items-center border-b border-dashed border-slate-300 pb-2">
                    <div>
                      <span className="font-bold text-slate-900 text-sm">
                        Ciné<span className="text-amber-600" style={{ color: "#D97706" }}>polos</span>
                      </span>
                      <span className="block text-[9px] text-slate-400">
                        {selectedCity} • KODE: {bookingCode}
                      </span>
                    </div>
                    <span className="rounded bg-[#D97706] text-white font-mono text-[9px] px-2 py-0.5">
                      LUNAS
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 py-2.5">
                    <div>
                      <span className="text-[9px] text-slate-400 block uppercase">Film</span>
                      <strong className="text-slate-900 text-xs">{activeMovie.title}</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 block uppercase">Studio</span>
                      <strong className="text-slate-900 text-xs">{activeShowtime?.studio}</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 block uppercase">Waktu</span>
                      <strong className="text-slate-900">{activeShowtime?.time} WIB (Hari Ini)</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 block uppercase">Kursi</span>
                      <strong className="text-amber-800 text-sm font-black">{selectedSeats.join(", ")}</strong>
                    </div>
                  </div>

                  {/* QR Code */}
                  <div className="pt-2.5 border-t border-dashed border-slate-300 text-center">
                    <div className="mx-auto flex h-20 w-20 items-center justify-center rounded bg-white p-1.5 border border-slate-200">
                      <svg className="h-full w-full text-slate-900" viewBox="0 0 100 100" fill="currentColor">
                        <rect x="10" y="10" width="25" height="25" />
                        <rect x="65" y="10" width="25" height="25" />
                        <rect x="10" y="65" width="25" height="25" />
                        <rect x="15" y="15" width="15" height="15" fill="white" />
                        <rect x="70" y="15" width="15" height="15" fill="white" />
                        <rect x="15" y="70" width="15" height="15" fill="white" />
                        <rect x="45" y="15" width="10" height="15" />
                        <rect x="45" y="45" width="15" height="15" />
                        <rect x="65" y="55" width="20" height="10" />
                        <rect x="70" y="75" width="15" height="15" />
                      </svg>
                    </div>
                    <p className="text-[9px] text-slate-400 mt-1">
                      Pindai QR ini pada turnstile gate studio bioskop.
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setBookingModalOpen(false);
                      setTicketIssued(false);
                      setSelectedSeats([]);
                    }}
                    className="w-full rounded-full bg-[#D97706] hover:bg-[#B45309] py-2 text-xs font-bold text-white transition"
                  >
                    Selesai
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 9. Promo Modal */}
      {promoModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">Promo Spesial Cinépolos</h3>
              <button
                type="button"
                onClick={() => setPromoModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>
            <div className="mt-3 space-y-2.5 text-xs">
              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                <span className="font-bold text-amber-900">Diskon 50% Tiket Kedua Bank BCA</span>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  Berlaku setiap hari Jumat untuk Studio Polos dan Macro POLOS dengan Kartu Kredit BCA.
                </p>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                <span className="font-bold text-amber-900">Cashback 30% QRIS Mandiri Livin</span>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  Beli tiket dan c.snack di Cinépolos minimal Rp 50.000 mendapatkan cashback langsung.
                </p>
              </div>
            </div>
            <div className="mt-4 pt-2">
              <button
                type="button"
                onClick={() => setPromoModalOpen(false)}
                className="w-full rounded-full bg-slate-900 hover:bg-slate-800 py-2 text-xs font-bold text-white transition"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 10. Login Modal */}
      {loginModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-baseline gap-1">
                <span className="font-bold text-slate-900 text-sm">
                  Ciné<span className="text-amber-600" style={{ color: "#D97706" }}>polos</span>
                </span>
                <span className="text-xs font-semibold text-slate-500 ml-1">c.polos</span>
              </div>
              <button
                type="button"
                onClick={() => setLoginModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nomor Handphone / c.polos ID
                </label>
                <input
                  type="tel"
                  placeholder="08xxxxxxxxxx"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-[#D97706] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  PIN c.polos (6 digit)
                </label>
                <input
                  type="password"
                  maxLength={6}
                  placeholder="******"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-[#D97706] focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    alert("Berhasil masuk ke akun c.polos Cinépolos!");
                    setLoginModalOpen(false);
                  }}
                  className="w-full rounded-full bg-[#D97706] hover:bg-[#B45309] py-2.5 text-xs font-bold text-white transition"
                >
                  Masuk ke c.polos
                </button>
              </div>

              <p className="text-[11px] text-center text-slate-400">
                Belum punya akun?{" "}
                <Link
                  href="/register"
                  onClick={() => setLoginModalOpen(false)}
                  className="text-amber-700 font-bold hover:underline"
                >
                  Daftar sekarang
                </Link>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 10.1 Pesanan Saya Modal */}
      {myOrdersModalOpen && currentUser && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl border border-slate-200 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900">Pesanan Saya</h3>
                <p className="text-xs text-slate-500">Riwayat pemesanan tiket {currentUser.fullName}</p>
              </div>
              <button
                type="button"
                onClick={() => setMyOrdersModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-3 overflow-y-auto pr-1">
              {myOrdersLoading ? (
                <p className="py-8 text-center text-xs text-slate-400">Memuat riwayat pesanan...</p>
              ) : myOrders.length > 0 ? (
                myOrders.map((o) => (
                  <div key={o.id} className="rounded-xl border border-slate-200 bg-[#FAF9F5] p-3.5 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{o.movie_title || "Tiket Cinépolos"}</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                        {o.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                      <span>Kode: <strong className="text-slate-900">{o.booking_code}</strong></span>
                      {o.cinema_name && <span>{o.cinema_name}</span>}
                      {o.studio_name && <span>{o.studio_name}</span>}
                      {o.seats_list && <span>Kursi: <strong className="text-amber-700">{o.seats_list}</strong></span>}
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-200/70 text-[11px]">
                      <span className="text-slate-400">{new Date(o.created_at).toLocaleString("id-ID")}</span>
                      <span className="font-bold text-slate-900">{formatRupiah(o.total_amount)}</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-8 text-center text-xs text-slate-400">
                  Belum ada pesanan tiket. Pilih film dan pesan kursi sekarang!
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 10.2 Profil Saya Modal */}
      {profileModalOpen && currentUser && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">Profil Saya</h3>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-11 h-11 rounded-full bg-slate-600 text-white font-bold text-sm flex items-center justify-center">
                  {(currentUser.fullName || "CP")
                    .split(" ")
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join("")
                    .toUpperCase()}
                </div>
                <div>
                  <div className="font-bold text-slate-900 text-sm">{currentUser.fullName}</div>
                  <div className="text-[11px] text-slate-500">Pelanggan Cinépolos</div>
                </div>
              </div>

              <div>
                <span className="text-[11px] text-slate-400 block">Email</span>
                <span className="font-semibold text-slate-800">{currentUser.email || "-"}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Nomor Telepon</span>
                <span className="font-semibold text-slate-800">{currentUser.phoneNumber || "-"}</span>
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-4 py-2 rounded-full border border-rose-200 text-rose-600 hover:bg-rose-50 font-semibold text-xs transition"
                >
                  Log out
                </button>
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-[#18181B] text-white font-semibold text-xs"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 9. Trailer & Preview Modal */}
      {trailerMovie && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Trailer ${trailerMovie.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden text-slate-900">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
              <div className="min-w-0 pr-4">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                  {trailerMovie.badgeFormat === "Advance Ticket" ? "Bentar Lagi Tayang" : "Cuplikan Film"}
                </span>
                <h3 className="text-sm font-bold text-slate-900 truncate">
                  {trailerMovie.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTrailerMovie(null)}
                className="rounded-full w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition shrink-0"
                aria-label="Tutup trailer"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            {trailerMovie.trailerId && trailerMovie.trailerId !== "xRj_aW03kKk" ? (
              <div className="relative aspect-video w-full bg-black">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${trailerMovie.trailerId}?autoplay=1&rel=0`}
                  title={`Trailer ${trailerMovie.title}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              </div>
            ) : (
              <div className="p-5 flex flex-col sm:flex-row gap-4 items-start">
                {trailerMovie.posterSrc && (
                  <img
                    src={trailerMovie.posterSrc}
                    alt={trailerMovie.title}
                    className="w-28 h-40 rounded-xl object-cover border border-slate-200 shrink-0 mx-auto sm:mx-0"
                  />
                )}
                <div className="flex-1 min-w-0 space-y-2.5 text-left">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold text-slate-700">
                      {trailerMovie.durationFormatted || trailerMovie.duration}
                    </span>
                    {trailerMovie.ageRating && (
                      <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 font-bold text-amber-800">
                        {trailerMovie.ageRating}
                      </span>
                    )}
                    {trailerMovie.genre && (
                      <span className="text-slate-500">{trailerMovie.genre}</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-4">
                    {trailerMovie.synopsis || "Saksikan penayangan resmi film ini di jaringan bioskop Cinépolos."}
                  </p>
                  <div className="pt-1">
                    <a
                      href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${trailerMovie.title} official trailer`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-bold text-slate-800 transition"
                    >
                      <span>▶</span>
                      <span>Cari Trailer di YouTube</span>
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* Footer Action */}
            <div className="flex items-center justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setTrailerMovie(null)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200/60 transition"
              >
                Tutup
              </button>
              {trailerMovie.badgeFormat === "Advance Ticket" ? (
                <span className="rounded-full bg-amber-100 px-4 py-2 text-xs font-bold text-amber-800">
                  Segera Tayang
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const m = trailerMovie;
                    setTrailerMovie(null);
                    openBooking(m);
                  }}
                  className="rounded-full bg-[#18181B] hover:bg-[#27272A] px-5 py-2 text-xs font-bold text-white transition"
                >
                  Lihat Jadwal & Kursi
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 10. Service Notice Dialog (Anti-slop / Impeccable) */}
      {comingSoonModal.isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="service-notice-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs transition-opacity"
          onClick={() => setComingSoonModal((prev) => ({ ...prev, isOpen: false }))}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[360px] rounded-2xl bg-white border border-slate-200/90 shadow-2xl p-5 text-left"
          >
            {/* Header: Brand context and close button */}
            <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-slate-100">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-800 text-xs tracking-tight">
                  Ciné<span className="text-amber-600" style={{ color: "#D97706" }}>polos</span>
                </span>
                <span className="text-slate-300">•</span>
                <span className="text-[11px] font-mono text-slate-500 font-medium">c.polos</span>
              </div>
              <button
                type="button"
                onClick={() => setComingSoonModal((prev) => ({ ...prev, isOpen: false }))}
                className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition text-xs"
                aria-label="Tutup"
              >
                ✕
              </button>
            </div>

            {/* Service Identity Row */}
            <div className="flex items-start gap-3.5 mb-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-200/70 bg-slate-50 p-2">
                {comingSoonModal.iconType === "food" ? (
                  <svg className="w-7 h-7" viewBox="0 0 36 36" fill="none">
                    <circle cx="12" cy="10" r="3.5" fill="#FDE047" stroke="#EAB308" strokeWidth="0.8" />
                    <circle cx="18" cy="8.5" r="4" fill="#FEF08A" stroke="#EAB308" strokeWidth="0.8" />
                    <circle cx="24" cy="10" r="3.5" fill="#FDE047" stroke="#EAB308" strokeWidth="0.8" />
                    <circle cx="15" cy="11.5" r="3" fill="#FEF9C3" />
                    <circle cx="21" cy="11.5" r="3" fill="#FEF9C3" />
                    <path d="M8 13L10.8 28H25.2L28 13H8Z" fill="#D97706" stroke="#B45309" strokeWidth="1" />
                    <path d="M12.5 13L13.8 28H16L15 13H12.5Z" fill="#FEF3C7" />
                    <path d="M20 13L19.2 28H21.4L22.8 13H20Z" fill="#FEF3C7" />
                  </svg>
                ) : (
                  <svg className="w-7 h-7" viewBox="0 0 36 36" fill="none">
                    <rect x="10" y="6.5" width="16" height="14" rx="3.5" fill="#DC2626" />
                    <rect x="12" y="8.5" width="12" height="4.5" rx="2" fill="#F87171" opacity="0.85" />
                    <rect x="8.5" y="18" width="19" height="7" rx="2.5" fill="#B91C1C" />
                    <rect x="5.5" y="14.5" width="4.5" height="10.5" rx="2.2" fill="#991B1B" />
                    <rect x="26" y="14.5" width="4.5" height="10.5" rx="2.2" fill="#991B1B" />
                    <path d="M11 25L9.5 29.5H26.5L25 25H11Z" fill="#450A0A" />
                  </svg>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 id="service-notice-title" className="text-sm font-bold text-slate-900 truncate">
                    {comingSoonModal.serviceTitle}
                  </h3>
                  <span className="inline-flex items-center text-[10px] font-medium text-amber-800 bg-amber-50 border border-amber-200/80 px-1.5 py-0.2 rounded font-mono">
                    Segera Hadir
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  {comingSoonModal.serviceSubtitle}
                </p>
              </div>
            </div>

            {/* Factual explanation & practical operational alternative */}
            <div className="rounded-xl bg-slate-50/80 border border-slate-200/60 p-3 mb-4 space-y-2">
              <p className="text-xs text-slate-700 leading-relaxed">
                {comingSoonModal.noticeText}
              </p>
              {comingSoonModal.helpText && (
                <p className="text-[11px] text-slate-500 leading-normal pt-1.5 border-t border-slate-200/50">
                  {comingSoonModal.helpText}
                </p>
              )}
            </div>

            {/* Action Button: Simple, sober, professional */}
            <button
              type="button"
              onClick={() => setComingSoonModal((prev) => ({ ...prev, isOpen: false }))}
              className="w-full h-9 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium tracking-wide transition active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-1"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi Mobile"
        className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]"
      >
        <div className="grid grid-cols-4 items-center text-[10px] font-semibold">
          <a
            href="#"
            className="flex flex-col items-center justify-center gap-1 py-1 text-[#0E8A78]"
          >
            <i className="fi fi-rr-home text-lg leading-none" aria-hidden="true" />
            <span>Home</span>
          </a>

          <button
            type="button"
            onClick={() => (currentUser ? openMyOrders() : router.push("/login"))}
            className="flex flex-col items-center justify-center gap-1 py-1 text-slate-600 hover:text-slate-900"
          >
            <i className="fi fi-rr-receipt text-lg leading-none" aria-hidden="true" />
            <span>Pesanan Saya</span>
          </button>

          <button
            type="button"
            onClick={() => (currentUser ? setPromoModalOpen(true) : router.push("/login"))}
            className="flex flex-col items-center justify-center gap-1 py-1 text-slate-600 hover:text-slate-900"
          >
            <i className="fi fi-rr-badge-percent text-lg leading-none" aria-hidden="true" />
            <span>Promo</span>
          </button>

          <button
            type="button"
            onClick={() => (currentUser ? setProfileModalOpen(true) : router.push("/login"))}
            className="flex flex-col items-center justify-center gap-1 py-1 text-slate-600 hover:text-slate-900"
          >
            <i className="fi fi-rr-circle-user text-lg leading-none" aria-hidden="true" />
            <span>{currentUser ? "c.polos Saya" : "Login"}</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
