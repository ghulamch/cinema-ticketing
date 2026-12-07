"use client";

import { useCallback, useEffect, useState } from "react";
import { BRAND } from "@/lib/brand";

export const DICT = {
  id: {
    myOrders: "Pesanan Saya",
    promo: "Promo",
    profile: "Profil Saya",
    logout: "Log out",
    login: "Login",
    register: "Buat akun",
    home: "Home",
    myAccount: `${BRAND.brandShort} Saya`,
    nowPlaying: "Ruang Tersedia",
    seeAll: "Lihat Semua",
    comingSoon: "Segera Hadir",
    viewAll: "Lihat semua",
    watchTrailer: "Tur Virtual",
    buyTicket: "Booking Sekarang",
    soonLabel: "Segera Hadir",
    searchPlaceholder: "Cari ruang kerja, meeting room, atau fasilitas...",
    breadcrumbHome: "Beranda",
    myCpolos: BRAND.myAccountLabel,
    editProfile: "Edit profil",
    paymentMethod: "Metode pembayaran",
    paymentSub: "Atur kartu dan e-wallet",
    settings: "Pengaturan",
    accountSecurity: "Keamanan akun",
    language: "Bahasa",
    others: "Lainnya",
    terms: "Syarat penggunaan",
    helpCenter: "Pusat bantuan",
    privacyPolicy: "Kebijakan privasi",
    care: `${BRAND.brandShort} care`,
    save: "Simpan",
    saving: "Menyimpan...",
    activeOrdersEmptyTitle: "Yuk booking meja kerja hari ini!",
    activeOrdersEmptySub: "Pilih hot desk, quiet pod, atau ruang meeting untuk produktivitas maksimal!",
    seeNowPlaying: "Lihat ruang tersedia",
    orderHistory: "Riwayat reservasi",
    movieSuggestion: "Rekomendasi Ruang",
    selectSeats: "Pilih meja atau seluruh ruangan",
    seatsNeeded: "Berapa meja yang dibutuhkan?",
    heroTitle1: BRAND.taglineId,
    heroTitle2: "",
    cinemasLabel: "Lokasi",
    moviesLabel: "Ruang Kerja",
    rentStudioLabel: "Sewa Ruangan",
    footerTagline: BRAND.footerTaglineId,
    continueBtn: "Lanjut",
  },
  en: {
    myOrders: "My Orders",
    promo: "Promo",
    profile: "My Profile",
    logout: "Log out",
    login: "Login",
    register: "Sign up",
    home: "Home",
    myAccount: BRAND.myAccountLabel,
    nowPlaying: "Available Spaces",
    seeAll: "See All",
    comingSoon: "Coming Soon",
    viewAll: "View all",
    watchTrailer: "Virtual Tour",
    buyTicket: "Book Now",
    soonLabel: "Coming Soon",
    searchPlaceholder: "Search desks, meeting rooms, or amenities...",
    breadcrumbHome: "Home",
    myCpolos: BRAND.myAccountLabel,
    editProfile: "Edit profile",
    paymentMethod: "Payment methods",
    paymentSub: "Manage cards and e-wallets",
    settings: "Settings",
    accountSecurity: "Account security",
    language: "Language",
    others: "Others",
    terms: "Terms of use",
    helpCenter: "Help center",
    privacyPolicy: "Privacy policy",
    care: `${BRAND.brandShort} care`,
    save: "Save",
    saving: "Saving...",
    activeOrdersEmptyTitle: "Book your workspace today!",
    activeOrdersEmptySub: "Pick a hot desk, focus pod, or private meeting room for peak productivity!",
    seeNowPlaying: "Browse available spaces",
    orderHistory: "Booking history",
    movieSuggestion: "Space Suggestion",
    selectSeats: "Select your desks or whole room",
    seatsNeeded: "How many desks needed?",
    heroTitle1: BRAND.taglineEn,
    heroTitle2: "",
    cinemasLabel: "Location",
    moviesLabel: "Workspaces",
    rentStudioLabel: "Rent Room",
    footerTagline: BRAND.footerTaglineEn,
    continueBtn: "Continue",
  },
};

export function useLang() {
  const [lang, setLangState] = useState("id");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const path = window.location.pathname;
    if (path === "/en" || path.startsWith("/en/")) {
      setLangState("en");
      localStorage.setItem("cinepolos_lang", "en");
      document.cookie = "cinepolos_lang=en; path=/; max-age=31536000";
    } else if (path === "/id" || path.startsWith("/id/")) {
      setLangState("id");
      localStorage.setItem("cinepolos_lang", "id");
      document.cookie = "cinepolos_lang=id; path=/; max-age=31536000";
    } else {
      const saved = localStorage.getItem("cinepolos_lang");
      if (saved === "en" || saved === "id") setLangState(saved);
    }

    const onSync = () => {
      const next = localStorage.getItem("cinepolos_lang");
      if (next === "en" || next === "id") setLangState(next);
    };
    window.addEventListener("cinepolos_lang_change", onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener("cinepolos_lang_change", onSync);
      window.removeEventListener("storage", onSync);
    };
  }, []);

  const setLang = useCallback((next) => {
    const val = next === "en" ? "en" : "id";
    setLangState(val);
    if (typeof window !== "undefined") {
      localStorage.setItem("cinepolos_lang", val);
      document.cookie = `cinepolos_lang=${val}; path=/; max-age=31536000`;
      window.dispatchEvent(new Event("cinepolos_lang_change"));
      const curPath = window.location.pathname.replace(/^\/(id|en)(?=\/|$)/, "") || "/";
      const search = window.location.search || "";
      const target = `/${val}${curPath === "/" ? "" : curPath}${search}`;
      window.history.replaceState(null, "", target);
    }
  }, []);

  const localePath = useCallback((path) => {
    const clean = path === "/" ? "" : path;
    return `/${lang}${clean}`;
  }, [lang]);

  return { lang, setLang, localePath, t: DICT[lang] || DICT.id };
}
