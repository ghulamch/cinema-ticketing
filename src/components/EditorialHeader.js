"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";
import { UserAccountMenu } from "@/components/UserAccountMenu";

export function EditorialHeader({ activeNav = "" }) {
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "TitikFokus").replace(
    /cin[eé]mora|workmora|studyholic/gi,
    "TitikFokus"
  );

  const [currentUser, setCurrentUser] = useState(null);
  const [userPoints, setUserPoints] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      setCurrentUser(parsed);
      setUserPoints(Number(parsed?.pointsBalance || 0));
      fetch("/api/auth/profile", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((prof) => {
          if (prof?.success && prof?.profile) {
            setUserPoints(Number(prof.profile.points_balance || 0));
          }
        })
        .catch(() => {});
    } catch {
      // Ignore malformed user payload
    }
  }, []);

  return (
    <header className="sticky top-0 z-40 bg-[#FDF8F3] border-b border-stone-200/80">
      <div className="w-full flex items-center justify-between gap-2 px-3 sm:px-8 lg:px-12 xl:px-16 py-3 sm:py-3.5">
        <Link href="/" className="flex items-center shrink-0 rounded-md">
          <img src="/logo_titikfokus.svg" alt={brandDisplay} className="h-6 sm:h-9 w-auto" />
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-stone-600">
          <Link
            href="/ruang"
            className={activeNav === "ruang" ? "text-[#141414] font-bold" : "hover:text-[#141414] transition"}
          >
            Booking Meja
          </Link>
          <Link
            href="/pesanan"
            className={activeNav === "pesanan" ? "text-[#141414] font-bold" : "hover:text-[#141414] transition"}
          >
            Pesanan Saya
          </Link>
          <Link
            href="/lokasi"
            className={activeNav === "lokasi" ? "text-[#141414] font-bold" : "hover:text-[#141414] transition"}
          >
            Lokasi
          </Link>
          <Link
            href="/pusat-bantuan"
            className={activeNav === "bantuan" ? "text-[#141414] font-bold" : "hover:text-[#141414] transition"}
          >
            Pusat Bantuan
          </Link>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {currentUser ? (
            <UserAccountMenu user={currentUser} pointsBalance={userPoints} />
          ) : (
            <>
              <Link
                href="/login"
                className="text-xs sm:text-sm font-semibold text-stone-700 hover:text-[#141414] px-2 whitespace-nowrap"
              >
                Masuk
              </Link>
              <Link
                href="/ruang"
                className="rounded-full bg-[#D94E32] px-3 sm:px-5 py-1.5 sm:py-2 text-[11px] sm:text-sm font-bold text-white hover:bg-[#c44228] transition whitespace-nowrap shrink-0"
              >
                Booking Meja
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
