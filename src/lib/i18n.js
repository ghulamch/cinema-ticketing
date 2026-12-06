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
    nowPlaying: "Lagi tayang",
    seeAll: "See All",
    comingSoon: "Bentar lagi tayang",
    viewAll: "Lihat semua",
    watchTrailer: "Lihat trailer",
    buyTicket: "Beli tiket",
    soonLabel: "Segera Tayang",
    searchPlaceholder: "Cari film, bioskop, atau genre...",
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
    activeOrdersEmptyTitle: "Hari ini kita nonton, yuk!",
    activeOrdersEmptySub: "Nikmatin waktu luang kamu dengan nonton film!",
    seeNowPlaying: "Lihat yang lagi tayang",
    orderHistory: "Riwayat pesanan",
    movieSuggestion: "Rekomendasi Film",
    selectSeats: "Pilih kursi kamu",
    seatsNeeded: "Berapa kursi yang dibutuhkan?",
    heroTitle1: BRAND.taglineId,
    heroTitle2: "",
    cinemasLabel: "Bioskop",
    moviesLabel: "Film",
    rentStudioLabel: "Sewa Studio",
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
    nowPlaying: "Now Playing",
    seeAll: "See All",
    comingSoon: "Coming Soon",
    viewAll: "View all",
    watchTrailer: "Watch trailer",
    buyTicket: "Buy ticket",
    soonLabel: "Coming Soon",
    searchPlaceholder: "Search movies, cinemas, or genres...",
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
    activeOrdersEmptyTitle: "Let's watch a movie today!",
    activeOrdersEmptySub: "Enjoy your free time with a great film!",
    seeNowPlaying: "Browse now playing",
    orderHistory: "Order history",
    movieSuggestion: "Movie Suggestion",
    selectSeats: "Select your seats",
    seatsNeeded: "How many seats needed?",
    heroTitle1: BRAND.taglineEn,
    heroTitle2: "",
    cinemasLabel: "Cinemas",
    moviesLabel: "Movies",
    rentStudioLabel: "Rent Studio",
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
