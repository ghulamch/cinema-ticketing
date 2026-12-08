"use client";

import { useCallback } from "react";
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
};

const NOOP = () => {};

export function useLang() {
  const localePath = useCallback((path) => {
    if (!path) return "/";
    return path.startsWith("/") ? path : `/${path}`;
  }, []);

  return { lang: "id", setLang: NOOP, localePath, t: DICT.id };
}
